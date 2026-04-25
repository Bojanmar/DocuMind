from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Document, DocumentChunk
from app.schemas import ChunkRead
from app.services.embeddings import embed_text


def search_chunks(
    db: Session,
    query: str,
    document_ids: list[int] | None = None,
    top_k: int = 5,
) -> list[ChunkRead]:
    query_embedding = embed_text(query)
    distance = DocumentChunk.embedding.cosine_distance(query_embedding).label("distance")
    stmt = (
        select(DocumentChunk, Document.filename, distance)
        .join(Document, Document.id == DocumentChunk.document_id)
        .where(DocumentChunk.embedding.is_not(None))
        .order_by(distance)
        .limit(top_k)
    )
    if document_ids:
        stmt = stmt.where(DocumentChunk.document_id.in_(document_ids))

    rows = db.execute(stmt).all()
    results: list[ChunkRead] = []
    for chunk, filename, dist in rows:
        results.append(
            ChunkRead(
                id=chunk.id,
                document_id=chunk.document_id,
                document_filename=filename,
                chunk_index=chunk.chunk_index,
                page_number=chunk.page_number,
                section_title=chunk.section_title,
                content=chunk.content,
                similarity=max(0.0, 1.0 - float(dist or 1.0)),
            )
        )
    return results
