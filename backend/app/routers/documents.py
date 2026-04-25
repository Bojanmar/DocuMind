import shutil
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Document, DocumentChunk
from app.schemas import DocumentRead
from app.services.chunker import chunk_blocks
from app.services.document_parser import parse_document
from app.services.embeddings import embed_texts
from app.database import get_db

router = APIRouter(prefix="/api/documents", tags=["documents"])
UPLOAD_DIR = Path("uploads")
SUPPORTED = {"pdf", "docx", "txt"}


@router.post("/upload", response_model=DocumentRead)
async def upload_document(
    file: UploadFile = File(...),
    document_type: str | None = Form(None),
    description: str | None = Form(None),
    db: Session = Depends(get_db),
) -> DocumentRead:
    suffix = Path(file.filename or "").suffix.lower().lstrip(".")
    if suffix not in SUPPORTED:
        raise HTTPException(status_code=400, detail="Supported formats: PDF, DOCX, TXT")
    UPLOAD_DIR.mkdir(exist_ok=True)
    doc = Document(
        filename=file.filename or f"document.{suffix}",
        file_type=suffix,
        document_type=document_type,
        description=description,
        status="uploaded",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    destination = UPLOAD_DIR / f"{doc.id}_{doc.filename}"
    with destination.open("wb") as output:
        shutil.copyfileobj(file.file, output)
    return _document_read(db, doc)


@router.get("", response_model=list[DocumentRead])
def list_documents(db: Session = Depends(get_db)) -> list[DocumentRead]:
    documents = db.query(Document).order_by(Document.uploaded_at.desc()).all()
    return [_document_read(db, doc) for doc in documents]


@router.get("/{document_id}", response_model=DocumentRead)
def get_document(document_id: int, db: Session = Depends(get_db)) -> DocumentRead:
    doc = db.get(Document, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return _document_read(db, doc)


@router.delete("/{document_id}")
def delete_document(document_id: int, db: Session = Depends(get_db)) -> dict:
    doc = db.get(Document, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    path = UPLOAD_DIR / f"{doc.id}_{doc.filename}"
    db.delete(doc)
    db.commit()
    if path.exists():
        path.unlink()
    return {"deleted": True}


@router.post("/{document_id}/index", response_model=DocumentRead)
def index_document(document_id: int, db: Session = Depends(get_db)) -> DocumentRead:
    doc = db.get(Document, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    path = UPLOAD_DIR / f"{doc.id}_{doc.filename}"
    if not path.exists():
        raise HTTPException(status_code=404, detail="Uploaded file is missing")

    settings = get_settings()
    try:
        doc.status = "indexing"
        db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).delete()
        db.commit()
        parsed = parse_document(path, doc.file_type)
        chunks = chunk_blocks(parsed, settings.chunk_size, settings.chunk_overlap)
        embeddings = embed_texts([chunk.content for chunk in chunks]) if chunks else []
        for index, (chunk, embedding) in enumerate(zip(chunks, embeddings)):
            db.add(
                DocumentChunk(
                    document_id=doc.id,
                    chunk_index=index,
                    page_number=chunk.page_number,
                    section_title=chunk.section_title,
                    content=chunk.content,
                    embedding=embedding,
                )
            )
        doc.status = "indexed" if chunks else "empty"
        db.commit()
    except Exception as exc:
        db.rollback()
        doc.status = "error"
        db.add(doc)
        db.commit()
        raise HTTPException(status_code=500, detail=f"Indexing failed: {exc}") from exc
    db.refresh(doc)
    return _document_read(db, doc)


@router.post("/reindex-all", response_model=list[DocumentRead])
def reindex_all(db: Session = Depends(get_db)) -> list[DocumentRead]:
    documents = db.query(Document).all()
    return [index_document(document.id, db) for document in documents]


def _document_read(db: Session, doc: Document) -> DocumentRead:
    count = db.query(func.count(DocumentChunk.id)).filter(DocumentChunk.document_id == doc.id).scalar() or 0
    return DocumentRead(
        id=doc.id,
        filename=doc.filename,
        file_type=doc.file_type,
        uploaded_at=doc.uploaded_at,
        document_type=doc.document_type,
        description=doc.description,
        status=doc.status,
        chunk_count=count,
    )
