from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.services.stats_service import VALID_RANGES, user_dashboard

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/stats")
def stats(
    range: str = Query(default="30d", alias="range"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    if range not in VALID_RANGES:
        range = "30d"
    data = user_dashboard(db, user.id, range)
    data["user"] = {"full_name": user.full_name, "email": user.email}
    return data
