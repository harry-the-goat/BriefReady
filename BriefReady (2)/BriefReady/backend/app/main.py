from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app import models  # noqa: F401 - ensures tables are registered on Base.metadata
from app.database import Base, engine, get_db
from app.ml_adapter import run_brim_analysis
from app.models import AnalysisSnapshot, Project
from app.schemas import AnalyzeAPIRequest, AnalyzeAPIResponse
from app.verifier import verify_brim_output
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import AnalysisSnapshot, ApprovedEdit, Project
from app.schemas import (
    AnalyzeAPIRequest,
    AnalyzeAPIResponse,
    ApprovedEditOut,
    ApprovedEditRequest,
    ProjectDetailOut,
    ProjectSummaryOut,
    SnapshotOut,
)
from fastapi import Query
from fastapi.responses import PlainTextResponse

from app.exporters import (
    ExportFormat,
    ExportSource,
    build_brief_markdown,
    build_client_questions_email,
    build_original_request_text,
)
from app.schemas import BriefExportOut


@app.get(
    "/api/projects/{project_id}/export",
    response_model=BriefExportOut,
)
def export_project_brief(
    project_id: int,
    format: ExportFormat = Query("markdown"),
    source: ExportSource = Query("auto"),
    snapshot_id: int | None = Query(None),
    as_text: bool = Query(False),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Project)
        .options(
            selectinload(Project.snapshots),
            selectinload(Project.approved_edit),
        )
        .where(Project.id == project_id)
    )
    project = db.scalar(stmt)
    if project is None:
        raise HTTPException(status_code=404, detail=f"Project {project_id} not found.")

    if not project.snapshots:
        raise HTTPException(
            status_code=404,
            detail=f"No analysis snapshots found for project {project_id}.",
        )

    if snapshot_id is not None:
        snapshot = next((s for s in project.snapshots if s.id == snapshot_id), None)
        if snapshot is None:
            raise HTTPException(
                status_code=404,
                detail=f"Snapshot {snapshot_id} not found for project {project_id}.",
            )
    else:
        snapshot = max(project.snapshots, key=lambda s: s.id)

    approved = project.approved_edit
    use_approved = (
        format != "raw"
        and approved is not None
        and (
            source == "approved"
            or (source == "auto" and approved.is_approved)
        )
    )
    edited_brief = approved.edited_brief if use_approved else None

    if format == "markdown":
        content = build_brief_markdown(
            project_title=project.title,
            verified_payload=snapshot.verified_payload,
            edited_brief=edited_brief,
        )
        source_used = "approved_edit" if use_approved else "snapshot"
    elif format == "email":
        content = build_client_questions_email(
            project_title=project.title,
            verified_payload=snapshot.verified_payload,
            edited_brief=edited_brief,
        )
        source_used = "approved_edit" if use_approved else "snapshot"
    else:  # "raw"
        content = build_original_request_text(snapshot.original_text)
        source_used = "raw_snapshot"

    if as_text:
        return PlainTextResponse(content=content, media_type="text/plain; charset=utf-8")

    return BriefExportOut(
        project_id=project.id,
        snapshot_id=snapshot.id,
        source_used=source_used,
        format=format,
        content=content,
    )



@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure SQLite tables exist whenever the server starts
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="BriefReady 2.0 Backend",
    version="0.1.0",
    lifespan=lifespan,
)

# Allow the local Next.js frontend to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _default_project_title(text: str) -> str:
    first_line = text.strip().splitlines()[0].strip()
    if len(first_line) <= 60:
        return first_line or "Untitled Project"
    return first_line[:57].rstrip() + "..."


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "briefready-backend"}


@app.post("/api/analyze", response_model=AnalyzeAPIResponse)
def analyze_client_request(
    payload: AnalyzeAPIRequest,
    db: Session = Depends(get_db),
):
    # 1. Verify existing project_id (if provided) before running inference
    project = None
    if payload.project_id is not None:
        project = db.get(Project, payload.project_id)
        if project is None:
            raise HTTPException(
                status_code=404,
                detail=f"Project {payload.project_id} not found.",
            )

    # 2. Run BRIM inference (or mock fallback) before opening a DB write transaction
    try:
        brim_output, engine_source = run_brim_analysis(payload.text)
    except ValidationError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"ML engine returned invalid BRIMOutput schema: {exc}",
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Analysis engine failed: {exc}",
        ) from exc

    # 3. Deterministic quote verification & character offsets
    verified = verify_brim_output(payload.text, brim_output)

    # 4. Create project if new, then append snapshot (never overwrites ApprovedEdit)
    if project is None:
        title = (payload.title or "").strip() or _default_project_title(payload.text)
        project = Project(title=title)
        db.add(project)
        db.flush()

    snapshot = AnalysisSnapshot(
        project_id=project.id,
        original_text=payload.text,
        verified_payload=verified.model_dump(),
        engine_source=engine_source,
    )
    db.add(snapshot)
    db.commit()
    db.refresh(snapshot)

    return AnalyzeAPIResponse(
        **verified.model_dump(),
        project_id=project.id,
        snapshot_id=snapshot.id,
        engine_source=engine_source,
    )
