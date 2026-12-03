"""Smoke test for Docling inside the container.

Generates a tiny synthetic 1-page PDF with a hardware quote table and footnote,
parses it with Docling, and prints the extracted markdown and table count.
"""

import tempfile
from pathlib import Path

from docling.document_converter import DocumentConverter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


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
    with tempfile.TemporaryDirectory() as tmpdir:
        pdf_path = Path(tmpdir) / "smoke_quote.pdf"
        build_sample_pdf(pdf_path)

        converter = DocumentConverter()
        result = converter.convert(str(pdf_path))
        markdown = result.document.export_to_markdown()
        table_count = len(result.document.tables)

        assert "Northstar Systems" in markdown, "Title missing from Docling output"
        assert "78,000" in markdown, "Price missing from Docling output"
        assert table_count >= 1, f"Expected >= 1 table, got {table_count}"
        print(f"Docling smoke test PASSED: {table_count} table(s) extracted.")
        print(markdown)


if __name__ == "__main__":
    run_smoke_test()
