from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class PermissionUpdateItem(BaseModel):
    permission_key: str = Field(min_length=2, max_length=64)
    status: str = Field(default="not_requested")  # granted | denied | not_requested | restricted
    purpose: str = Field(default="", max_length=500)


class DeviceRegisterRequest(BaseModel):
    device_name: str = Field(min_length=2, max_length=120)
    device_model: str = Field(default="Unknown", max_length=120)
    os_version: str = Field(default="Android", max_length=64)
    app_version: str = Field(default="1.0.0", max_length=32)
    platform: str = Field(default="android")  # android | pwa
    device_fingerprint: str = Field(min_length=4, max_length=128)
    capabilities: dict[str, Any] = Field(default_factory=dict)
    permissions: list[PermissionUpdateItem] = Field(default_factory=list)


class DevicePermissionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    permission_key: str
    status: str
    purpose: str
    updated_at: datetime


class DeviceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: str
    device_name: str
    device_model: str
    os_version: str
    app_version: str
    platform: str
    capabilities: dict[str, Any]
    is_active: bool
    last_seen_at: datetime
    created_at: datetime
    permissions: list[DevicePermissionRead] = []


class MobileEventCreate(BaseModel):
    client_event_id: str | None = Field(default=None, max_length=64)
    device_public_id: str | None = Field(default=None, max_length=36)
    event_type: str = Field(min_length=3, max_length=32)
    source_app: str | None = Field(default=None, max_length=64)
    sender: str | None = Field(default=None, max_length=160)
    content: str = Field(min_length=1, max_length=15000)
    event_timestamp: datetime | None = None
    is_demo: bool = False


class MobileEventBatchRequest(BaseModel):
    events: list[MobileEventCreate] = Field(min_length=1, max_length=50)


class MobileEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: str
    client_event_id: str | None
    event_type: str
    source_app: str | None
    sender: str | None
    content_preview: str
    classification: str
    risk_level: str
    risk_score: float
    confidence: float | None
    evidence: list[dict[str, Any]]
    recommended_action: str
    model_version: str | None
    is_demo: bool
    event_timestamp: datetime
    synced_at: datetime


class EmailIntegrationConnectRequest(BaseModel):
    email_address: str = Field(min_length=3, max_length=255)
    oauth_code: str | None = Field(default=None, max_length=500)
    scopes: list[str] = Field(default_factory=lambda: ["readonly"])


class EmailIntegrationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: str
    provider: str
    email_address: str
    status: str
    scopes: list[str]
    last_synced_at: datetime | None
    created_at: datetime


class PushRegisterRequest(BaseModel):
    device_public_id: str | None = None
    platform: str = Field(default="web_push")  # web_push | fcm
    endpoint_or_token: str = Field(min_length=8, max_length=2000)
    p256dh: str | None = Field(default=None, max_length=255)
    auth_secret: str | None = Field(default=None, max_length=255)


class AppVersionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    platform: str
    version_code: int
    version_name: str
    min_android_sdk: int | None
    apk_url: str | None
    apk_sha256: str | None
    apk_size_bytes: int | None
    release_notes: str
    released_at: datetime


class DemoReplayRequest(BaseModel):
    scenario: str = Field(default="full_suite")
