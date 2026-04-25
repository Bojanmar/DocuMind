# Backend

FastAPI backend for the Local AI Document Intelligence Suite.

## Run

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m app.init_db
uvicorn app.main:app --reload --port 8000
```

The backend initializes PostgreSQL tables and the pgvector extension at startup.

## Local Services

- PostgreSQL with pgvector: started from root with `docker compose up -d`
- Ollama: installed and run locally with `ollama serve`
- Embeddings: SentenceTransformers model configured by `EMBEDDING_MODEL`

No cloud AI APIs are called.
