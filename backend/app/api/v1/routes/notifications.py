from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.notification import Notification
from app.models.user import User
from app.schemas.analysis import MessageResponse
from app.schemas.notification import NotificationListResponse, NotificationRead

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=NotificationListResponse)
def list_notifications(
    unread_only: bool = Query(default=False),
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> NotificationListResponse:
    base = db.query(Notification).filter(Notification.user_id == user.id)
    unread_count = base.filter(Notification.is_read.is_(False)).count()
    total = base.count()
    query = base.filter(Notification.is_read.is_(False)) if unread_only else base
    rows = query.order_by(desc(Notification.created_at)).limit(limit).all()
    return NotificationListResponse(
        items=[NotificationRead.model_validate(r) for r in rows],
        unread_count=unread_count,
        total=total,
    )


@router.patch("/{public_id}/read", response_model=NotificationRead)
def mark_read(
    public_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> NotificationRead:
    notif = (
        db.query(Notification)
        .filter(Notification.public_id == public_id, Notification.user_id == user.id)
        .first()
    )
    if notif is None:
        raise HTTPException(404, "Notification not found")
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return NotificationRead.model_validate(notif)


@router.post("/read-all", response_model=MessageResponse)
def mark_all_read(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    db.query(Notification).filter(
        Notification.user_id == user.id, Notification.is_read.is_(False)
    ).update({"is_read": True}, synchronize_session=False)
    db.commit()
    return MessageResponse(message="All notifications marked as read")