def _to_snapshot_out(snapshot: AnalysisSnapshot) -> SnapshotOut:
    return SnapshotOut(
        id=snapshot.id,
        project_id=snapshot.project_id,
        original_text=snapshot.original_text,
        verified_payload=snapshot.verified_payload,
        engine_source=snapshot.engine_source,
        created_at=snapshot.created_at,
    )


def _to_approved_edit_out(edit: ApprovedEdit) -> ApprovedEditOut:
    return ApprovedEditOut(
        id=edit.id,
        project_id=edit.project_id,
        base_snapshot_id=edit.base_snapshot_id,
        edited_brief=edit.edited_brief,
        checklist_state=edit.checklist_state,
        is_approved=edit.is_approved,
        updated_at=edit.updated_at,
    )


@app.get("/api/projects", response_model=list[ProjectSummaryOut])
def list_projects(db: Session = Depends(get_db)):
    stmt = (
        select(Project)
        .options(
            selectinload(Project.snapshots),
            selectinload(Project.approved_edit),
        )
        .order_by(Project.created_at.desc(), Project.id.desc())
    )
    projects = db.scalars(stmt).all()
    return [
        ProjectSummaryOut(
            id=proj.id,
            title=proj.title,
            created_at=proj.created_at,
            snapshot_count=len(proj.snapshots),
            latest_snapshot_id=max((s.id for s in proj.snapshots), default=None),
            has_approved_edit=proj.approved_edit is not None,
        )
        for proj in projects
    ]


@app.get("/api/projects/{project_id}", response_model=ProjectDetailOut)
def get_project_detail(project_id: int, db: Session = Depends(get_db)):
    stmt = (
        select(Project)
        .options(
            selectinload(Project.snapshots),
            selectinload(Project.approved_edit),
        )
        .where(Project.id == project_id)
    )
    project = db.scalar(stmt)
    if project is None:
        raise HTTPException(
            status_code=404,
            detail=f"Project {project_id} not found.",
        )

    ordered_snapshots = sorted(
        project.snapshots,
        key=lambda s: s.id,
        reverse=True,
    )
    return ProjectDetailOut(
        id=project.id,
        title=project.title,
        created_at=project.created_at,
        snapshots=[_to_snapshot_out(s) for s in ordered_snapshots],
        approved_edit=(
            _to_approved_edit_out(project.approved_edit)
            if project.approved_edit is not None
            else None
        ),
    )


@app.get(
    "/api/projects/{project_id}/snapshots/{snapshot_id}",
    response_model=SnapshotOut,
)
def get_snapshot(
    project_id: int,
    snapshot_id: int,
    db: Session = Depends(get_db),
):
    stmt = select(AnalysisSnapshot).where(
        AnalysisSnapshot.id == snapshot_id,
        AnalysisSnapshot.project_id == project_id,
    )
    snapshot = db.scalar(stmt)
    if snapshot is None:
        raise HTTPException(
            status_code=404,
            detail=f"Snapshot {snapshot_id} not found for project {project_id}.",
        )
    return _to_snapshot_out(snapshot)


@app.put(
    "/api/projects/{project_id}/approved-edit",
    response_model=ApprovedEditOut,
)
def save_approved_edit(
    project_id: int,
    payload: ApprovedEditRequest,
    db: Session = Depends(get_db),
):
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(
            status_code=404,
            detail=f"Project {project_id} not found.",
        )

    if payload.base_snapshot_id is not None:
        snap = db.get(AnalysisSnapshot, payload.base_snapshot_id)
        if snap is None or snap.project_id != project_id:
            raise HTTPException(
                status_code=404,
                detail=(
                    f"Snapshot {payload.base_snapshot_id} not found "
                    f"for project {project_id}."
                ),
            )

    existing_edit = db.scalar(
        select(ApprovedEdit).where(ApprovedEdit.project_id == project_id)
    )
    if existing_edit is None:
        existing_edit = ApprovedEdit(
            project_id=project_id,
            base_snapshot_id=payload.base_snapshot_id,
            edited_brief=payload.edited_brief,
            checklist_state=payload.checklist_state,
            is_approved=payload.is_approved,
        )
        db.add(existing_edit)
    else:
        existing_edit.base_snapshot_id = payload.base_snapshot_id
        existing_edit.edited_brief = payload.edited_brief
        existing_edit.checklist_state = payload.checklist_state
        existing_edit.is_approved = payload.is_approved

    db.commit()
    db.refresh(existing_edit)
    return _to_approved_edit_out(existing_edit)