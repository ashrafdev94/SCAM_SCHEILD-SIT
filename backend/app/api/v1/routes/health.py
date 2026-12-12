from datetime import datetime, timezone

from fastapi import APIRouter
from sqlalchemy import text

from app.core.config import settings
from app.database.session import SessionLocal
from app.ml_bridge import model_info
from app.services.audio_service import whisper_status

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict:
    db = SessionLocal()
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False
    finally:
        db.close()
    return {
        "status": "ok" if db_ok else "degraded",
        "app": settings.app_name,
        "time": datetime.now(timezone.utc).isoformat(),
        "database": "ok" if db_ok else "unavailable",
        "ml": {"available": model_info()["available"], "version": model_info()["version"]},
        "audio": {"available": whisper_status()["available"], "model": whisper_status()["model_size"]},
    }
