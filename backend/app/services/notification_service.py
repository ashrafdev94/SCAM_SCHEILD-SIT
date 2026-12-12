"""In-app notification helpers driven by real scan and incident events."""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.notification import Notification


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    *,
    severity: str = "info",
    category: str = "system",
    link: str | None = None,
    meta: dict | None = None,
) -> Notification:
    notif = Notification(
        user_id=user_id,
        title=title[:160],
        message=message,
        severity=severity,
        category=category,
        link=link,
        meta=meta or {},
    )
    db.add(notif)
    db.flush()
    return notif
