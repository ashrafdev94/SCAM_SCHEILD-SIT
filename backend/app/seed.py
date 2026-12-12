"""Idempotent startup seed data."""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from pathlib import Path

from app.core.security import hash_password
from app.database.session import SessionLocal
from app.ml_bridge import model_info
from app.models.intel import DetectionRule, ModelVersion
from app.models.user import User, UserRole
from app.services.rules import DEFAULT_RULES

logger = logging.getLogger(__name__)


def seed_rules() -> int:
    db = SessionLocal()
    created = 0
    try:
        existing = {r.rule_id for r in db.query(DetectionRule.rule_id).all()}
        for spec in DEFAULT_RULES:
            if spec.rule_id in existing:
                continue
            db.add(
                DetectionRule(
                    rule_id=spec.rule_id,
                    category=spec.category,
                    severity=spec.severity,
                    weight=spec.weight,
                    patterns={"regex": spec.patterns},
                    explanation=spec.explanation,
                    recommended_action=spec.action,
                    enabled=spec.enabled,
                )
            )
            created += 1
        db.commit()
    finally:
        db.close()
    return created


def seed_model_version() -> None:
    info = model_info()
    if not info["available"] or not info["version"]:
        return
    db = SessionLocal()
    try:
        if db.query(ModelVersion).filter_by(version=info["version"]).first():
            return
        db.query(ModelVersion).update({ModelVersion.is_active: False})
        trained_at = None
        if info.get("trained_at"):
            try:
                trained_at = datetime.fromisoformat(info["trained_at"]).replace(tzinfo=None)
            except ValueError:
                trained_at = None
        db.add(
            ModelVersion(
                version=info["version"],
                algorithm=info["algorithm"] or "unknown",
                artifact_path=str(Path("ml/artifacts") / "text_scam_pipeline.joblib"),
                metrics=info.get("test_metrics") or {},
                trained_at=trained_at or datetime.now(timezone.utc).replace(tzinfo=None),
                is_active=True,
            )
        )
        db.commit()
    finally:
        db.close()


def seed_admin(email: str, password: str, full_name: str = "ScamShield Admin") -> User | None:
    from sqlalchemy import func

    db = SessionLocal()
    try:
        email = email.strip().lower()
        existing = db.query(User).filter(func.lower(User.email) == email).first()
        if existing:
            if existing.role != UserRole.ADMIN:
                existing.role = UserRole.ADMIN
                db.commit()
            return existing
        user = User(
            full_name=full_name,
            email=email,
            password_hash=hash_password(password),
            role=UserRole.ADMIN,
            is_verified=True,
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        logger.info("Seeded admin account %s", email)
        return user
    finally:
        db.close()
