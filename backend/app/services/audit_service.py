from sqlalchemy.orm import Session

from app.models.audit import AuditLog
from app.models.user import User


def record_audit(
    db: Session,
    action: str,
    user: User | None = None,
    detail: dict | None = None,
    ip_address: str | None = None,
) -> None:
    """Audit metadata only - never message contents, passwords or tokens."""
    log = AuditLog(
        user_id=user.id if user else None,
        actor_email=user.email if user else None,
        action=action,
        detail=detail or {},
        ip_address=ip_address,
    )
    db.add(log)
    db.commit()
