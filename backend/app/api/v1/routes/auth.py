from datetime import timedelta
import re
import secrets

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.api.cookies import clear_auth_cookies, set_auth_cookies
from app.api.deps import bearer_scheme, client_ip, get_current_user, session_token_from_request
from app.core.config import settings
from app.core.security import generate_token, hash_password, hash_token, tokens_equal
from app.core.time import now_naive
from app.database.session import get_db
from app.models.mobile import PhoneOtpChallenge
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    ChangePasswordRequest,
    DeleteAccountRequest,
    ForgotPasswordRequest,
    FirebasePhoneAuthRequest,
    LoginRequest,
    PhoneOtpRequest,
    PhoneOtpVerifyRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UserRead,
)
from app.schemas.analysis import MessageResponse
from app.services import auth_service
from app.services.audit_service import record_audit
from app.services.otp_service import OtpDeliveryError, get_otp_provider

router = APIRouter(prefix="/auth", tags=["auth"])


def _auth_response(user: User, token: str, response: Response) -> AuthResponse:
    csrf = set_auth_cookies(response, token)
    return AuthResponse(user=UserRead.model_validate(user), csrf_token=csrf, access_token=token)


@router.get("/csrf")
def issue_csrf(request: Request, response: Response) -> dict:
    existing = request.cookies.get(settings.csrf_cookie_name)
    token = existing or generate_token(24)
    if not existing:
        response.set_cookie(
            key=settings.csrf_cookie_name,
            value=token,
            max_age=settings.session_expire_days * 24 * 3600,
            httponly=False,
            secure=settings.cookie_secure,
            samesite="lax",
            path="/",
        )
    return {"csrf_token": token}


@router.post("/register", response_model=AuthResponse, status_code=201)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    try:
        user = auth_service.create_user(db, payload.full_name, payload.email, payload.password)
    except auth_service.AuthError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    token = auth_service.create_session(
        db, user, request.headers.get("user-agent"), client_ip(request)
    )
    record_audit(db, "auth.register", user, {"email": user.email}, client_ip(request))
    return _auth_response(user, token, response)


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    try:
        user = auth_service.authenticate(db, payload.email, payload.password)
    except auth_service.AuthError as exc:
        record_audit(
            db, "auth.login_failed", None, {"email": auth_service.normalize_email(payload.email)},
            client_ip(request),
        )
        raise HTTPException(exc.status_code, exc.message) from exc
    token = auth_service.create_session(
        db, user, request.headers.get("user-agent"), client_ip(request)
    )
    record_audit(db, "auth.login", user, None, client_ip(request))
    return _auth_response(user, token, response)


