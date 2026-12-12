import hashlib
import hmac
import re
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError, InvalidHashError

_hasher = PasswordHasher(time_cost=2, memory_cost=65536, parallelism=2)


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def needs_rehash(password_hash: str) -> bool:
    try:
        return _hasher.check_needs_rehash(password_hash)
    except InvalidHashError:
        return False


def generate_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def tokens_equal(a: str, b: str) -> bool:
    return hmac.compare_digest(a, b)


_OTP_PIN_RE = re.compile(
    r"(?i)\b(otp|one[- ]time[- ]password|pin|cvv|passcode|password)\b(\s*(?:is|:|=|-)?\s*)([A-Za-z0-9@#\$%&*!?]{3,16}|\d{4,8})"
)


def redact_sensitive_text(text: str | None) -> str:
    """Mask OTPs, PINs, CVVs, and inline passwords before logging or exporting reports."""
    if not text:
        return ""
    return _OTP_PIN_RE.sub(lambda m: f"{m.group(1)}{m.group(2)}[REDACTED]", text)
