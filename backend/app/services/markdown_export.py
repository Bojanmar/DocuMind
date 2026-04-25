from app.models import ComplianceReport, Document, WritingOutput


def compliance_report_markdown(report: ComplianceReport, target: Document | None) -> str:
    lines = [
        "# Compliance Review Report",
        "",
        f"Target document: {target.filename if target else report.target_document_id}",
        f"Reference document IDs: {', '.join(map(str, report.reference_document_ids))}",
        "",
        "## Summary",
        report.summary,
        "",
        "## Findings",
    ]
    for index, finding in enumerate(report.findings_json, start=1):
        lines.extend(
            [
                f"### Finding {index}: {finding.get('risk_level', 'medium').title()} Risk",
                f"- Issue: {finding.get('issue', '')}",
                f"- Source rule: {finding.get('source_rule', '')}",
                f"- Recommendation: {finding.get('recommendation', '')}",
                "",
            ]
        )
    return "\n".join(lines)


def writing_output_markdown(output: WritingOutput, document: Document | None) -> str:
    return "\n".join(
        [
            f"# Writing Output: {output.task_type}",
            "",
            f"Document: {document.filename if document else output.document_id}",
            "",
            output.output_text,
        ]
    )
