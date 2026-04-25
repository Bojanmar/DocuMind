from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ComplianceReport, Document, WritingOutput
from app.services.markdown_export import compliance_report_markdown, writing_output_markdown

router = APIRouter(prefix="/api", tags=["exports"])


@router.get("/reports/compliance/{report_id}/markdown")
def export_compliance(report_id: int, db: Session = Depends(get_db)) -> Response:
    report = db.get(ComplianceReport, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    target = db.get(Document, report.target_document_id)
    markdown = compliance_report_markdown(report, target)
    return Response(markdown, media_type="text/markdown")


@router.get("/writing/{output_id}/markdown")
def export_writing(output_id: int, db: Session = Depends(get_db)) -> Response:
    output = db.get(WritingOutput, output_id)
    if not output:
        raise HTTPException(status_code=404, detail="Writing output not found")
    document = db.get(Document, output.document_id)
    markdown = writing_output_markdown(output, document)
    return Response(markdown, media_type="text/markdown")
