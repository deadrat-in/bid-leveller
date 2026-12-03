from decimal import Decimal
from pathlib import Path

import pytest

from app.models.bid import (
    CommercialTerms,
    NormalisedLine,
    RawClaimLine,
    SourceReference,
    VendorExtraction,
)
from app.services.analyst import export_sql_to_csv, run_readonly_sql, validate_readonly_sql
from app.services.pipeline import ProcessedVendor
from app.services.store import build_duckdb


def _sample_db(tmp_path: Path) -> Path:
    db_path = tmp_path / "test_bids.duckdb"
    rfx = {
        "lines": [
            {
                "line_id": "RFX-01",
                "category": "Laptops",
                "item": "Laptop 14",
                "spec": "i5 16GB",
                "qty": 10,
                "uom": "unit",
                "target_inr": 65000,
            }
        ]
    }
    claim = RawClaimLine(
        raw_description="Laptop 14",
        raw_quoted_rate=Decimal("64000"),
        source=SourceReference(file="q.xlsx", location="S1!F5", excerpt="64000"),
    )
    pv = ProcessedVendor(
        vendor_id="V1",
        vendor_name="Test Vendor",
        extraction=VendorExtraction(
            vendor_id="V1",
            vendor_name="Test Vendor",
            commercial_terms=CommercialTerms(),
            overall_eligible=True,
        ),
        lines=[
            NormalisedLine(
                rfx_line_id="RFX-01",
                rfx_description="Laptop 14",
                rfx_qty=10,
                quoted=True,
                match_type="exact",
                normalized_unit_inr_ex_gst=Decimal("64000.00"),
                normalized_line_total_inr_ex_gst=Decimal("640000.00"),
                normalized_line_total_inr_incl_gst=Decimal("755200.00"),
                raw_claim=claim,
            )
        ],
        quoted_count=1,
        total_rfx_lines=1,
        coverage_pct=100.0,
        total_ex_gst_inr=Decimal("640000.00"),
        total_incl_gst_inr=Decimal("755200.00"),
    )
    build_duckdb([pv], rfx, db_path)
    return db_path


def test_readonly_sql_blocks_mutations() -> None:
    for bad in [
        "DROP TABLE vendors",
        "DELETE FROM vendors",
        "INSERT INTO vendors VALUES ('X')",
        "SELECT 1; DROP TABLE vendors",
        "PRAGMA table_info('vendors')",
    ]:
        with pytest.raises(ValueError):
            validate_readonly_sql(bad)


def test_run_readonly_sql_and_export(tmp_path: Path) -> None:
    db_path = _sample_db(tmp_path)
    res = run_readonly_sql(
        "SELECT vendor_id, total_ex_gst_inr FROM vendors WHERE overall_eligible = TRUE",
        db_path,
    )
    assert res.error is None
    assert res.columns == ["vendor_id", "total_ex_gst_inr"]
    assert res.rows == [["V1", 640000.0]]

    csv_text, cols = export_sql_to_csv("SELECT vendor_id, coverage_pct FROM vendors", db_path)
    assert cols == ["vendor_id", "coverage_pct"]
    assert "V1,100.0" in csv_text
