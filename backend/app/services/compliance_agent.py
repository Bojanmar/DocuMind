import json

from sqlalchemy.orm import Session

from app.models import ComplianceReport, Document, DocumentChunk
from app.schemas import ComplianceFinding, ComplianceResponse
from app.services.ollama_client import generate
from app.services.vector_search import search_chunks


COMPLIANCE_SYSTEM = """You are a compliance review assistant.
Compare the target document with the reference rules.
Identify missing requirements, unclear responsibilities, inconsistent wording, missing deadlines, missing approval steps, and potential risks.
Return structured findings with risk level and recommendation."""


async def run_compliance_review(
    db: Session,
    target_document_id: int,
    reference_document_ids: list[int],
) -> ComplianceResponse:
    target = db.get(Document, target_document_id)
    if not target:
        raise ValueError("Target document not found")

    target_chunks = (
        db.query(DocumentChunk)
        .filter(DocumentChunk.document_id == target_document_id)
        .order_by(DocumentChunk.chunk_index)
        .limit(12)
        .all()
    )
    target_text = "\n\n".join(chunk.content for chunk in target_chunks)
    reference_chunks = search_chunks(db, target_text[:1500] or target.filename, reference_document_ids, top_k=10)
    reference_text = "\n\n".join(
        f"[Rule from {chunk.document_filename}, page {chunk.page_number or 'n/a'}]\n{chunk.content}"
        for chunk in reference_chunks
    )
    prompt = f"""
Target document: {target.filename}

Target content:
{target_text}

Reference rules:
{reference_text}

Return JSON only with this exact shape:
{{
  "summary": "short compliance summary",
  "findings": [
    {{
      "issue": "specific gap or inconsistency",
      "risk_level": "low|medium|high",
      "source_rule": "reference excerpt or rule",
      "recommendation": "actionable recommendation"
    }}
  ]
}}
"""
    raw = await generate(prompt=prompt, system=COMPLIANCE_SYSTEM)
    payload = _parse_json(raw)
    findings = [
        ComplianceFinding(
            issue=str(item.get("issue", "Review finding")),
            risk_level=_risk(item.get("risk_level")),
            source_rule=str(item.get("source_rule", "Not specified")),
            recommendation=str(item.get("recommendation", "Review and clarify the document.")),
        )
        for item in payload.get("findings", [])
    ]
    if not findings:
        findings = [
            ComplianceFinding(
                issue="No concrete findings were returned by the local model.",
                risk_level="low",
                source_rule="Retrieved reference context was reviewed.",
                recommendation="Manually review the cited reference excerpts before approval.",
            )
        ]

    report = ComplianceReport(
        target_document_id=target_document_id,
        reference_document_ids=reference_document_ids,
        summary=str(payload.get("summary", "Compliance review completed.")),
        findings_json=[finding.model_dump() for finding in findings],
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return ComplianceResponse(
        report_id=report.id,
        summary=report.summary,
        findings=findings,
        markdown_url=f"/api/reports/compliance/{report.id}/markdown",
    )


def _parse_json(raw: str) -> dict:
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        start = raw.find("{")
        end = raw.rfind("}")
        if start >= 0 and end > start:
            try:
                return json.loads(raw[start : end + 1])
            except json.JSONDecodeError:
                pass
    return {"summary": raw[:800], "findings": []}


def _risk(value: object) -> str:
    text = str(value or "medium").lower()
    return text if text in {"low", "medium", "high"} else "medium"
