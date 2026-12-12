from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import desc
from sqlalchemy.orm import Session, selectinload

from app.api.deps import client_ip, get_current_user
from app.core.time import now_naive
from app.database.session import get_db
from app.models.analysis import Analysis
from app.models.incident import INCIDENT_SEVERITIES, INCIDENT_STATUSES, Incident, IncidentNote
from app.models.user import User, UserRole
from app.schemas.incident import IncidentCreate, IncidentNoteCreate, IncidentRead, IncidentUpdate
from app.services.audit_service import record_audit
from app.services.notification_service import create_notification

router = APIRouter(prefix="/incidents", tags=["incidents"])


def _get_accessible_incident(db: Session, user: User, public_id: str) -> Incident:
    inc = (
        db.query(Incident)
        .options(selectinload(Incident.notes))
        .filter(Incident.public_id == public_id)
        .first()
    )
    if inc is None:
        raise HTTPException(404, "Incident not found")
    if inc.user_id != user.id and user.role != UserRole.ADMIN:
        raise HTTPException(403, "You do not have access to this incident")
    return inc


@router.get("", response_model=list[IncidentRead])
def list_incidents(
    status: str | None = Query(default=None),
    severity: str | None = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[IncidentRead]:
    query = db.query(Incident).options(selectinload(Incident.notes))
    if user.role != UserRole.ADMIN:
        query = query.filter(Incident.user_id == user.id)
    if status and status.upper() in INCIDENT_STATUSES:
        query = query.filter(Incident.status == status.upper())
    if severity and severity.upper() in INCIDENT_SEVERITIES:
        query = query.filter(Incident.severity == severity.upper())
    rows = query.order_by(desc(Incident.updated_at)).limit(100).all()
    return [IncidentRead.model_validate(r) for r in rows]


@router.post("", response_model=IncidentRead, status_code=201)
def create_incident(
    payload: IncidentCreate,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> IncidentRead:
    sev = payload.severity.upper()
    if sev not in INCIDENT_SEVERITIES:
        raise HTTPException(422, "Invalid incident severity")

    analysis_id = None
    evidence_summary: dict = {}
    category = payload.category
    if payload.analysis_public_id:
        analysis = db.query(Analysis).filter(Analysis.public_id == payload.analysis_public_id).first()
        if analysis is None:
            raise HTTPException(404, "Linked analysis not found")
        if analysis.user_id != user.id and user.role != UserRole.ADMIN:
            raise HTTPException(403, "You do not have access to the linked analysis")
        analysis_id = analysis.id
        category = category or analysis.category
        evidence_summary = {
            "analysis_public_id": analysis.public_id,
            "analysis_type": analysis.analysis_type,
            "risk_score": analysis.risk_score,
            "risk_level": analysis.risk_level,
            "classification": analysis.classification,
            "explanation": analysis.explanation,
        }

    inc = Incident(
        user_id=user.id,
        analysis_id=analysis_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        severity=sev,
        status="NEW",
        category=category,
        evidence_summary=evidence_summary,
    )
    db.add(inc)
    db.flush()
    db.add(
        IncidentNote(
            incident_id=inc.id,
            author_id=user.id,
            note="Incident created.",
            note_type="status_change",
        )
    )
    create_notification(
        db,
        user.id,
        title=f"Incident created: {inc.title[:80]}",
        message=f"Severity: {sev} · Status: NEW",
        severity="high" if sev in {"HIGH", "CRITICAL"} else "info",
        category="incident",
        link="/dashboard/incidents",
        meta={"incident_id": inc.public_id},
    )
    record_audit(
        db,
        "incident.created",
        user,
        {"incident_id": inc.public_id, "severity": sev},
        client_ip(request),
    )
    db.commit()
    db.refresh(inc)
    return IncidentRead.model_validate(inc)


@router.get("/{public_id}", response_model=IncidentRead)
def get_incident(
    public_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> IncidentRead:
    return IncidentRead.model_validate(_get_accessible_incident(db, user, public_id))


@router.patch("/{public_id}", response_model=IncidentRead)
def update_incident(
    public_id: str,
    payload: IncidentUpdate,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> IncidentRead:
    inc = _get_accessible_incident(db, user, public_id)
    changes: list[str] = []

    if payload.status is not None:
        next_status = payload.status.upper()
        if next_status not in INCIDENT_STATUSES:
            raise HTTPException(422, "Invalid incident status")
        if next_status != inc.status:
            changes.append(f"Status changed from {inc.status} to {next_status}")
            inc.status = next_status
            if next_status in {"RESOLVED", "FALSE_POSITIVE", "ARCHIVED"}:
                inc.resolved_at = now_naive()

    if payload.severity is not None:
        next_sev = payload.severity.upper()
        if next_sev not in INCIDENT_SEVERITIES:
            raise HTTPException(422, "Invalid incident severity")
        if next_sev != inc.severity:
            changes.append(f"Severity changed from {inc.severity} to {next_sev}")
            inc.severity = next_sev

    if payload.assigned_to_id is not None:
        if user.role != UserRole.ADMIN:
            raise HTTPException(403, "Only administrators can assign investigators")
        assignee = db.get(User, payload.assigned_to_id)
        if assignee is None:
            raise HTTPException(404, "Assignee user not found")
        inc.assigned_to_id = assignee.id
        changes.append(f"Assigned to {assignee.email}")

    if changes:
        db.add(
            IncidentNote(
                incident_id=inc.id,
                author_id=user.id,
                note="; ".join(changes),
                note_type="status_change",
            )
        )
    if payload.note and payload.note.strip():
        db.add(
            IncidentNote(
                incident_id=inc.id,
                author_id=user.id,
                note=payload.note.strip(),
                note_type="note",
            )
        )

    create_notification(
        db,
        inc.user_id,
        title=f"Incident updated: {inc.title[:80]}",
        message="; ".join(changes) if changes else "New investigation note added.",
        severity="info",
        category="incident",
        link="/dashboard/incidents",
        meta={"incident_id": inc.public_id, "status": inc.status},
    )
    record_audit(
        db,
        "incident.updated",
        user,
        {"incident_id": inc.public_id, "status": inc.status, "severity": inc.severity},
        client_ip(request),
    )
    db.commit()
    db.refresh(inc)
    return IncidentRead.model_validate(inc)


@router.post("/{public_id}/notes", response_model=IncidentRead)
def add_incident_note(
    public_id: str,
    payload: IncidentNoteCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> IncidentRead:
    inc = _get_accessible_incident(db, user, public_id)
    db.add(
        IncidentNote(
            incident_id=inc.id,
            author_id=user.id,
            note=payload.note.strip(),
            note_type="note",
        )
    )
    db.commit()
    db.refresh(inc)
    return IncidentRead.model_validate(inc)
