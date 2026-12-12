from __future__ import annotations

from datetime import date, datetime, time

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import asc, desc, func, or_
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.analysis import Analysis
from app.models.user import User, UserRole
from app.schemas.analysis import (
    AnalysisRead,
    AnalysisSummary,
    BulkDeleteRequest,
    MessageResponse,
    PaginatedAnalyses,
)
from app.services.report_service import build_history_csv, build_report

router = APIRouter(prefix="/history", tags=["history"])

VALID_TYPES = {"text", "audio", "url", "email", "document", "qr"}
VALID_RISKS = {"LOW", "MEDIUM", "HIGH", "CRITICAL"}


def _owned(db: Session, user: User, public_id: str, with_indicators: bool = True) -> Analysis:
    query = db.query(Analysis)
    if with_indicators:
        query = query.options(selectinload(Analysis.indicators))
    analysis = query.filter(Analysis.public_id == public_id).first()
    if analysis is None:
        raise HTTPException(404, "Analysis not found")
    if analysis.user_id != user.id and user.role != UserRole.ADMIN:
        raise HTTPException(403, "You do not have access to this analysis")
    return analysis


@router.get("", response_model=PaginatedAnalyses)
def list_history(
    q: str | None = Query(default=None, max_length=120),
    analysis_type: str | None = Query(default=None, alias="type"),
    risk_level: str | None = Query(default=None, alias="risk"),
    from_date: date | None = None,
    to_date: date | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    sort: str = Query(default="newest"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> PaginatedAnalyses:
    query = db.query(Analysis).filter(Analysis.user_id == user.id)
    if q:
        pattern = f"%{q}%"
        query = query.filter(or_(Analysis.content.ilike(pattern), Analysis.transcript.ilike(pattern)))
    if analysis_type:
        if analysis_type not in VALID_TYPES:
            raise HTTPException(422, "Invalid analysis type filter")
        query = query.filter(Analysis.analysis_type == analysis_type)
    if risk_level:
        if risk_level.upper() not in VALID_RISKS:
            raise HTTPException(422, "Invalid risk filter")
        query = query.filter(Analysis.risk_level == risk_level.upper())
    if from_date:
        query = query.filter(Analysis.created_at >= datetime.combine(from_date, time.min))
    if to_date:
        query = query.filter(Analysis.created_at <= datetime.combine(to_date, time.max))

    total = query.count()
    ordering = {
        "newest": desc(Analysis.created_at),
        "oldest": asc(Analysis.created_at),
        "risk_desc": desc(Analysis.risk_score),
        "risk_asc": asc(Analysis.risk_score),
    }.get(sort, desc(Analysis.created_at))
    rows = query.order_by(ordering).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for r in rows:
        summary = AnalysisSummary.model_validate(r)
        content = r.content if r.analysis_type != "audio" else r.transcript
        summary.preview = (content or "")[:140]
        items.append(summary)
    pages = max(1, (total + page_size - 1) // page_size)
    return PaginatedAnalyses(items=items, total=total, page=page, page_size=page_size, pages=pages)


@router.get("/export.csv")
def export_history_csv(
    analysis_type: str | None = Query(default=None, alias="type"),
    risk_level: str | None = Query(default=None, alias="risk"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    query = db.query(Analysis).filter(Analysis.user_id == user.id)
    if analysis_type and analysis_type in VALID_TYPES:
        query = query.filter(Analysis.analysis_type == analysis_type)
    if risk_level and risk_level.upper() in VALID_RISKS:
        query = query.filter(Analysis.risk_level == risk_level.upper())
    rows = query.order_by(desc(Analysis.created_at)).limit(1000).all()
    csv_data = build_history_csv(rows)
    return Response(
        content=csv_data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="scamshield-history.csv"'},
    )


@router.get("/{public_id}", response_model=AnalysisRead)
def get_analysis(
    public_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnalysisRead:
    return AnalysisRead.model_validate(_owned(db, user, public_id))


@router.delete("/{public_id}", response_model=MessageResponse)
def delete_analysis(
    public_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    analysis = _owned(db, user, public_id, with_indicators=False)
    if analysis.user_id != user.id:
        raise HTTPException(403, "Only the owner can delete an analysis")
    db.delete(analysis)
    db.commit()
    return MessageResponse(message="Analysis deleted")


@router.post("/bulk-delete", response_model=MessageResponse)
def bulk_delete(
    payload: BulkDeleteRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    deleted = (
        db.query(Analysis)
        .filter(Analysis.user_id == user.id, Analysis.public_id.in_(payload.ids))
        .delete(synchronize_session=False)
    )
    db.commit()
    return MessageResponse(message=f"Deleted {deleted} analyses")


@router.get("/{public_id}/report.pdf")
def download_report(
    public_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    analysis = _owned(db, user, public_id)
    pdf = build_report(analysis, user.email)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="scamshield-report-{public_id[:8]}.pdf"'
        },
    )
