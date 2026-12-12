from __future__ import annotations

import re
from datetime import timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import (
    generate_token,
    hash_password,
    hash_token,
    needs_rehash,
    verify_password,
)
from app.core.time import now_naive
from app.models.auth_session import AuthSession, PasswordResetToken
from app.models.user import User

COMMON_PASSWORDS = {
    "password", "password1", "password123", "12345678", "123456789", "qwerty123",
    "iloveyou", "admin123", "welcome123", "letmein", "abc12345", "scamshield",
}


class AuthError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def password_problems(password: str) -> list[str]:
    problems = []
    if len(password) < 10:
        problems.append("Use at least 10 characters.")
    if len(password) > 128:
        problems.append("Use 128 characters or fewer.")
    classes = sum(
        bool(re.search(pattern, password))
        for pattern in (r"[a-z]", r"[A-Z]", r"\d", r"[^A-Za-z0-9]")
    )
    if classes < 3:
        problems.append("Include at least three of: lowercase, uppercase, number, symbol.")
    if password.lower() in COMMON_PASSWORDS:
        problems.append("This password is too common.")
    if re.search(r"(.)\1{4,}", password):
        problems.append("Avoid long repeated character sequences.")
    return problems


def normalize_email(email: str) -> str:
    return email.strip().lower()


def create_user(db: Session, full_name: str, email: str, password: str) -> User:
    email = normalize_email(email)
    problems = password_problems(password)
    if problems:
        raise AuthError(" ".join(problems), 422)
    existing = db.query(User).filter(func.lower(User.email) == email).first()
    if existing:
        raise AuthError("An account with this email already exists.", 409)
    user = User(
        full_name=full_name.strip()[:120],
        email=email,
        password_hash=hash_password(password),
        is_verified=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate(db: Session, email: str, password: str) -> User:
    user = db.query(User).filter(func.lower(User.email) == normalize_email(email)).first()
    if user is None or not verify_password(password, user.password_hash):
        raise AuthError("Email or password is incorrect.", 401)
    if not user.is_active:
        raise AuthError("This account is disabled. Contact support.", 403)
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
        db.commit()
    return user


def create_session(db: Session, user: User, user_agent: str | None, ip: str | None) -> str:
    token = generate_token(48)
    session = AuthSession(
        user_id=user.id,
        token_hash=hash_token(token),
        user_agent=(user_agent or "")[:255] or None,
        ip_address=ip,
        expires_at=now_naive() + timedelta(days=settings.session_expire_days),
    )
    db.add(session)
    db.commit()
    return token


def get_session_by_token(db: Session, token: str) -> AuthSession | None:
    if not token:
        return None
    session = db.query(AuthSession).filter(AuthSession.token_hash == hash_token(token)).first()
    if session is None:
        return None
    if session.expires_at <= now_naive():
        db.delete(session)
        db.commit()
        return None
    session.last_seen_at = now_naive()
    db.commit()
    return session


def get_user_by_session_token(db: Session, token: str) -> User | None:
    session = get_session_by_token(db, token)
    if session is None:
        return None
    return db.get(User, session.user_id)


def revoke_session(db: Session, token: str) -> None:
    session = db.query(AuthSession).filter(AuthSession.token_hash == hash_token(token)).first()
    if session:
        db.delete(session)
        db.commit()


def revoke_other_sessions(db: Session, user: User, keep_token: str) -> None:
    db.query(AuthSession).filter(
        AuthSession.user_id == user.id, AuthSession.token_hash != hash_token(keep_token)
    ).delete(synchronize_session=False)
    db.commit()


def issue_reset_token(db: Session, email: str, purpose: str = "reset") -> tuple[str | None, User | None]:
    user = db.query(User).filter(func.lower(User.email) == normalize_email(email)).first()
    if user is None or not user.is_active:
        # Do not reveal whether the account exists.
        return None, None
    token = generate_token(32)
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=hash_token(token),
            expires_at=now_naive() + timedelta(minutes=30),
        )
    )
    db.commit()
    return token, user


def reset_password(db: Session, token: str, new_password: str) -> User:
    problems = password_problems(new_password)
    if problems:
        raise AuthError(" ".join(problems), 422)
    record = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == hash_token(token))
        .first()
    )
    if record is None or record.used_at is not None or record.expires_at <= now_naive():
        raise AuthError("This reset link is invalid or has expired.", 400)
    user = db.get(User, record.user_id)
    if user is None:
        raise AuthError("This reset link is invalid.", 400)
    user.password_hash = hash_password(new_password)
    record.used_at = now_naive()
    db.query(AuthSession).filter(AuthSession.user_id == user.id).delete(synchronize_session=False)
    db.commit()
    return user


def change_password(db: Session, user: User, current_password: str, new_password: str) -> None:
    if not verify_password(current_password, user.password_hash):
        raise AuthError("Current password is incorrect.", 400)
    problems = password_problems(new_password)
    if problems:
        raise AuthError(" ".join(problems), 422)
    if verify_password(new_password, user.password_hash):
        raise AuthError("The new password must be different.", 422)
    user.password_hash = hash_password(new_password)
    db.commit()


def delete_account(db: Session, user: User, password: str) -> None:
    if not verify_password(password, user.password_hash):
        raise AuthError("Password is incorrect.", 400)
    db.delete(user)
    db.commit()
