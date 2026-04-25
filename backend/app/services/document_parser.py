from dataclasses import dataclass
from pathlib import Path

from docx import Document as DocxDocument
from pypdf import PdfReader


@dataclass
class ParsedBlock:
    content: str
    page_number: int | None = None
    section_title: str | None = None


def parse_document(path: Path, file_type: str) -> list[ParsedBlock]:
    suffix = file_type.lower().lstrip(".")
    if suffix == "pdf":
        return _parse_pdf(path)
    if suffix == "docx":
        return _parse_docx(path)
    if suffix == "txt":
        return _parse_txt(path)
    raise ValueError(f"Unsupported file type: {file_type}")


def _parse_pdf(path: Path) -> list[ParsedBlock]:
    reader = PdfReader(str(path))
    blocks: list[ParsedBlock] = []
    for index, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if text:
            blocks.append(ParsedBlock(content=text, page_number=index))
    return blocks


def _parse_docx(path: Path) -> list[ParsedBlock]:
    doc = DocxDocument(str(path))
    blocks: list[ParsedBlock] = []
    current_section: str | None = None
    buffer: list[str] = []

    def flush() -> None:
        if buffer:
            blocks.append(ParsedBlock(content="\n".join(buffer).strip(), section_title=current_section))
            buffer.clear()

    for paragraph in doc.paragraphs:
        text = paragraph.text.strip()
        if not text:
            continue
        style_name = paragraph.style.name.lower() if paragraph.style else ""
        if "heading" in style_name:
            flush()
            current_section = text
        else:
            buffer.append(text)
    flush()
    return blocks


def _parse_txt(path: Path) -> list[ParsedBlock]:
    text = path.read_text(encoding="utf-8", errors="ignore").strip()
    return [ParsedBlock(content=text)] if text else []
