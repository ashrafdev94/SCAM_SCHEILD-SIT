from __future__ import annotations

import time

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.api.deps import client_ip, require_admin
from app.core.config import settings
from app.database.session import get_db
from app.ml_bridge import model_info
from app.models.analysis import Analysis
from app.models.audit import AuditLog
from app.models.intel import DetectionRule
from app.models.user import User, UserRole
from app.schemas.admin import AdminUserRead, AdminUserUpdate, RuleOverride, RuleRead
from app.services.audio_service import whisper_status
from app.services.rules import DEFAULT_RULES
from app.services.stats_service import admin_stats
from app.services.audit_service import record_audit

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/stats")
def stats(db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    return admin_stats(db)


@router.get("/users")
def list_users(
    q: str | None = Query(default=None, max_length=120),
    role: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> dict:
    query = db.query(User)
    if q:
        pattern = f"%{q}%"
        query = query.filter(or_(User.email.ilike(pattern), User.full_name.ilike(pattern)))
    if role in {"USER", "ADMIN"}:
        query = query.filter(User.role == role)
    if is_active is not None:
        query = query.filter(User.is_active.is_(is_active))
    total = query.count()
    users = query.order_by(User.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    counts = dict(
        db.query(Analysis.user_id, func.count(Analysis.id))
        .filter(Analysis.user_id.in_([u.id for u in users] or [0]))
        .group_by(Analysis.user_id)
        .all()
    )
    items = []
    for u in users:
        item = AdminUserRead.model_validate(u)
        item.analysis_count = int(counts.get(u.id, 0))
        items.append(item)
    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(1, (total + page_size - 1) // page_size),
    }


@router.patch("/users/{user_id}")
def update_user(
    user_id: int,
    payload: AdminUserUpdate,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> dict:
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(404, "User not found")
    if target.id == admin.id and (
        payload.is_active is False or payload.role == "USER"
    ):
        raise HTTPException(400, "You cannot disable or demote your own admin account.")
    if payload.is_active is not None:
        target.is_active = payload.is_active
    if payload.role is not None:
        target.role = UserRole(payload.role)
    if payload.is_verified is not None:
        target.is_verified = payload.is_verified
    db.commit()
    db.refresh(target)
    record_audit(
        db,
        "admin.user_updated",
        admin,
        {"target_user_id": target.id, "changes": payload.model_dump(exclude_none=True)},
        client_ip(request),
    )
    return {"message": "User updated", "user": AdminUserRead.model_validate(target)}


@router.get("/system-health")
def system_health(db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    db_status = "ok"
    started = time.perf_counter()
    try:
        db.execute(func.now() if db.bind.dialect.name != "sqlite" else Analysis.__table__.select().limit(0))
    except Exception as exc:  # pragma: no cover
        db_status = f"error: {exc}"
    latency = round((time.perf_counter() - started) * 1000, 2)

    info = model_info()
    whisper = whisper_status()
    return {
        "database": {"status": db_status, "latency_ms": latency, "engine": db.bind.dialect.name},
        "model": {
            "available": info["available"],
            "version": info["version"],
            "algorithm": info["algorithm"],
            "trained_at": info["trained_at"],
            "test_f1": (info.get("test_metrics") or {}).get("f1"),
        },
        "whisper": whisper,
        "api": {"status": "ok", "debug": settings.debug, "docs": settings.docs_url},
    }


@router.get("/rules")
def list_rules(db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    overrides = {r.rule_id: r for r in db.query(DetectionRule).all()}
    items = []
    for rule in DEFAULT_RULES:
        override = overrides.get(rule.rule_id)
        items.append(
            RuleRead(
                rule_id=rule.rule_id,
                category=rule.category,
                severity=rule.severity,
                weight=override.weight if override else rule.weight,
                explanation=rule.explanation,
                action=rule.action,
                enabled=override.enabled if override else rule.enabled,
                overridden=override is not None,
            ).model_dump()
        )
    return {"items": items, "total": len(items)}


@router.patch("/rules/{rule_id}", response_model=RuleRead)
def update_rule(
    rule_id: str,
    payload: RuleOverride,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> RuleRead:
    spec = next((r for r in DEFAULT_RULES if r.rule_id == rule_id), None)
    if spec is None:
        raise HTTPException(404, "Rule not found")
    override = db.query(DetectionRule).filter(DetectionRule.rule_id == rule_id).first()
    if override is None:
        override = DetectionRule(
            rule_id=rule_id,
            category=spec.category,
            severity=spec.severity,
            weight=spec.weight,
            patterns={"regex": spec.patterns},
            explanation=spec.explanation,
            recommended_action=spec.action,
            enabled=spec.enabled,
        )
        db.add(override)
    if payload.enabled is not None:
        override.enabled = payload.enabled
    if payload.weight is not None:
        override.weight = payload.weight
    db.commit()
    db.refresh(override)
    record_audit(
        db, "admin.rule_updated", admin,
        {"rule_id": rule_id, "changes": payload.model_dump(exclude_none=True)}, client_ip(request),
    )
    return RuleRead(
        rule_id=spec.rule_id,
        category=spec.category,
        severity=spec.severity,
        weight=override.weight,
        explanation=spec.explanation,
        action=spec.action,
        enabled=override.enabled,
        overridden=True,
    )


@router.get("/audit-logs")
def audit_logs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> dict:
    query = db.query(AuditLog)
    total = query.count()
    rows = query.order_by(AuditLog.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {
        "items": [
            {
                "id": r.id,
                "action": r.action,
                "actor_email": r.actor_email,
                "detail": r.detail,
                "ip_address": r.ip_address,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(1, (total + page_size - 1) // page_size),
    }
