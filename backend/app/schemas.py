from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class DocumentRead(BaseModel):
    id: int
    filename: str
    file_type: str
    uploaded_at: datetime
    document_type: str | None = None
    description: str | None = None
    status: str
    chunk_count: int = 0

    model_config = {"from_attributes": True}


class ChunkRead(BaseModel):
    id: int
    document_id: int
    document_filename: str | None = None
    chunk_index: int
    page_number: int | None = None
    section_title: str | None = None
    content: str
    similarity: float | None = None

    model_config = {"from_attributes": True}


class HealthRead(BaseModel):
    status: str
    database: str
    pgvector: bool
    ollama: str
    ollama_model: str
    embedding_model: str
    local_only: bool = True


class QARequest(BaseModel):
    question: str
    document_ids: list[int] | None = None
    top_k: int = Field(default=5, ge=1, le=20)


class QAResponse(BaseModel):
    answer: str
    sources: list[ChunkRead]
    confidence_note: str


class ComplianceRequest(BaseModel):
    target_document_id: int
    reference_document_ids: list[int]


class ComplianceFinding(BaseModel):
    issue: str
    risk_level: Literal["low", "medium", "high"]
    source_rule: str
    recommendation: str


class ComplianceResponse(BaseModel):
    report_id: int
    summary: str
    findings: list[ComplianceFinding]
    markdown_url: str


WritingTask = Literal[
    "summary",
    "responsibilities",
    "deadlines",
    "obligations",
    "formal_rewrite",
    "email",
    "meeting_note",
    "translate_en",
    "translate_sr",
    "translate_ru",
    "executive_summary",
]


class WritingRequest(BaseModel):
    document_id: int
    task_type: WritingTask
    custom_instruction: str | None = None


class WritingResponse(BaseModel):
    output_id: int
    task_type: str
    output_text: str
    markdown_url: str
