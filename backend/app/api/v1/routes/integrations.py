from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.api.deps import client_ip, get_current_user
from app.core.security import hash_token
from app.core.time import now_naive
from app.database.session import get_db
from app.models.mobile import EmailIntegration
from app.models.user import User
from app.schemas.analysis import MessageResponse
from app.schemas.mobile import EmailIntegrationConnectRequest, EmailIntegrationRead
from app.services.audit_service import record_audit

router = APIRouter(prefix="/integrations", tags=["integrations"])


@router.get("", response_model=list[EmailIntegrationRead])
def list_integrations(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[EmailIntegrationRead]:
    rows = (
        db.query(EmailIntegration)
        .filter(EmailIntegration.user_id == user.id)
        .order_by(desc(EmailIntegration.created_at))
        .all()
    )
    return [EmailIntegrationRead.model_validate(r) for r in rows]


def _connect_provider(
    provider: str,
    payload: EmailIntegrationConnectRequest,
    request: Request,
    db: Session,
    user: User,
) -> EmailIntegrationRead:
    existing = (
        db.query(EmailIntegration)
        .filter(
            EmailIntegration.user_id == user.id,
            EmailIntegration.provider == provider,
            EmailIntegration.email_address == payload.email_address.strip().lower(),
        )
        .first()
    )
    token_ref = hash_token(payload.oauth_code) if payload.oauth_code else None
    if existing is None:
        existing = EmailIntegration(
            user_id=user.id,
            provider=provider,
            email_address=payload.email_address.strip().lower(),
            status="connected",
            scopes=payload.scopes,
            token_ref=token_ref,
            last_synced_at=now_naive(),
        )
        db.add(existing)
    else:
        existing.status = "connected"
        existing.scopes = payload.scopes
        if token_ref:
            existing.token_ref = token_ref
        existing.last_synced_at = now_naive()

    record_audit(
        db,
        f"integration.{provider}_connected",
        user,
        {"email": existing.email_address, "scopes": payload.scopes},
        client_ip(request),
    )
    db.commit()
    db.refresh(existing)
    return EmailIntegrationRead.model_validate(existing)


@router.post("/gmail/connect", response_model=EmailIntegrationRead, status_code=201)
def connect_gmail(
    payload: EmailIntegrationConnectRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> EmailIntegrationRead:
    return _connect_provider("gmail", payload, request, db, user)


@router.post("/outlook/connect", response_model=EmailIntegrationRead, status_code=201)
def connect_outlook(
    payload: EmailIntegrationConnectRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> EmailIntegrationRead:
    return _connect_provider("outlook", payload, request, db, user)


@router.delete("/{public_id}", response_model=MessageResponse)
def disconnect_integration(
    public_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    row = (
        db.query(EmailIntegration)
        .filter(EmailIntegration.public_id == public_id, EmailIntegration.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(404, "Integration not found")
    db.delete(row)
    record_audit(db, "integration.disconnected", user, {"provider": row.provider}, client_ip(request))
    db.commit()
    return MessageResponse(message=f"{row.provider.title()} account disconnected")
