from sqlalchemy.orm import Session

from app.models import Document, DocumentChunk, WritingOutput
from app.schemas import WritingResponse
from app.services.ollama_client import generate


WRITING_SYSTEM = """You are a professional document assistant.
Transform the text according to the requested task.
Keep the tone professional, concise, and suitable for corporate use."""

TASK_LABELS = {
    "summary": "Summarize the document.",
    "responsibilities": "Extract responsibilities and responsible parties.",
    "deadlines": "Extract all deadlines, dates, and timing requirements.",
    "obligations": "Extract obligations, duties, and mandatory actions.",
    "formal_rewrite": "Rewrite the document in a formal corporate style.",
    "email": "Generate a professional email based on the document.",
    "meeting_note": "Generate structured meeting notes from the document.",
    "translate_en": "Translate the document text to English.",
    "translate_sr": "Translate the document text to Serbian.",
    "translate_ru": "Translate the document text to Russian.",
    "executive_summary": "Create a concise executive summary.",
}


async def run_writing_task(
    db: Session,
    document_id: int,
    task_type: str,
    custom_instruction: str | None = None,
) -> WritingResponse:
    document = db.get(Document, document_id)
    if not document:
        raise ValueError("Document not found")
    chunks = (
        db.query(DocumentChunk)
        .filter(DocumentChunk.document_id == document_id)
        .order_by(DocumentChunk.chunk_index)
        .limit(16)
        .all()
    )
    text = "\n\n".join(chunk.content for chunk in chunks)
    instruction = TASK_LABELS.get(task_type, task_type)
    if custom_instruction:
        instruction = f"{instruction}\nAdditional instruction: {custom_instruction}"
    prompt = f"Document: {document.filename}\n\nTask: {instruction}\n\nDocument text:\n{text}\n\nGenerated output:"
    output_text = await generate(prompt=prompt, system=WRITING_SYSTEM)

    output = WritingOutput(document_id=document_id, task_type=task_type, output_text=output_text)
    db.add(output)
    db.commit()
    db.refresh(output)
    return WritingResponse(
        output_id=output.id,
        task_type=task_type,
        output_text=output.output_text,
        markdown_url=f"/api/writing/{output.id}/markdown",
    )
