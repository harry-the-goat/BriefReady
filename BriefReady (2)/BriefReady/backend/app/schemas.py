from typing import Literal
from pydantic import BaseModel, Field, field_validator
from datetime import datetime
from typing import Any


ExportFormat = Literal["markdown", "email", "raw"]
ExportSource = Literal["auto", "approved", "snapshot"]


class BriefExportOut(BaseModel):
    project_id: int
    snapshot_id: int
    source_used: Literal["approved_edit", "snapshot", "raw_snapshot"]
    format: ExportFormat
    content: str


RequirementCategory = Literal[
    "objective",
    "deliverable",
    "feature",
    "platform",
    "design",
    "technical",
    "integration",
    "content_assets",
    "responsibility",
    "budget",
    "timeline",
    "acceptance_criteria",
    "out_of_scope",
    "other",
]

PriorityLevel = Literal["critical", "important", "optional"]
QuoteStatus = Literal["exact", "normalized_match", "unverified"]


# --- Request (Frontend -> Backend) ---
class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=1, description="Raw client project request")

    @field_validator("text")
    @classmethod
    def text_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Client request text cannot be empty or whitespace only.")
        return value


# --- Evidence & Quote Schemas ---
class QuoteEvidence(BaseModel):
    quote: str


class VerifiedQuote(QuoteEvidence):
    status: QuoteStatus
    start_offset: int | None = None
    end_offset: int | None = None


# --- Raw BRIM Output Schema (Matches ML contract) ---
class RequirementOut(BaseModel):
    title: str
    description: str
    category: RequirementCategory
    status: Literal["explicit", "inferred"]
    priority: PriorityLevel
    evidence: list[QuoteEvidence] = Field(..., min_length=1)


class AmbiguityOut(BaseModel):
    phrase: str
    explanation: str
    decision_needed: str
    suggested_question: str
    evidence: QuoteEvidence


class MissingInfoOut(BaseModel):
    field_name: str
    explanation: str
    importance: PriorityLevel
    suggested_question: str


class ContradictionOut(BaseModel):
    explanation: str
    severity: Literal["high", "medium", "low"]
    evidence_a: QuoteEvidence
    evidence_b: QuoteEvidence


class QuestionOut(BaseModel):
    question_text: str
    priority: PriorityLevel
    related_finding_type: Literal[
        "ambiguity",
        "missing_information",
        "contradiction",
        "requirement",
    ]


class BRIMOutput(BaseModel):
    project_categories: list[str]
    requirements: list[RequirementOut]
    ambiguities: list[AmbiguityOut]
    missing_information: list[MissingInfoOut]
    contradictions: list[ContradictionOut]
    questions: list[QuestionOut]


# --- Verified API Response (Backend -> Frontend) ---
class VerifiedRequirementOut(RequirementOut):
    evidence: list[VerifiedQuote] = Field(..., min_length=1)


class VerifiedAmbiguityOut(AmbiguityOut):
    evidence: VerifiedQuote


class VerifiedContradictionOut(ContradictionOut):
    evidence_a: VerifiedQuote
    evidence_b: VerifiedQuote


class AnalyzeResponse(BaseModel):
    original_text: str
    project_categories: list[str]
    requirements: list[VerifiedRequirementOut]
    ambiguities: list[VerifiedAmbiguityOut]
    missing_information: list[MissingInfoOut]
    contradictions: list[VerifiedContradictionOut]
    questions: list[QuestionOut]
class AnalyzeAPIRequest(AnalyzeRequest):
    project_id: int | None = Field(
        default=None,
        gt=0,
        description="Optional existing project ID to attach a new analysis snapshot to.",
    )
    title: str | None = Field(
        default=None,
        max_length=200,
        description="Optional project title used when creating a new project.",
    )


class AnalyzeAPIResponse(AnalyzeResponse):
    project_id: int
    snapshot_id: int
    engine_source: Literal["brim", "mock"]
class SnapshotOut(BaseModel):
    id: int
    project_id: int
    original_text: str
    verified_payload: dict[str, Any]
    engine_source: str
    created_at: datetime


class ApprovedEditRequest(BaseModel):
    base_snapshot_id: int | None = Field(
        default=None,
        gt=0,
        description="Optional snapshot ID these human edits are based on.",
    )
    edited_brief: dict[str, Any] = Field(
        default_factory=dict,
        description="Human-edited project brief JSON.",
    )
    checklist_state: dict[str, bool] = Field(
        default_factory=dict,
        description="Key-to-boolean state of review checklist items.",
    )
    is_approved: bool = True


class ApprovedEditOut(BaseModel):
    id: int
    project_id: int
    base_snapshot_id: int | None
    edited_brief: dict[str, Any]
    checklist_state: dict[str, bool]
    is_approved: bool
    updated_at: datetime


class ProjectSummaryOut(BaseModel):
    id: int
    title: str
    created_at: datetime
    snapshot_count: int
    latest_snapshot_id: int | None
    has_approved_edit: bool


class ProjectDetailOut(BaseModel):
    id: int
    title: str
    created_at: datetime
    snapshots: list[SnapshotOut]
    approved_edit: ApprovedEditOut | None 