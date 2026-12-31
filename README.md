# BriefReady

BriefReady is a full-stack AI briefing workspace for generating, reviewing, and approving structured briefs. It pairs a **Next.js** frontend with a **FastAPI + SQLAlchemy + SQLite** backend and local GGUF inference powered by **BRIM (`brim-qwen3-v2-q8_0.gguf`)**.

> **Note:** Replace `[TODO]` placeholders once your exact monorepo folder names and API base URL are finalized.

## Architecture Overview

- **Frontend:** Next.js (App Router, bootstrapped with `create-next-app`), `next/font` with **Geist**
- **Backend:** FastAPI, Uvicorn, Pydantic, SQLAlchemy, SQLite (`briefready.db`, gitignored), `pytest`
- **Observability (installed in backend):** OpenTelemetry SDK/exporters and `sentry-sdk`
- **ML Model:** **BRIM** (`brim-qwen3-v2-q8_0.gguf`) — Qwen3-family checkpoint quantized to `Q8_0` GGUF for local inference

## ML Model: BRIM (`brim-qwen3-v2-q8_0.gguf`)

The model weights are hosted externally on Google Drive so large binary files stay out of Git history:

- **Download:** [brim-qwen3-v2-q8_0.gguf (Google Drive)](https://drive.google.com/file/d/1339RBpNWLf7jgsEwaowyztY2Nfj7dpPD/view?usp=drive_link)

| Property | Value |
| :--- | :--- |
| **Project / Model Name** | BRIM (`brim-qwen3-v2-q8_0.gguf`) |
| **Base Family** | Qwen3 |
| **Format & Quantization** | GGUF (`Q8_0` — 8-bit integer quantization for near-FP16 quality with reduced memory footprint) |
| **File Size** | ~1.71 GiB (1,834,426,208 bytes) |
| **Approximate Footprint** | Compact enough to run locally on standard laptop/desktop CPUs or modest GPUs (~2.5–4 GB RAM/VRAM with KV cache, depending on context length) |
| **Compatible Runtimes** | `llama.cpp` (`llama-server` / `llama-cli`), Ollama, LM Studio |

### Running BRIM Locally

1. Download `brim-qwen3-v2-q8_0.gguf` from the Google Drive link above and place it in your local models directory (e.g., `./models/brim-qwen3-v2-q8_0.gguf`).
2. Start a local inference server (example using `llama.cpp`):

```bash
llama-server -m ./models/brim-qwen3-v2-q8_0.gguf -c 4096 --port 8080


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

