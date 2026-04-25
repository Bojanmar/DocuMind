# Local AI Document Intelligence Suite

A local-first MVP for private company document intelligence. Users upload internal documents, index them into PostgreSQL with pgvector, ask grounded questions, run compliance reviews, and generate professional document outputs using local AI models.

No cloud AI APIs are used. Documents, chunks, embeddings, prompts, and answers stay inside the local/company environment.

## Architecture

```text
React + Vite dashboard
        |
        v
FastAPI backend
        |
        +--> PostgreSQL + pgvector: metadata, chunks, embeddings, reports, outputs
        +--> SentenceTransformers: local embeddings
        +--> Ollama: local LLM generation
        +--> PDF/DOCX/TXT parsers: local document extraction
```

## Agents

Document Q&A Agent retrieves relevant chunks with pgvector cosine similarity, sends only that local context to Ollama, and returns an answer with excerpts.

Compliance Review Agent compares a target draft against reference policies, procedures, or standards and returns risk-ranked findings plus Markdown export.

Document Writing Agent summarizes, extracts responsibilities/deadlines/obligations, rewrites formally, creates emails or meeting notes, translates to English/Serbian/Russian, and creates executive summaries.

## Quick Start

1. Copy environment defaults:

```powershell
Copy-Item .env.example .env
```

2. Start PostgreSQL with pgvector:

```powershell
docker compose up -d
```

3. Install and run Ollama separately:

```powershell
ollama pull llama3.1
ollama serve
```

4. Run the backend:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m app.init_db
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

5. Run the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Configuration

The app reads configuration from `.env`.

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/local_doc_ai
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=local_doc_ai
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.1
EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2
```

Credentials are not hardcoded in application code.

## Example Workflow

1. Upload a company procurement procedure on the Documents page.
2. Click Index to parse, chunk, embed, and store the document locally.
3. Upload and index an employment contract or draft decision.
4. Ask: `How many vacation days do I have according to my employment contract?`
5. Run a compliance review with a draft procurement decision as target and the procurement procedure as reference.
6. Generate a summary or executive summary in the Writing Agent.

## Example Questions

- What approval steps are required before this procurement decision is signed?
- Which responsibilities are assigned to the project manager?
- What deadlines are stated in this procedure?
- Does this draft include all required approval roles?

## API Summary

- `GET /api/health`
- `POST /api/documents/upload`
- `GET /api/documents`
- `GET /api/documents/{id}`
- `DELETE /api/documents/{id}`
- `POST /api/documents/{id}/index`
- `POST /api/documents/reindex-all`
- `POST /api/agents/qa`
- `POST /api/agents/compliance`
- `POST /api/agents/writing`
- `GET /api/reports/compliance/{id}/markdown`
- `GET /api/writing/{id}/markdown`

## Troubleshooting

If `/api/health` says Ollama is not running, start Ollama and pull the configured model:

```powershell
ollama pull llama3.1
ollama serve
```

If pgvector is missing, use the provided Docker Compose service or enable it manually:

```sql
create extension if not exists vector;
```

If you already have PostgreSQL running on `localhost:5432`, use another host port for the Docker container:

```powershell
$env:POSTGRES_HOST_PORT=55432
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:55432/local_doc_ai"
docker compose up -d
```

If indexing is slow on first run, SentenceTransformers is downloading the local embedding model into the machine cache.

If an agent returns weak answers, confirm the relevant documents are indexed and that the retrieved excerpts contain the answer.

## Security and Privacy Notes

- No OpenAI API, LangChain cloud service, or external AI API is used.
- Uploaded files are stored locally under `backend/uploads`.
- Extracted content and embeddings are stored in PostgreSQL.
- Prompts are sent only to the local Ollama endpoint configured by `OLLAMA_BASE_URL`.
- This MVP has no authentication. Add authentication before exposing it beyond a trusted local network.

## Roadmap

- Authentication and role-based access
- Background indexing jobs
- Better section detection and page-level previews
- Report history page
- Streaming agent responses
- Advanced filters and document collections
- Audit logs and retention controls
