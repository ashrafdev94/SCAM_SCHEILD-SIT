from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy import desc
from sqlalchemy.orm import Session, selectinload

from app.api.deps import client_ip, get_current_user
from app.database.session import get_db
from app.models.mobile import Device, DeviceSyncLog, EmailIntegration, MobileEvent
from app.models.user import User
from app.schemas.analysis import MessageResponse
from app.schemas.mobile import MobileEventRead
from app.services.audit_service import record_audit

router = APIRouter(tags=["communication-and-privacy"])


@router.get("/communication/sources")
def list_communication_sources(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    devices = (
        db.query(Device)
        .options(selectinload(Device.permissions))
        .filter(Device.user_id == user.id, Device.is_active.is_(True))
        .all()
    )
    integrations = (
        db.query(EmailIntegration)
        .filter(EmailIntegration.user_id == user.id, EmailIntegration.status == "connected")
        .all()
    )

    perm_summary = {"sms_monitoring": "not_configured", "call_screening": "not_configured", "notification_listener": "not_configured"}
    for d in devices:
        for p in d.permissions:
            if p.permission_key in perm_summary and p.status == "granted":
                perm_summary[p.permission_key] = "granted"
            elif p.permission_key in perm_summary and perm_summary[p.permission_key] == "not_configured":
                perm_summary[p.permission_key] = p.status

    return {
        "phone_verified": user.phone_verified,
        "device_count": len(devices),
        "sources": {
            "sms": perm_summary["sms_monitoring"],
            "calls": perm_summary["call_screening"],
            "notifications": perm_summary["notification_listener"],
            "gmail": any(i.provider == "gmail" for i in integrations),
            "outlook": any(i.provider == "outlook" for i in integrations),
        },
    }


@router.get("/privacy/export")
def export_mobile_data(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    events = (
        db.query(MobileEvent)
        .filter(MobileEvent.user_id == user.id)
        .order_by(desc(MobileEvent.created_at))
        .limit(500)
        .all()
    )
    return {
        "user_email": user.email,
        "phone_number": user.phone_number,
        "total_events": len(events),
        "events": [MobileEventRead.model_validate(e).model_dump() for e in events],
    }


@router.delete("/privacy/data", response_model=MessageResponse)
def delete_mobile_data(
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    deleted_events = (
        db.query(MobileEvent)
        .filter(MobileEvent.user_id == user.id)
        .delete(synchronize_session=False)
    )
    db.query(DeviceSyncLog).filter(DeviceSyncLog.user_id == user.id).delete(synchronize_session=False)
    record_audit(db, "privacy.mobile_data_deleted", user, {"deleted_events": deleted_events}, client_ip(request))
    db.commit()
    return MessageResponse(message=f"Deleted {deleted_events} mobile communication events.")
