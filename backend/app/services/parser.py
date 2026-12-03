"""Interchangeable document parser interface for PDF and Word (.docx) files.

Supports:
- docling_serve: official quay.io/docling-project/docling-serve-cpu container over HTTP
- pdfplumber: lightweight local fallback using pdfplumber (PDF) + python-docx (Word)
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Literal

import docx
import httpx
import pdfplumber
from pydantic import BaseModel, Field


class ParsedTable(BaseModel):
    index: int
    page: int | None = None
    rows: list[list[str]] = Field(default_factory=list)


class ParsedPage(BaseModel):
    page: int
    text: str


class ParsedDocument(BaseModel):
    filename: str
    parser_used: Literal["docling_serve", "pdfplumber", "python_docx"]
    markdown: str
    pages: list[ParsedPage] = Field(default_factory=list)
    tables: list[ParsedTable] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)


def _parse_with_pdfplumber(file_path: Path) -> ParsedDocument:
    pages: list[ParsedPage] = []
    tables: list[ParsedTable] = []
    md_parts: list[str] = []
    table_idx = 0

    with pdfplumber.open(file_path) as pdf:
        for page_num, page in enumerate(pdf.pages, start=1):
            text = page.extract_text() or ""
            pages.append(ParsedPage(page=page_num, text=text))
            md_parts.append(f"## Page {page_num}\n\n{text}")

            for raw_table in page.extract_tables() or []:
                cleaned_rows = [
                    [cell.strip() if cell else "" for cell in row]
                    for row in raw_table
                ]
                tables.append(ParsedTable(index=table_idx, page=page_num, rows=cleaned_rows))
                table_idx += 1

    return ParsedDocument(
        filename=file_path.name,
        parser_used="pdfplumber",
        markdown="\n\n".join(md_parts),
        pages=pages,
        tables=tables,
    )


def _parse_with_python_docx(file_path: Path) -> ParsedDocument:
    document = docx.Document(str(file_path))
    md_parts: list[str] = []
    tables: list[ParsedTable] = []

    for idx, para in enumerate(document.paragraphs):
        text = para.text.strip()
        if text:
            md_parts.append(f"[P{idx + 1}] {text}")

    for t_idx, tbl in enumerate(document.tables):
        rows: list[list[str]] = []
        for row in tbl.rows:
            rows.append([cell.text.strip() for cell in row.cells])
        tables.append(ParsedTable(index=t_idx, page=None, rows=rows))
        if rows:
            header = " | ".join(rows[0])
            sep = " | ".join("---" for _ in rows[0])
            body = "\n".join(" | ".join(r) for r in rows[1:])
            md_parts.append(f"### Table {t_idx + 1}\n\n{header}\n{sep}\n{body}")

    return ParsedDocument(
        filename=file_path.name,
        parser_used="python_docx",
        markdown="\n\n".join(md_parts),
        pages=[],
        tables=tables,
    )


def _parse_with_docling_serve(file_path: Path, base_url: str) -> ParsedDocument:
    endpoint = f"{base_url.rstrip('/')}/v1/convert/file"
    with file_path.open("rb") as f:
        files = {"files": (file_path.name, f)}
        data = {"do_ocr": "false", "to_formats": "md"}
        with httpx.Client(timeout=120.0) as client:
            resp = client.post(endpoint, files=files, data=data)
            resp.raise_for_status()
            payload = resp.json()

    doc_data = payload.get("document", {})
    markdown = doc_data.get("md_content") or ""
    if not markdown and isinstance(payload.get("documents"), list) and payload["documents"]:
        markdown = payload["documents"][0].get("md_content", "")

    return ParsedDocument(
        filename=file_path.name,
        parser_used="docling_serve",
        markdown=markdown,
        metadata={
            "status": payload.get("status"),
            "processing_time": payload.get("processing_time"),
        },
    )


def parse_document(file_path: Path, backend: str | None = None) -> ParsedDocument:
    """Parse a PDF or Word document using the configured parser backend."""
    chosen = (backend or os.getenv("PARSER_BACKEND", "docling_serve")).lower()
    suffix = file_path.suffix.lower()

    if chosen == "docling_serve":
        base_url = os.getenv("DOCLING_SERVE_URL", "http://docling-serve:5001")
        return _parse_with_docling_serve(file_path, base_url)

    if suffix == ".pdf":
        return _parse_with_pdfplumber(file_path)
    if suffix == ".docx":
        return _parse_with_python_docx(file_path)

    raise ValueError(f"Unsupported document type for local parser: {suffix}")
