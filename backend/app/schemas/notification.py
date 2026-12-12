from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


class NotificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: str
    title: str
    message: str
    severity: str
    category: str
    link: str | None
    is_read: bool
    meta: dict[str, Any]
    created_at: datetime


class NotificationListResponse(BaseModel):
    items: list[NotificationRead]
    unread_count: int
    total: int
