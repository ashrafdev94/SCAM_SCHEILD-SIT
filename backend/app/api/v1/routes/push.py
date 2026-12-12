from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.mobile import Device, PushSubscription
from app.models.user import User
from app.schemas.analysis import MessageResponse
from app.schemas.mobile import PushRegisterRequest

router = APIRouter(prefix="/push", tags=["push"])


@router.post("/register", response_model=MessageResponse, status_code=201)
def register_push(
    payload: PushRegisterRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    device_id = None
    if payload.device_public_id:
        dev = (
            db.query(Device)
            .filter(Device.public_id == payload.device_public_id, Device.user_id == user.id)
            .first()
        )
        if dev:
            device_id = dev.id

    existing = (
        db.query(PushSubscription)
        .filter(
            PushSubscription.user_id == user.id,
            PushSubscription.endpoint_or_token == payload.endpoint_or_token,
        )
        .first()
    )
    if existing is None:
        db.add(
            PushSubscription(
                user_id=user.id,
                device_id=device_id,
                platform=payload.platform,
                endpoint_or_token=payload.endpoint_or_token,
                p256dh=payload.p256dh,
                auth_secret=payload.auth_secret,
                is_active=True,
            )
        )
    else:
        existing.is_active = True
        existing.device_id = device_id
    db.commit()
    return MessageResponse(message="Push subscription registered")


@router.delete("/unregister", response_model=MessageResponse)
def unregister_push(
    endpoint_or_token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    row = (
        db.query(PushSubscription)
        .filter(
            PushSubscription.user_id == user.id,
            PushSubscription.endpoint_or_token == endpoint_or_token,
        )
        .first()
    )
    if row is None:
        raise HTTPException(404, "Push subscription not found")
    db.delete(row)
    db.commit()
    return MessageResponse(message="Push subscription removed")
