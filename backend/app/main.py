from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.logging import configure_logging
from app.database.init_db import init_db
from app.middleware.security import CSRFMiddleware, RateLimitMiddleware, RequestContextMiddleware
from app.seed import seed_admin, seed_model_version, seed_rules

configure_logging("DEBUG" if settings.debug else "INFO")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    rules = seed_rules()
    seed_model_version()
    if settings.debug and settings.demo_mode:
        import os

        admin_email = os.getenv("ADMIN_EMAIL")
        admin_password = os.getenv("ADMIN_PASSWORD")
        if admin_email and admin_password:
            seed_admin(admin_email, admin_password)
    logger.info("ScamShield API started (rules seeded: %s)", rules)
    yield


app = FastAPI(
    title="ScamShield AI API",
    version="1.0.0",
    description=(
        "Multimodal scam detection API: text classification, rule-based threat "
        "intelligence, voice transcription and URL analysis. Risk scores are "
        "assessments, not probabilities of financial loss."
    ),
    lifespan=lifespan,
    docs_url=settings.docs_url,
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token", "Authorization", "X-Request-ID"],
)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(CSRFMiddleware)
app.add_middleware(RequestContextMiddleware)

app.include_router(api_router, prefix=settings.api_prefix)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected error occurred. Please try again.", "code": "internal_error"},
    )


@app.get("/", include_in_schema=False)
def root() -> dict:
    return {
        "app": settings.app_name,
        "docs": settings.docs_url,
        "health": f"{settings.api_prefix}/health",
    }
