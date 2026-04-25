from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.routers import agents, documents, health, reports

app = FastAPI(
    title="Local AI Document Intelligence Suite",
    description="Private local-first document Q&A, compliance review, and writing agents.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


app.include_router(health.router)
app.include_router(documents.router)
app.include_router(agents.router)
app.include_router(reports.router)
