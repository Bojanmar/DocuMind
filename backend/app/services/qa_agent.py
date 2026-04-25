from sqlalchemy.orm import Session

from app.schemas import QAResponse
from app.services.ollama_client import generate
from app.services.vector_search import search_chunks


QA_SYSTEM = """You are a local company document assistant.
Answer only using the provided context.
If the answer is not found in the context, say that the uploaded documents do not contain enough information.
Always cite the source excerpt."""


async def answer_question(
    db: Session,
    question: str,
    document_ids: list[int] | None,
    top_k: int,
) -> QAResponse:
    chunks = search_chunks(db, question, document_ids, top_k)
    context = "\n\n".join(
        f"[Source {i} | document={chunk.document_filename} | page={chunk.page_number or 'n/a'} | section={chunk.section_title or 'n/a'}]\n{chunk.content}"
        for i, chunk in enumerate(chunks, start=1)
    )
    prompt = f"Context:\n{context or 'No relevant context found.'}\n\nQuestion:\n{question}\n\nAnswer with citations:"
    answer = await generate(prompt=prompt, system=QA_SYSTEM)
    confidence = (
        "Answer generated from retrieved local document chunks. Review cited excerpts for final validation."
        if chunks
        else "No indexed chunks were found for this question."
    )
    return QAResponse(answer=answer, sources=chunks, confidence_note=confidence)
