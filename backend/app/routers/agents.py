from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import ComplianceRequest, ComplianceResponse, QARequest, QAResponse, WritingRequest, WritingResponse
from app.services.compliance_agent import run_compliance_review
from app.services.ollama_client import OllamaGenerationError
from app.services.qa_agent import answer_question
from app.services.writing_agent import run_writing_task

router = APIRouter(prefix="/api/agents", tags=["agents"])


@router.post("/qa", response_model=QAResponse)
async def qa(request: QARequest, db: Session = Depends(get_db)) -> QAResponse:
    try:
        return await answer_question(db, request.question, request.document_ids, request.top_k)
    except OllamaGenerationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/compliance", response_model=ComplianceResponse)
async def compliance(request: ComplianceRequest, db: Session = Depends(get_db)) -> ComplianceResponse:
    try:
        return await run_compliance_review(db, request.target_document_id, request.reference_document_ids)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except OllamaGenerationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/writing", response_model=WritingResponse)
async def writing(request: WritingRequest, db: Session = Depends(get_db)) -> WritingResponse:
    try:
        return await run_writing_task(db, request.document_id, request.task_type, request.custom_instruction)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except OllamaGenerationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
