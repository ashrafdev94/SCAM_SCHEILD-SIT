from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import desc
from sqlalchemy.orm import Session, selectinload

from app.api.deps import client_ip, get_current_user
from app.core.time import now_naive
from app.database.session import get_db
from app.models.mobile import Device, DevicePermission
from app.models.user import User
from app.schemas.analysis import MessageResponse
from app.schemas.mobile import DeviceRead, DeviceRegisterRequest, PermissionUpdateItem
from app.services.audit_service import record_audit

router = APIRouter(prefix="/devices", tags=["devices"])

DEFAULT_PERMISSION_PURPOSES = {
    "sms_monitoring": "Analyze incoming SMS messages for OTP theft, KYC scams, and phishing links when authorized.",
    "notification_listener": "Inspect permitted app notifications for payment/phishing alerts.",
    "call_screening": "Screen incoming caller metadata against spam indicators without recording calls.",
    "push_notifications": "Receive real-time high-risk threat alerts.",
}


@router.post("/register", response_model=DeviceRead, status_code=201)
def register_device(
    payload: DeviceRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> DeviceRead:
    device = (
        db.query(Device)
        .options(selectinload(Device.permissions))
        .filter(
            Device.user_id == user.id,
            Device.device_fingerprint == payload.device_fingerprint,
        )
        .first()
    )
    if device is None:
        device = Device(
            user_id=user.id,
            device_name=payload.device_name.strip(),
            device_model=payload.device_model.strip(),
            os_version=payload.os_version.strip(),
            app_version=payload.app_version.strip(),
            platform=payload.platform.lower().strip(),
            device_fingerprint=payload.device_fingerprint.strip(),
            capabilities=payload.capabilities,
            is_active=True,
            last_seen_at=now_naive(),
        )
        db.add(device)
        db.flush()
        for key, purpose in DEFAULT_PERMISSION_PURPOSES.items():
            db.add(DevicePermission(device_id=device.id, permission_key=key, status="not_requested", purpose=purpose))
    else:
        device.device_name = payload.device_name.strip()
        device.device_model = payload.device_model.strip()
        device.os_version = payload.os_version.strip()
        device.app_version = payload.app_version.strip()
        device.capabilities = payload.capabilities
        device.is_active = True
        device.last_seen_at = now_naive()

    if payload.permissions:
        existing_map = {p.permission_key: p for p in device.permissions}
        for item in payload.permissions:
            if item.permission_key in existing_map:
                existing_map[item.permission_key].status = item.status
                if item.purpose:
                    existing_map[item.permission_key].purpose = item.purpose
            else:
                db.add(
                    DevicePermission(
                        device_id=device.id,
                        permission_key=item.permission_key,
                        status=item.status,
                        purpose=item.purpose or DEFAULT_PERMISSION_PURPOSES.get(item.permission_key, ""),
                    )
                )

    record_audit(
        db,
        "device.registered",
        user,
        {"device_id": device.public_id, "platform": device.platform},
        client_ip(request),
    )
    db.commit()
    db.refresh(device)
    return DeviceRead.model_validate(device)


@router.get("", response_model=list[DeviceRead])
def list_devices(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[DeviceRead]:
    rows = (
        db.query(Device)
        .options(selectinload(Device.permissions))
        .filter(Device.user_id == user.id)
        .order_by(desc(Device.last_seen_at))
        .all()
    )
    return [DeviceRead.model_validate(r) for r in rows]


@router.get("/{public_id}", response_model=DeviceRead)
def get_device(
    public_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> DeviceRead:
    device = (
        db.query(Device)
        .options(selectinload(Device.permissions))
        .filter(Device.public_id == public_id, Device.user_id == user.id)
        .first()
    )
    if device is None:
        raise HTTPException(404, "Device not found")
    return DeviceRead.model_validate(device)


@router.patch("/{public_id}/permissions", response_model=DeviceRead)
def update_device_permissions(
    public_id: str,
    permissions: list[PermissionUpdateItem],
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> DeviceRead:
    device = (
        db.query(Device)
        .options(selectinload(Device.permissions))
        .filter(Device.public_id == public_id, Device.user_id == user.id)
        .first()
    )
    if device is None:
        raise HTTPException(404, "Device not found")
    existing = {p.permission_key: p for p in device.permissions}
    for item in permissions:
        if item.permission_key in existing:
            existing[item.permission_key].status = item.status
            if item.purpose:
                existing[item.permission_key].purpose = item.purpose
        else:
            db.add(
                DevicePermission(
                    device_id=device.id,
                    permission_key=item.permission_key,
                    status=item.status,
                    purpose=item.purpose,
                )
            )
    device.last_seen_at = now_naive()
    db.commit()
    db.refresh(device)
    return DeviceRead.model_validate(device)


@router.delete("/{public_id}", response_model=MessageResponse)
def disconnect_device(
    public_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    device = (
        db.query(Device)
        .filter(Device.public_id == public_id, Device.user_id == user.id)
        .first()
    )
    if device is None:
        raise HTTPException(404, "Device not found")
    db.delete(device)
    record_audit(db, "device.disconnected", user, {"device_id": public_id}, client_ip(request))
    db.commit()
    return MessageResponse(message="Device disconnected")