@router.post("/logout", response_model=MessageResponse)
def logout(
    request: Request,
    response: Response,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    token = session_token_from_request(request, credentials)
    if token:
        auth_service.revoke_session(db, token)
    clear_auth_cookies(response)
    record_audit(db, "auth.logout", user, None, client_ip(request))
    return MessageResponse(message="Signed out")


@router.get("/me", response_model=UserRead)
def me(user: User = Depends(get_current_user)) -> UserRead:
    return UserRead.model_validate(user)


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    token, user = auth_service.issue_reset_token(db, payload.email)
    if user:
        record_audit(db, "auth.password_reset_requested", user, None, client_ip(request))
    result: dict = {
        "message": "If an account exists for this email, a password reset link has been generated."
    }
    if settings.debug and token:
        # Development only: no mail provider is configured. Never enable in production.
        result["dev_reset_token"] = token
        result["reset_path"] = f"/reset-password?token={token}"
    return result


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> MessageResponse:
    try:
        user = auth_service.reset_password(db, payload.token, payload.new_password)
    except auth_service.AuthError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    clear_auth_cookies(response)
    record_audit(db, "auth.password_reset", user, None, client_ip(request))
    return MessageResponse(message="Password updated. Sign in with your new password.")


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    try:
        auth_service.change_password(db, user, payload.current_password, payload.new_password)
    except auth_service.AuthError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    session_token = request.state.session_token
    auth_service.revoke_other_sessions(db, user, session_token)
    clear_auth_cookies(response)
    record_audit(db, "auth.password_changed", user, None, client_ip(request))
    return MessageResponse(message="Password changed. Sign in again.")


@router.delete("/account", response_model=MessageResponse)
def delete_account(
    payload: DeleteAccountRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    try:
        auth_service.delete_account(db, user, payload.password)
    except auth_service.AuthError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    clear_auth_cookies(response)
    return MessageResponse(message="Account and all analyses deleted.")


def _normalize_phone(phone: str) -> str:
    cleaned = re.sub(r"[^\d+]", "", phone.strip())
    if not cleaned.startswith("+") and len(cleaned) == 10:
        cleaned = f"+91{cleaned}"
    if not re.fullmatch(r"\+?\d{8,15}", cleaned):
        raise HTTPException(422, "Enter a valid phone number (with country code, e.g. +919876543210).")
    return cleaned


@router.post("/phone/request-otp")
def request_phone_otp(
    payload: PhoneOtpRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    phone = _normalize_phone(payload.phone_number)
    recent = (
        db.query(PhoneOtpChallenge)
        .filter(
            PhoneOtpChallenge.phone_number == phone,
            PhoneOtpChallenge.created_at >= now_naive() - timedelta(seconds=30),
        )
        .first()
    )
    if recent is not None and not settings.debug:
        raise HTTPException(429, "Please wait 30 seconds before requesting another OTP.")

    otp = f"{secrets.randbelow(900000) + 100000}"
    try:
        delivery = get_otp_provider().send_otp(phone, otp)
    except OtpDeliveryError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc

    challenge = PhoneOtpChallenge(
        phone_number=phone,
        otp_hash=hash_token(otp),
        attempts=0,
        expires_at=now_naive() + timedelta(minutes=10),
    )
    db.add(challenge)
    db.commit()
    record_audit(db, "auth.phone_otp_requested", None, {"phone_suffix": phone[-4:], "provider": delivery.provider}, client_ip(request))
    res: dict = {
        "message": "OTP generated for phone verification.",
        "phone_number": phone,
        "provider": delivery.provider,
        "expires_in_seconds": 600,
    }
    if delivery.dev_otp:
        res["dev_otp"] = delivery.dev_otp
    return res


@router.post("/phone/verify-otp", response_model=AuthResponse)
def verify_phone_otp(
    payload: PhoneOtpVerifyRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    phone = _normalize_phone(payload.phone_number)
    challenge = (
        db.query(PhoneOtpChallenge)
        .filter(
            PhoneOtpChallenge.phone_number == phone,
            PhoneOtpChallenge.used_at.is_(None),
            PhoneOtpChallenge.expires_at >= now_naive(),
        )
        .order_by(PhoneOtpChallenge.id.desc())
        .first()
    )
    if challenge is None:
        raise HTTPException(400, "Invalid or expired OTP code.")
    if challenge.attempts >= 5:
        raise HTTPException(429, "Too many failed OTP attempts. Request a new OTP.")
    if not tokens_equal(challenge.otp_hash, hash_token(payload.otp_code.strip())):
        challenge.attempts += 1
        db.commit()
        raise HTTPException(400, "Invalid or expired OTP code.")

    challenge.used_at = now_naive()
    user = db.query(User).filter(User.phone_number == phone).first()
    if user is None:
        digits = re.sub(r"\D", "", phone)
        synthetic_email = f"phone_{digits}@mobile.scamshield.ai"
        user = db.query(User).filter(User.email == synthetic_email).first()
        if user is None:
            user = User(
                full_name=(payload.full_name or f"Mobile User {digits[-4:]}").strip(),
                email=synthetic_email,
                password_hash=hash_password(generate_token(24)),
                phone_number=phone,
                phone_verified=True,
                is_verified=True,
            )
            db.add(user)
            db.flush()
    else:
        user.phone_verified = True

    db.commit()
    db.refresh(user)
    token = auth_service.create_session(db, user, request.headers.get("user-agent"), client_ip(request))
    record_audit(db, "auth.phone_otp_verified", user, {"phone_suffix": phone[-4:]}, client_ip(request))
    return _auth_response(user, token, response)


@router.post("/phone/link", response_model=UserRead)
def link_phone_to_account(
    payload: PhoneOtpVerifyRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> UserRead:
    """Link or update a verified phone number on the current authenticated account."""
    phone = _normalize_phone(payload.phone_number)
    existing_owner = db.query(User).filter(User.phone_number == phone, User.id != user.id).first()
    if existing_owner is not None:
        raise HTTPException(409, "This phone number is already linked to another account.")

    challenge = (
        db.query(PhoneOtpChallenge)
        .filter(
            PhoneOtpChallenge.phone_number == phone,
            PhoneOtpChallenge.used_at.is_(None),
            PhoneOtpChallenge.expires_at >= now_naive(),
        )
        .order_by(PhoneOtpChallenge.id.desc())
        .first()
    )
    if challenge is None or challenge.attempts >= 5:
        raise HTTPException(400, "Invalid or expired OTP code.")
    if not tokens_equal(challenge.otp_hash, hash_token(payload.otp_code.strip())):
        challenge.attempts += 1
        db.commit()
        raise HTTPException(400, "Invalid or expired OTP code.")

    challenge.used_at = now_naive()
    user.phone_number = phone
    user.phone_verified = True
    db.commit()
    db.refresh(user)
    record_audit(db, "auth.phone_linked", user, {"phone_suffix": phone[-4:]}, client_ip(request))
    return UserRead.model_validate(user)


@router.post("/firebase-phone", response_model=AuthResponse)
def verify_firebase_phone_token(
    payload: FirebasePhoneAuthRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Verify a Firebase Phone Auth ID token server-side and issue a ScamShield session."""
    import os

    cred_path = os.getenv("FIREBASE_CREDENTIALS_PATH")
    if not cred_path:
        raise HTTPException(
            503,
            "Firebase Admin SDK is not configured on this server. Set FIREBASE_CREDENTIALS_PATH or use /api/v1/auth/phone/request-otp.",
        )
    try:
        import firebase_admin
        from firebase_admin import auth as fb_auth, credentials

        if not firebase_admin._apps:
            firebase_admin.initialize_app(credentials.Certificate(cred_path))
        decoded = fb_auth.verify_id_token(payload.id_token)
    except ImportError as exc:
        raise HTTPException(503, "firebase-admin package is not installed on this server.") from exc
    except Exception as exc:
        raise HTTPException(401, f"Invalid Firebase ID token: {exc}") from exc

    raw_phone = decoded.get("phone_number")
    if not raw_phone:
        raise HTTPException(400, "Firebase token does not contain a verified phone_number.")

    phone = _normalize_phone(raw_phone)
    user = db.query(User).filter(User.phone_number == phone).first()
    if user is None:
        digits = re.sub(r"\D", "", phone)
        synthetic_email = f"phone_{digits}@mobile.scamshield.ai"
        user = User(
            full_name=(payload.full_name or f"Mobile User {digits[-4:]}").strip(),
            email=synthetic_email,
            password_hash=hash_password(generate_token(24)),
            phone_number=phone,
            phone_verified=True,
            is_verified=True,
        )
        db.add(user)
        db.flush()
    else:
        user.phone_verified = True

    db.commit()
    db.refresh(user)
    token = auth_service.create_session(db, user, request.headers.get("user-agent"), client_ip(request))
    record_audit(db, "auth.firebase_phone_verified", user, {"phone_suffix": phone[-4:]}, client_ip(request))
    return _auth_response(user, token, response)
