from __future__ import annotations

import hmac
import logging

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.config import settings
from app.core.logging import new_request_id, request_id_ctx
from app.core.rate_limit import limiter

logger = logging.getLogger(__name__)

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
CSRF_EXEMPT = {
    "/api/v1/auth/login",
    "/api/v1/auth/register",
    "/api/v1/auth/forgot-password",
    "/api/v1/auth/reset-password",
    "/api/v1/auth/phone/request-otp",
    "/api/v1/auth/phone/verify-otp",
    "/api/v1/auth/firebase-phone",
    "/api/v1/auth/csrf",
}


class RequestContextMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        request_id = request.headers.get("X-Request-ID") or new_request_id()
        token = request_id_ctx.set(request_id)
        try:
            response = await call_next(request)
        finally:
            request_id_ctx.reset(token)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if request.url.path.startswith("/api/"):
            response.headers.setdefault("Cache-Control", "no-store")
        return response


class CSRFMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        path = request.url.path
        if (
            request.method in UNSAFE_METHODS
            and path.startswith("/api/v1/")
            and path not in CSRF_EXEMPT
        ):
            session_cookie = request.cookies.get(settings.session_cookie_name)
            if session_cookie:
                cookie_token = request.cookies.get(settings.csrf_cookie_name)
                header_token = request.headers.get("X-CSRF-Token")
                if not cookie_token or not header_token or not hmac.compare_digest(cookie_token, header_token):
                    return JSONResponse(
                        status_code=403,
                        content={"detail": "CSRF token missing or invalid.", "code": "csrf_failed"},
                    )
        return await call_next(request)


class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        if request.method == "POST" and request.url.path.startswith("/api/v1/"):
            client_ip = request.client.host if request.client else "unknown"
            path = request.url.path
            limit = None
            scope = None
            if path.startswith("/api/v1/auth/"):
                limit, scope = settings.rate_limit_auth_per_minute, "auth"
            elif path == "/api/v1/analyze/audio":
                limit, scope = settings.rate_limit_upload_per_minute, "upload"
            elif path.startswith("/api/v1/analyze/"):
                limit, scope = settings.rate_limit_analyze_per_minute, "analyze"
            if limit and not limiter.allow(f"{scope}:{client_ip}", limit):
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Too many requests. Wait a minute and try again.", "code": "rate_limited"},
                    headers={"Retry-After": "60"},
                )
        return await call_next(request)
