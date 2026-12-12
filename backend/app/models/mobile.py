import uuid
from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.time import now_naive
from app.database.base import Base

MOBILE_EVENT_TYPES = {
    "SMS_RECEIVED",
    "NOTIFICATION_RECEIVED",
    "EMAIL_RECEIVED",
    "CALL_SCREENED",
    "URL_SUBMITTED",
    "IMAGE_SUBMITTED",
    "QR_DETECTED",
    "USER_REPORTED_EVENT",
}


class Device(Base):
    __tablename__ = "devices"

    id: Mapped[int] = mapped_column(primary_key=True)
    public_id: Mapped[str] = mapped_column(
        String(36), unique=True, index=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    device_name: Mapped[str] = mapped_column(String(120), nullable=False)
    device_model: Mapped[str] = mapped_column(String(120), default="Unknown", nullable=False)
    os_version: Mapped[str] = mapped_column(String(64), default="Android", nullable=False)
    app_version: Mapped[str] = mapped_column(String(32), default="1.0.0", nullable=False)
    platform: Mapped[str] = mapped_column(String(24), default="android", nullable=False, index=True)
    device_fingerprint: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    capabilities: Mapped[dict] = mapped_column(JSON, default=dict)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime, default=now_naive, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_naive, nullable=False)

    user = relationship("User", foreign_keys=[user_id])
    permissions = relationship(
        "DevicePermission",
        back_populates="device",
        cascade="all, delete-orphan",
        order_by="DevicePermission.id",
    )


class DevicePermission(Base):
    __tablename__ = "device_permissions"

    id: Mapped[int] = mapped_column(primary_key=True)
    device_id: Mapped[int] = mapped_column(
        ForeignKey("devices.id", ondelete="CASCADE"), index=True, nullable=False
    )
    permission_key: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="not_requested", nullable=False)
    purpose: Mapped[str] = mapped_column(Text, default="", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=now_naive, onupdate=now_naive, nullable=False
    )

    device = relationship("Device", back_populates="permissions")


class MobileEvent(Base):
    __tablename__ = "mobile_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    public_id: Mapped[str] = mapped_column(
        String(36), unique=True, index=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    device_id: Mapped[int | None] = mapped_column(
        ForeignKey("devices.id", ondelete="SET NULL"), index=True, nullable=True
    )
    analysis_id: Mapped[int | None] = mapped_column(
        ForeignKey("analyses.id", ondelete="SET NULL"), index=True, nullable=True
    )
    client_event_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    event_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    source_app: Mapped[str | None] = mapped_column(String(64), nullable=True)
    sender: Mapped[str | None] = mapped_column(String(160), nullable=True)
    content_preview: Mapped[str] = mapped_column(Text, default="", nullable=False)
    classification: Mapped[str] = mapped_column(String(32), nullable=False)
    risk_level: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    risk_score: Mapped[float] = mapped_column(Float, nullable=False)
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    evidence: Mapped[list] = mapped_column(JSON, default=list)
    recommended_action: Mapped[str] = mapped_column(Text, default="", nullable=False)
    model_version: Mapped[str | None] = mapped_column(String(64), nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    event_timestamp: Mapped[datetime] = mapped_column(DateTime, default=now_naive, nullable=False)
    synced_at: Mapped[datetime] = mapped_column(DateTime, default=now_naive, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_naive, nullable=False, index=True)

    user = relationship("User", foreign_keys=[user_id])
    device = relationship("Device", foreign_keys=[device_id])
    analysis = relationship("Analysis", foreign_keys=[analysis_id])

    __table_args__ = (
        Index("ix_mobile_events_user_created", "user_id", "created_at"),
    )


class EmailIntegration(Base):
    __tablename__ = "email_integrations"

    id: Mapped[int] = mapped_column(primary_key=True)
    public_id: Mapped[str] = mapped_column(
        String(36), unique=True, index=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    provider: Mapped[str] = mapped_column(String(24), nullable=False, index=True)  # gmail | outlook
    email_address: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="connected", nullable=False)
    scopes: Mapped[list] = mapped_column(JSON, default=list)
    token_ref: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_synced_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_naive, nullable=False)

    user = relationship("User", foreign_keys=[user_id])


class PushSubscription(Base):
    __tablename__ = "push_subscriptions"

    id: Mapped[int] = mapped_column(primary_key=True)
    public_id: Mapped[str] = mapped_column(
        String(36), unique=True, index=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    device_id: Mapped[int | None] = mapped_column(
        ForeignKey("devices.id", ondelete="CASCADE"), index=True, nullable=True
    )
    platform: Mapped[str] = mapped_column(String(24), default="web_push", nullable=False)
    endpoint_or_token: Mapped[str] = mapped_column(Text, nullable=False)
    p256dh: Mapped[str | None] = mapped_column(String(255), nullable=True)
    auth_secret: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_naive, nullable=False)


class DeviceSyncLog(Base):
    __tablename__ = "device_sync_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    device_id: Mapped[int] = mapped_column(
        ForeignKey("devices.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    sync_type: Mapped[str] = mapped_column(String(32), default="delta", nullable=False)
    events_uploaded: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    events_downloaded: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="success", nullable=False)
    detail: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_naive, nullable=False)


class AppVersion(Base):
    __tablename__ = "app_versions"

    id: Mapped[int] = mapped_column(primary_key=True)
    platform: Mapped[str] = mapped_column(String(24), nullable=False, index=True)  # pwa | android
    version_code: Mapped[int] = mapped_column(Integer, nullable=False)
    version_name: Mapped[str] = mapped_column(String(32), nullable=False)
    min_android_sdk: Mapped[int | None] = mapped_column(Integer, nullable=True)
    apk_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    apk_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    apk_size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    release_notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_latest: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    released_at: Mapped[datetime] = mapped_column(DateTime, default=now_naive, nullable=False)


class DemoSession(Base):
    __tablename__ = "demo_sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    public_id: Mapped[str] = mapped_column(
        String(36), unique=True, index=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    scenario_name: Mapped[str] = mapped_column(String(120), nullable=False)
    events_generated: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="completed", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_naive, nullable=False)


class PhoneOtpChallenge(Base):
    __tablename__ = "phone_otp_challenges"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=True
    )
    phone_number: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    otp_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now_naive, nullable=False)
