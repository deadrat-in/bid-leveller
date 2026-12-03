"""Parser smoke test: builds a sample PDF and tests the configured parser backend."""

import os
import tempfile
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.services.parser import parse_document


def build_sample_pdf(output_path: Path) -> None:
    styles = getSampleStyleSheet()
    doc = SimpleDocTemplate(str(output_path), pagesize=A4)
    elements = [
        Paragraph("Synthetic Vendor Quote - Northstar Systems Pvt Ltd", styles["Title"]),
        Spacer(1, 12),
        Table(
            [
                ["Line", "Item", "Qty", "Unit Price (INR)"],
                ["1", "14-inch Business Laptop (16GB/512GB)", "25", "78,000"],
                ["2", "USB-C Docking Station 90W", "25", "9,000"],
            ],
            style=TableStyle(
                [
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
                ]
            ),
        ),
        Spacer(1, 12),
        Paragraph("* Volume discount of 4% applies on orders above 20 units.", styles["Normal"]),
    ]
    doc.build(elements)


def run_smoke_test() -> None:
    backend = os.getenv("PARSER_BACKEND", "docling_serve")
    with tempfile.TemporaryDirectory() as tmpdir:
        pdf_path = Path(tmpdir) / "smoke_quote.pdf"
        build_sample_pdf(pdf_path)

        parsed = parse_document(pdf_path, backend=backend)
        assert "Northstar Systems" in parsed.markdown, "Title missing from parsed output"
        assert "78,000" in parsed.markdown, "Price missing from parsed output"
        print(f"Parser smoke test PASSED ({parsed.parser_used}): {len(parsed.markdown)} chars")
        print(parsed.markdown[:400])


if __name__ == "__main__":
    run_smoke_test()
