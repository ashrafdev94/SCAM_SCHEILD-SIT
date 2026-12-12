from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class IncidentCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="", max_length=4000)
    severity: str = Field(default="HIGH")
    category: str | None = Field(default=None, max_length=64)
    analysis_public_id: str | None = None


class IncidentUpdate(BaseModel):
    status: str | None = None
    severity: str | None = None
    assigned_to_id: int | None = None
    note: str | None = Field(default=None, max_length=2000)


class IncidentNoteCreate(BaseModel):
    note: str = Field(min_length=1, max_length=2000)


class IncidentNoteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    author_id: int | None
    note: str
    note_type: str
    created_at: datetime


class IncidentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: str
    user_id: int
    assigned_to_id: int | None
    title: str
    description: str
    severity: str
    status: str
    category: str | None
    evidence_summary: dict[str, Any]
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None
    notes: list[IncidentNoteRead] = []
