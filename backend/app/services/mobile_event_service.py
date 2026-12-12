"""Centralized mobile event processing and real-time SSE broadcast."""
from __future__ import annotations

import asyncio
import json
import re
from collections import defaultdict
from datetime import datetime
from typing import Any

from sqlalchemy.orm import Session

from app.core.security import redact_sensitive_text
from app.core.time import now_naive
from app.models.mobile import MOBILE_EVENT_TYPES, Device, DeviceSyncLog, MobileEvent
from app.models.user import User
from app.services import analysis_service
from app.services.notification_service import create_notification

# In-process per-user SSE subscriber queues for real-time Web <-> Mobile sync.
_user_streams: dict[int, set[asyncio.Queue]] = defaultdict(set)


def subscribe_user_stream(user_id: int) -> asyncio.Queue:
    q: asyncio.Queue = asyncio.Queue(maxsize=50)
    _user_streams[user_id].add(q)
    return q


def unsubscribe_user_stream(user_id: int, q: asyncio.Queue) -> None:
    _user_streams[user_id].discard(q)
    if not _user_streams[user_id]:
        _user_streams.pop(user_id, None)


def broadcast_user_event(user_id: int, event_payload: dict[str, Any]) -> None:
    queues = list(_user_streams.get(user_id, ()))
    if not queues:
        return
    msg = json.dumps(event_payload, default=str)
    for q in queues:
        try:
            q.put_nowait(msg)
        except asyncio.QueueFull:
            pass


def _screen_caller_text(sender: str | None, content: str) -> tuple[str, str, float, list[dict], str]:
    """Evaluate caller metadata using local deterministic rules (never fabricates)."""
    num = (sender or content or "").strip()
    evidence: list[dict] = []
    score = 15.0

    if not num or num.lower() in {"unknown", "private", "restricted", "anonymous"}:
        score = 35.0
        classification = "UNKNOWN CALLER"
        evidence.append({
            "rule_id": "CALL-UNKNOWN-001",
            "severity": "medium",
            "explanation": "Caller number is hidden or unavailable.",
        })
        action = "Do not share OTPs, PINs, or financial details with unverified callers."
    elif re.search(r"(?i)\b(spam|scam|fraud|telemarketer|robocall)\b", content):
        score = 82.0
        classification = "KNOWN SPAM INDICATORS"
        evidence.append({
            "rule_id": "CALL-SPAM-002",
            "severity": "high",
            "explanation": "Caller metadata matches spam/fraud indicator keywords.",
        })
        action = "Screen or decline the call. Verify any claimed organization via its official number."
    elif re.match(r"^\+?1?(140|160|1800)", num) or len(re.sub(r"\D", "", num)) < 7:
        score = 45.0
        classification = "SUSPICIOUS CALLER"
        evidence.append({
            "rule_id": "CALL-PATTERN-003",
            "severity": "medium",
            "explanation": "Short-code or telemarketing prefix pattern detected.",
        })
        action = "Be cautious; never approve UPI collect requests or share OTPs on incoming calls."
    else:
        classification = "SAFE INDICATORS FOUND"
        action = "No spam indicators found in caller metadata. Still verify sensitive requests."

    risk_level = (
        "CRITICAL" if score >= 75 else "HIGH" if score >= 50 else "MEDIUM" if score >= 25 else "LOW"
    )
    return classification, risk_level, score, evidence, action


def process_mobile_event(
    db: Session,
    user: User,
    *,
    event_type: str,
    content: str,
    sender: str | None = None,
    source_app: str | None = None,
    device_public_id: str | None = None,
    client_event_id: str | None = None,
    event_timestamp: datetime | None = None,
    is_demo: bool = False,
) -> MobileEvent:
    etype = event_type.upper().strip()
    if etype not in MOBILE_EVENT_TYPES:
        raise analysis_service.AnalysisError(f"Unsupported mobile event type: {etype}", 422)

    if client_event_id:
        existing = (
            db.query(MobileEvent)
            .filter(MobileEvent.user_id == user.id, MobileEvent.client_event_id == client_event_id)
            .first()
        )
        if existing is not None:
            return existing

    device = None
    if device_public_id:
        device = (
            db.query(Device)
            .filter(Device.public_id == device_public_id, Device.user_id == user.id)
            .first()
        )
        if device:
            device.last_seen_at = now_naive()

    analysis = None
    if etype == "CALL_SCREENED":
        classification, risk_level, risk_score, evidence, action = _screen_caller_text(sender, content)
        confidence = None
        model_version = "call-heuristics-v1"
    elif etype == "URL_SUBMITTED":
        analysis = analysis_service.analyze_url(db, user, content)
    elif etype == "EMAIL_RECEIVED":
        analysis = analysis_service.analyze_email(
            db, user, sender=sender, subject=source_app or "Mobile Email", body=content
        )
    else:
        # SMS_RECEIVED, NOTIFICATION_RECEIVED, QR_DETECTED, USER_REPORTED_EVENT, IMAGE_SUBMITTED
        analysis = analysis_service.analyze_text(db, user, content)

    if analysis is not None:
        if is_demo:
            analysis.meta = {**(analysis.meta or {}), "demo_data": True}
        classification = analysis.classification
        risk_level = analysis.risk_level
        risk_score = analysis.risk_score
        confidence = analysis.model_confidence
        model_version = analysis.model_version
        action = (analysis.recommendations or ["Verify through official channels."])[0]
        evidence = [
            {
                "rule_id": ind.rule_id,
                "severity": ind.severity,
                "explanation": ind.explanation,
                "evidence": ind.evidence,
            }
            for ind in analysis.indicators
        ]

    safe_preview = redact_sensitive_text(content)[:280]
    ev = MobileEvent(
        user_id=user.id,
        device_id=device.id if device else None,
        analysis_id=analysis.id if analysis else None,
        client_event_id=client_event_id,
        event_type=etype,
        source_app=source_app,
        sender=sender,
        content_preview=safe_preview,
        classification=classification,
        risk_level=risk_level,
        risk_score=risk_score,
        confidence=confidence,
        evidence=evidence,
        recommended_action=action,
        model_version=model_version,
        is_demo=is_demo,
        event_timestamp=event_timestamp or now_naive(),
        synced_at=now_naive(),
    )
    db.add(ev)
    if device:
        db.add(
            DeviceSyncLog(
                device_id=device.id,
                user_id=user.id,
                sync_type="event_upload",
                events_uploaded=1,
                events_downloaded=0,
                status="success",
                detail=f"{etype} ({risk_level})",
            )
        )
    if risk_level in {"HIGH", "CRITICAL"} and not is_demo:
        create_notification(
            db,
            user.id,
            title=f"Mobile {etype.replace('_', ' ').title()} Alert ({risk_level})",
            message=f"Score {risk_score:.0f}/100 from {sender or source_app or 'mobile'}. {action}",
            severity="critical" if risk_level == "CRITICAL" else "high",
            category="threat_alert",
            link="/dashboard/mobile-events",
            meta={"mobile_event_id": ev.public_id, "risk_score": risk_score},
        )
    db.commit()
    db.refresh(ev)

    broadcast_user_event(
        user.id,
        {
            "type": "mobile_event",
            "public_id": ev.public_id,
            "event_type": ev.event_type,
            "risk_level": ev.risk_level,
            "risk_score": ev.risk_score,
            "classification": ev.classification,
            "sender": ev.sender,
            "is_demo": ev.is_demo,
            "synced_at": ev.synced_at.isoformat(),
        },
    )
    return ev
