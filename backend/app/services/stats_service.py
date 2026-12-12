from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.time import now_naive
from app.models.analysis import Analysis
from app.models.user import User
from app.services.risk_engine import CATEGORY_NAMES

VALID_RANGES = {"7d": 7, "30d": 30, "90d": 90, "all": None}


def range_start(range_value: str) -> datetime | None:
    days = VALID_RANGES.get(range_value, 30)
    if days is None:
        return None
    return now_naive() - timedelta(days=days)


def user_dashboard(db: Session, user_id: int, range_value: str = "30d") -> dict:
    start = range_start(range_value)
    base = db.query(Analysis).filter(Analysis.user_id == user_id)
    if start is not None:
        base = base.filter(Analysis.created_at >= start)

    rows = base.all()
    total = len(rows)
    threats = sum(1 for r in rows if r.classification == "scam")
    suspicious = sum(1 for r in rows if r.classification == "suspicious")

    risk_counts = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
    type_counts = {"text": 0, "audio": 0, "url": 0, "email": 0, "document": 0, "qr": 0}
    category_counts: dict[str, int] = {}
    daily: dict[str, dict] = {}
    for r in rows:
        risk_counts[r.risk_level] = risk_counts.get(r.risk_level, 0) + 1
        type_counts[r.analysis_type] = type_counts.get(r.analysis_type, 0) + 1
        if r.category:
            category_counts[r.category] = category_counts.get(r.category, 0) + 1
        day = r.created_at.strftime("%Y-%m-%d")
        bucket = daily.setdefault(day, {"date": day, "analyses": 0, "threats": 0})
        bucket["analyses"] += 1
        if r.classification == "scam":
            bucket["threats"] += 1

    # Fill missing days so the chart has a continuous axis for finite ranges.
    days = VALID_RANGES.get(range_value, 30)
    trend = []
    if days:
        today = now_naive().date()
        for offset in range(days - 1, -1, -1):
            day = (today - timedelta(days=offset)).isoformat()
            trend.append(daily.get(day, {"date": day, "analyses": 0, "threats": 0}))
    else:
        trend = sorted(daily.values(), key=lambda x: x["date"])

    recent = (
        base.order_by(Analysis.created_at.desc())
        .limit(6)
        .all()
    )
    recent_items = [
        {
            "public_id": r.public_id,
            "analysis_type": r.analysis_type,
            "classification": r.classification,
            "risk_level": r.risk_level,
            "risk_score": r.risk_score,
            "category": r.category,
            "created_at": r.created_at.isoformat(),
            "preview": (r.content or r.transcript or "")[:120],
        }
        for r in recent
    ]

    return {
        "range": range_value,
        "totals": {
            "analyses": total,
            "threats": threats,
            "suspicious": suspicious,
            "voice": type_counts.get("audio", 0),
            "urls": type_counts.get("url", 0),
            "text": type_counts.get("text", 0),
            "emails": type_counts.get("email", 0),
            "documents": type_counts.get("document", 0),
            "qr": type_counts.get("qr", 0),
            "safe_or_unclear": total - threats,
        },
        "risk_distribution": [{"level": k, "count": v} for k, v in risk_counts.items()],
        "type_distribution": [{"type": k, "count": v} for k, v in type_counts.items()],
        "category_distribution": sorted(
            [
                {"category": k, "label": CATEGORY_NAMES.get(k, k), "count": v}
                for k, v in category_counts.items()
            ],
            key=lambda x: x["count"],
            reverse=True,
        )[:8],
        "trend": trend,
        "recent": recent_items,
        "has_data": total > 0,
    }


def admin_stats(db: Session) -> dict:
    total_users = db.query(func.count(User.id)).scalar() or 0
    active_users = db.query(func.count(User.id)).filter(User.is_active.is_(True)).scalar() or 0
    admins = db.query(func.count(User.id)).filter(User.role == "ADMIN").scalar() or 0
    week_ago = now_naive() - timedelta(days=7)
    new_users = db.query(func.count(User.id)).filter(User.created_at >= week_ago).scalar() or 0

    total_analyses = db.query(func.count(Analysis.id)).scalar() or 0
    type_rows = db.query(Analysis.analysis_type, func.count(Analysis.id)).group_by(Analysis.analysis_type).all()
    risk_rows = db.query(Analysis.risk_level, func.count(Analysis.id)).group_by(Analysis.risk_level).all()
    cat_rows = (
        db.query(Analysis.category, func.count(Analysis.id))
        .filter(Analysis.category.isnot(None))
        .group_by(Analysis.category)
        .all()
    )
    threats = db.query(func.count(Analysis.id)).filter(Analysis.classification == "scam").scalar() or 0
    last_7 = db.query(func.count(Analysis.id)).filter(Analysis.created_at >= week_ago).scalar() or 0

    return {
        "users": {
            "total": total_users,
            "active": active_users,
            "disabled": total_users - active_users,
            "admins": admins,
            "new_last_7_days": new_users,
        },
        "analyses": {
            "total": total_analyses,
            "threats": threats,
            "last_7_days": last_7,
            "by_type": {k: v for k, v in type_rows},
        },
        "risk_distribution": [{"level": k, "count": v} for k, v in risk_rows],
        "category_distribution": [
            {"category": k, "label": CATEGORY_NAMES.get(k, k), "count": v} for k, v in cat_rows
        ],
    }
