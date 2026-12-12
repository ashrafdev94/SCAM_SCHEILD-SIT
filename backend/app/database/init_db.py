from sqlalchemy import inspect, text

from app.database.base import Base
from app.database.session import SessionLocal, engine
from app.models import (  # noqa: F401  (ensures all tables are registered)
    Analysis,
    AppVersion,
    AuditLog,
    AuthSession,
    DemoSession,
    DetectionRule,
    Device,
    DevicePermission,
    DeviceSyncLog,
    EmailIntegration,
    Incident,
    IncidentNote,
    MobileEvent,
    ModelVersion,
    Notification,
    PasswordResetToken,
    PhoneOtpChallenge,
    PushSubscription,
    ScamCategory,
    ThreatIndicator,
    User,
)

DEFAULT_CATEGORIES = [
    ("otp-theft", "OTP Theft", "Attempts to obtain one-time passwords or card PINs."),
    ("banking-impersonation", "Banking Impersonation", "Messages that pretend to be from a bank."),
    ("upi-fraud", "UPI Payment Fraud", "Fake collect requests, refunds or payment links."),
    ("kyc-fraud", "KYC Fraud", "Fake KYC expiry, update or verification requests."),
    ("payment-urgency", "Payment Urgency", "Pressure to pay or transfer money quickly."),
    ("account-suspension", "Account Suspension Threat", "Threats that an account will be blocked."),
    ("fake-rewards", "Fake Rewards", "Lottery, cashback and prize scams."),
    ("remote-access", "Remote Access Fraud", "Requests to install screen-sharing apps."),
    ("government-impersonation", "Government Impersonation", "Fake government or police notices."),
    ("investment-fraud", "Investment Fraud", "Guaranteed high-return investment offers."),
    ("job-fraud", "Job Fraud", "Fake jobs, registration fees or work-from-home offers."),
    ("courier-fraud", "Courier Fraud", "Fake parcel, customs or delivery problems."),
]


def _ensure_user_phone_columns() -> None:
    insp = inspect(engine)
    if "users" not in insp.get_table_names():
        return
    cols = {c["name"] for c in insp.get_columns("users")}
    with engine.begin() as conn:
        if "phone_number" not in cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN phone_number VARCHAR(32)"))
        if "phone_verified" not in cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN phone_verified BOOLEAN NOT NULL DEFAULT 0"))
        if "phone_otp_challenges" in insp.get_table_names():
            otp_cols = {c["name"] for c in insp.get_columns("phone_otp_challenges")}
            if "attempts" not in otp_cols:
                conn.execute(text("ALTER TABLE phone_otp_challenges ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0"))


def init_db() -> None:
    _ensure_user_phone_columns()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        for slug, name, description in DEFAULT_CATEGORIES:
            if not db.query(ScamCategory).filter_by(slug=slug).first():
                db.add(ScamCategory(slug=slug, name=name, description=description))
        if not db.query(AppVersion).filter_by(platform="pwa", is_latest=True).first():
            db.add(
                AppVersion(
                    platform="pwa",
                    version_code=2,
                    version_name="1.1.0",
                    release_notes="Installable PWA with offline fallback, safe cache invalidation, and mobile threat sync.",
                    is_latest=True,
                )
            )
        if not db.query(AppVersion).filter_by(platform="android", is_latest=True).first():
            db.add(
                AppVersion(
                    platform="android",
                    version_code=1,
                    version_name="1.0.0",
                    min_android_sdk=26,
                    apk_url=None,
                    apk_sha256=None,
                    apk_size_bytes=None,
                    release_notes="Initial native Android Kotlin + Jetpack Compose release (requires Android SDK build).",
                    is_latest=True,
                )
            )
        db.commit()
    finally:
        db.close()
