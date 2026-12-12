from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.intel import ScamCategory
from app.models.user import User

router = APIRouter(prefix="/intel", tags=["intelligence"])


@router.get("/categories")
def categories(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    rows = db.query(ScamCategory).filter(ScamCategory.is_active.is_(True)).order_by(ScamCategory.name).all()
    return {
        "items": [
            {"slug": r.slug, "name": r.name, "description": r.description} for r in rows
        ]
    }
