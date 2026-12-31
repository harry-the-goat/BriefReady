from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(200), default="Untitled Project")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
    )

    snapshots: Mapped[list["AnalysisSnapshot"]] = relationship(
        back_populates="project",
        cascade="all, delete-orphan",
    )
    approved_edit: Mapped["ApprovedEdit | None"] = relationship(
        back_populates="project",
        uselist=False,
        cascade="all, delete-orphan",
    )


class AnalysisSnapshot(Base):
    """Append-only record of each analysis run (never mutated by human edits)."""

    __tablename__ = "analysis_snapshots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
    )
    original_text: Mapped[str] = mapped_column(Text, nullable=False)
    verified_payload: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    engine_source: Mapped[str] = mapped_column(String(50), default="brim")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
    )

    project: Mapped["Project"] = relationship(back_populates="snapshots")


class ApprovedEdit(Base):
    """Human-edited brief & checklist state stored separately from snapshots."""

    __tablename__ = "approved_edits"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"),
        unique=True,
        index=True,
    )
    base_snapshot_id: Mapped[int | None] = mapped_column(
        ForeignKey("analysis_snapshots.id", ondelete="SET NULL"),
        nullable=True,
    )
    edited_brief: Mapped[dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
        default=dict,
    )
    checklist_state: Mapped[dict[str, bool]] = mapped_column(
        JSON,
        nullable=False,
        default=dict,
    )
    is_approved: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
    )

    project: Mapped["Project"] = relationship(back_populates="approved_edit")