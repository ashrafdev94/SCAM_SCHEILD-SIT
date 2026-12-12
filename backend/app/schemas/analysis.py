from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class TextAnalyzeRequest(BaseModel):
    text: str = Field(min_length=3, max_length=5000)
    is_demo: bool = False


class UrlAnalyzeRequest(BaseModel):
    url: str = Field(min_length=4, max_length=2048)
    is_demo: bool = False


class EmailAnalyzeRequest(BaseModel):
    sender: str | None = Field(default=None, max_length=255)
    display_name: str | None = Field(default=None, max_length=160)
    reply_to: str | None = Field(default=None, max_length=255)
    subject: str = Field(default="", max_length=300)
    body: str = Field(default="", max_length=15000)
    raw_headers: str | None = Field(default=None, max_length=10000)
    is_demo: bool = False


class BatchTextAnalyzeRequest(BaseModel):
    messages: list[str] = Field(min_length=1, max_length=20)


class BulkUrlAnalyzeRequest(BaseModel):
    urls: list[str] = Field(min_length=1, max_length=20)


class UniversalAnalyzeRequest(BaseModel):
    content: str = Field(min_length=3, max_length=15000)
    input_type: str = Field(default="auto")  # auto | text | url | email
    is_demo: bool = False


class IndicatorRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    rule_id: str
    indicator_type: str
    evidence: str
    severity: str
    explanation: str
    start_index: int | None = None
    end_index: int | None = None


class AnalysisRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: str
    analysis_type: str
    content: str | None
    transcript: str | None
    classification: str
    risk_level: str
    risk_score: float
    model_confidence: float | None
    category: str | None
    explanation: str
    recommendations: list[str]
    model_version: str | None
    meta: dict[str, Any]
    created_at: datetime
    indicators: list[IndicatorRead] = []


class AnalysisSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    public_id: str
    analysis_type: str
    classification: str
    risk_level: str
    risk_score: float
    category: str | None
    created_at: datetime
    preview: str | None = None


class PaginatedAnalyses(BaseModel):
    items: list[AnalysisSummary]
    total: int
    page: int
    page_size: int
    pages: int


class BulkDeleteRequest(BaseModel):
    ids: list[str] = Field(min_length=1, max_length=100)


class MessageResponse(BaseModel):
    message: str
