from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import check_pgvector, get_db
from app.schemas import HealthRead
from app.services.ollama_client import check_ollama

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthRead)
async def health(db: Session = Depends(get_db)) -> HealthRead:
    settings = get_settings()
    database = "connected"
    pgvector = False
    try:
        db.execute(text("select 1"))
        pgvector = check_pgvector(db)
    except Exception:
        database = "error"
    return HealthRead(
        status="ok" if database == "connected" else "degraded",
        database=database,
        pgvector=pgvector,
        ollama=await check_ollama(),
        ollama_model=settings.ollama_model,
        embedding_model=settings.embedding_model,
    )
