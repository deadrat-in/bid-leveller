from pathlib import Path

import docx
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate

from app.services.parser import parse_document


def test_parse_pdf_with_pdfplumber(tmp_path: Path) -> None:
    pdf_path = tmp_path / "sample.pdf"
    styles = getSampleStyleSheet()
    doc = SimpleDocTemplate(str(pdf_path), pagesize=A4)
    doc.build([Paragraph("Quote: Laptop INR 78,000", styles["Normal"])])

    parsed = parse_document(pdf_path, backend="pdfplumber")
    assert parsed.parser_used == "pdfplumber"
    assert "78,000" in parsed.markdown
    assert len(parsed.pages) == 1


def test_parse_docx_with_python_docx(tmp_path: Path) -> None:
    docx_path = tmp_path / "sample.docx"
    document = docx.Document()
    document.add_paragraph("Payment terms: Net 30 days, GST 18% extra.")
    table = document.add_table(rows=2, cols=2)
    table.cell(0, 0).text = "Item"
    table.cell(0, 1).text = "Rate"
    table.cell(1, 0).text = "Dock"
    table.cell(1, 1).text = "9000"
    document.save(str(docx_path))

    parsed = parse_document(docx_path, backend="pdfplumber")
    assert parsed.parser_used == "python_docx"
    assert "Net 30 days" in parsed.markdown
    assert len(parsed.tables) == 1
    assert parsed.tables[0].rows[1] == ["Dock", "9000"]
