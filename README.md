# BriefReady

BriefReady is a full-stack AI briefing workspace for generating, reviewing, and approving structured briefs. It pairs a **Next.js** frontend with a **FastAPI + SQLAlchemy + SQLite** backend and local GGUF inference powered by **`brim-qwen3-v2-q8_0.gguf`** (Qwen3-family, `Q8_0` quantization).


## Architecture Overview

- **Frontend:** Next.js (App Router, bootstrapped with `create-next-app`), `next/font` with **Geist**
- **Backend:** FastAPI, Uvicorn, Pydantic, SQLAlchemy, SQLite (`briefready.db`, gitignored), `pytest`
- **Observability (installed in backend):** OpenTelemetry SDK/exporters and `sentry-sdk`
- **Model Artifact:** `brim-qwen3-v2-q8_0.gguf` (local GGUF checkpoint; keep weights out of standard Git history)

## Database Schema (SQLite)

Relational tables persisted in `briefready.db` (with cascading deletes on `project_id`):

| Table | Key Columns | Purpose |
| :--- | :--- | :--- |
| `projects` | `id`, `title`, `created_at` | Top-level brief projects |
| `analysis_snapshots` | `id`, `project_id` (FK), `original_text`, `verified_payload` (JSON), `engine_source`, `created_at` | Immutable analysis runs and engine outputs |
| `approved_edits` | `id`, `project_id` (UNIQUE FK), `base_snapshot_id` (FK, `ON DELETE SET NULL`), `edited_brief` (JSON), `checklist_state` (JSON), `is_approved`, `updated_at` | Human-reviewed brief edits, checklist state, and approval status |

## Getting Started

### 1. Clone the Repository

```bash
git clone [https://github.com/harry-the-goat/BriefReady.git](https://github.com/harry-the-goat/BriefReady.git)
cd BriefReady

**frontend setup**
# [TODO: cd frontend (if your Next.js app lives in a subdirectory)]
npm install
npm run dev
# or: yarn dev / pnpm dev / bun dev

**backend setup**
# [TODO: cd backend (if your FastAPI files live in a subdirectory)]
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# [TODO: Replace `app.main:app` with your actual FastAPI entrypoint]
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

**run backend tests**
pytest

