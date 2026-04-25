from app.services.document_parser import ParsedBlock


def chunk_blocks(
    blocks: list[ParsedBlock],
    chunk_size: int = 900,
    overlap: int = 180,
) -> list[ParsedBlock]:
    chunks: list[ParsedBlock] = []
    for block in blocks:
        text = " ".join(block.content.split())
        if not text:
            continue
        start = 0
        while start < len(text):
            end = min(start + chunk_size, len(text))
            content = text[start:end].strip()
            if content:
                chunks.append(
                    ParsedBlock(
                        content=content,
                        page_number=block.page_number,
                        section_title=block.section_title,
                    )
                )
            if end == len(text):
                break
            start = max(0, end - overlap)
    return chunks
