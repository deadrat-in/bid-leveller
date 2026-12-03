"""File-format-agnostic vendor document ingestor preserving source coordinates."""

from __future__ import annotations

import base64
from email import policy
from email.parser import BytesParser
from pathlib import Path

import openpyxl
from pydantic import BaseModel

from app.services.parser import parse_document


class IngestedArtifact(BaseModel):
    filename: str
    kind: str  # xlsx, pdf, docx, eml, image
    text: str
    image_b64: str | None = None
    image_mime: str = "image/jpeg"


def _ingest_xlsx(file_path: Path) -> IngestedArtifact:
    wb = openpyxl.load_workbook(file_path, data_only=True)
    parts: list[str] = []
    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        parts.append(f"### Sheet: {sheet_name}")
        for row in ws.iter_rows():
            cells = [
                f"{cell.coordinate}={cell.value!r}"
                for cell in row
                if cell.value is not None and str(cell.value).strip() != ""
            ]
            if cells:
                parts.append(" | ".join(cells))
    return IngestedArtifact(filename=file_path.name, kind="xlsx", text="\n".join(parts))


def _ingest_eml(file_path: Path) -> IngestedArtifact:
    msg = BytesParser(policy=policy.default).parsebytes(file_path.read_bytes())
    headers = [
        f"From: {msg.get('From', '')}",
        f"To: {msg.get('To', '')}",
        f"Date: {msg.get('Date', '')}",
        f"Subject: {msg.get('Subject', '')}",
    ]
    body_parts: list[str] = []
    if msg.is_multipart():
        for part in msg.walk():
            ctype = part.get_content_type()
            disp = str(part.get("Content-Disposition") or "")
            if ctype == "text/plain" and "attachment" not in disp:
                body_parts.append(part.get_content())
            elif "attachment" in disp:
                fname = part.get_filename() or "attachment"
                body_parts.append(f"[Email attachment: {fname}]")
    else:
        body_parts.append(str(msg.get_content()))

    text = "\n".join(headers) + "\n\n" + "\n".join(body_parts)
    return IngestedArtifact(filename=file_path.name, kind="eml", text=text)


def _ingest_image(file_path: Path) -> IngestedArtifact:
    b64 = base64.b64encode(file_path.read_bytes()).decode("ascii")
    mime = "image/png" if file_path.suffix.lower() == ".png" else "image/jpeg"
    return IngestedArtifact(
        filename=file_path.name,
        kind="image",
        text=f"[Image file: {file_path.name} - read all visible lines, prices, dates, footnotes]",
        image_b64=b64,
        image_mime=mime,
    )


def ingest_file(file_path: Path, parser_backend: str | None = None) -> IngestedArtifact:
    suffix = file_path.suffix.lower()
    if suffix in (".xlsx", ".xlsm"):
        return _ingest_xlsx(file_path)
    if suffix in (".pdf", ".docx"):
        parsed = parse_document(file_path, backend=parser_backend)
        return IngestedArtifact(
            filename=file_path.name,
            kind=suffix.lstrip("."),
            text=parsed.markdown,
        )
    if suffix == ".eml":
        return _ingest_eml(file_path)
    if suffix in (".jpg", ".jpeg", ".png", ".webp"):
        return _ingest_image(file_path)
    raise ValueError(f"Unsupported vendor file format: {file_path.name}")


def ingest_vendor_directory(
    vendor_dir: Path, parser_backend: str | None = None
) -> list[IngestedArtifact]:
    artifacts: list[IngestedArtifact] = []
    for path in sorted(vendor_dir.iterdir()):
        if path.is_file() and path.suffix.lower() in {
            ".xlsx",
            ".xlsm",
            ".pdf",
            ".docx",
            ".eml",
            ".jpg",
            ".jpeg",
            ".png",
            ".webp",
        }:
            artifacts.append(ingest_file(path, parser_backend=parser_backend))
    return artifacts
