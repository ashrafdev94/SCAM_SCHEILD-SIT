from fastapi import Response

from app.core.config import settings
from app.core.security import generate_token


def _max_age() -> int:
    return settings.session_expire_days * 24 * 3600


def set_auth_cookies(response: Response, session_token: str) -> str:
    csrf_token = generate_token(24)
    response.set_cookie(
        key=settings.session_cookie_name,
        value=session_token,
        max_age=_max_age(),
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
        domain=settings.cookie_domain,
    )
    # Readable by the frontend to echo in the X-CSRF-Token header (double submit).
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=csrf_token,
        max_age=_max_age(),
        httponly=False,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
        domain=settings.cookie_domain,
    )
    return csrf_token


def clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(settings.session_cookie_name, path="/")
    response.delete_cookie(settings.csrf_cookie_name, path="/")
