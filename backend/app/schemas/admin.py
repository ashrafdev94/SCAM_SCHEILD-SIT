from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class AdminUserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    role: str
    is_verified: bool
    is_active: bool
    created_at: datetime
    analysis_count: int = 0


class AdminUserUpdate(BaseModel):
    is_active: bool | None = None
    role: Literal["USER", "ADMIN"] | None = None
    is_verified: bool | None = None


class RuleOverride(BaseModel):
    enabled: bool | None = None
    weight: float | None = Field(default=None, ge=0, le=100)


class RuleRead(BaseModel):
    rule_id: str
    category: str
    severity: str
    weight: float
    explanation: str
    action: str
    enabled: bool
    overridden: bool
