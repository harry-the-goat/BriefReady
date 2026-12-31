FROM python:3.13-slim

WORKDIR /workspace

# Install backend dependencies
COPY backend/requirements.txt /workspace/backend/requirements.txt
RUN pip install --no-cache-dir -r /workspace/backend/requirements.txt

# Copy backend application and ML inference engine
COPY backend /workspace/backend
COPY ml/src /workspace/ml/src

RUN mkdir -p /data

WORKDIR /workspace/backend
ENV PYTHONPATH=/workspace/backend:/workspace
ENV DATABASE_URL=sqlite:////data/briefready.db
ENV OLLAMA_URL=http://ollama:11434/api/generate
ENV USE_MOCK_ML=0

EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]