"""DuckDB analytical store for processed bids (read-only queryable by the Analyst)."""

from __future__ import annotations

from pathlib import Path

import duckdb

from app.services.pipeline import ProcessedVendor


def build_duckdb(vendors: list[ProcessedVendor], rfx_spec: dict, db_path: Path) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    if db_path.exists():
        db_path.unlink()

    con = duckdb.connect(str(db_path))
    try:
        con.execute("""
            CREATE TABLE rfx_lines (
                line_id VARCHAR PRIMARY KEY,
                category VARCHAR,
                item VARCHAR,
                spec VARCHAR,
                qty INTEGER,
                uom VARCHAR,
                target_inr DOUBLE
            );
            CREATE TABLE vendors (
                vendor_id VARCHAR PRIMARY KEY,
                vendor_name VARCHAR,
                currency VARCHAR,
                quote_date VARCHAR,
                valid_until VARCHAR,
                expired BOOLEAN,
                volume_discount_pct DOUBLE,
                freight_pct DOUBLE,
                freight_flat_inr DOUBLE,
                overall_eligible BOOLEAN,
                quoted_count INTEGER,
                total_rfx_lines INTEGER,
                coverage_pct DOUBLE,
                total_ex_gst_inr DOUBLE,
                total_incl_gst_inr DOUBLE
            );
            CREATE TABLE vendor_lines (
                vendor_id VARCHAR,
                rfx_line_id VARCHAR,
                quoted BOOLEAN,
                match_type VARCHAR,
                match_reason VARCHAR,
                buyer_confirmed_equivalent BOOLEAN,
                raw_description VARCHAR,
                raw_quoted_rate DOUBLE,
                raw_currency VARCHAR,
                raw_billing_basis VARCHAR,
                normalized_unit_inr_ex_gst DOUBLE,
                normalized_line_total_inr_ex_gst DOUBLE,
                normalized_line_total_inr_incl_gst DOUBLE,
                confidence VARCHAR,
                assumptions VARCHAR,
                source_file VARCHAR,
                source_location VARCHAR,
                source_excerpt VARCHAR,
                needs_clarification BOOLEAN,
                clarification_draft VARCHAR
            );
            CREATE TABLE questionnaire_answers (
                vendor_id VARCHAR,
                question_id VARCHAR,
                question VARCHAR,
                status VARCHAR,
                evidence VARCHAR
            );
        """)

        for line in rfx_spec["lines"]:
            con.execute(
                "INSERT INTO rfx_lines VALUES (?, ?, ?, ?, ?, ?, ?)",
                [
                    line["line_id"],
                    line["category"],
                    line["item"],
                    line["spec"],
                    int(line["qty"]),
                    line["uom"],
                    float(line.get("target_inr", 0)),
                ],
            )

        for v in vendors:
            t = v.extraction.commercial_terms
            con.execute(
                "INSERT INTO vendors VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [
                    v.vendor_id,
                    v.vendor_name,
                    t.currency,
                    t.quote_date,
                    t.valid_until,
                    t.expired,
                    float(t.volume_discount_pct),
                    float(t.freight_pct) if t.freight_pct is not None else None,
                    float(t.freight_flat_inr) if t.freight_flat_inr is not None else None,
                    v.extraction.overall_eligible,
                    v.quoted_count,
                    v.total_rfx_lines,
                    v.coverage_pct,
                    float(v.total_ex_gst_inr),
                    float(v.total_incl_gst_inr),
                ],
            )
            for ln in v.lines:
                raw = ln.raw_claim
                con.execute(
                    "INSERT INTO vendor_lines VALUES "
                    "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    [
                        v.vendor_id,
                        ln.rfx_line_id,
                        ln.quoted,
                        ln.match_type,
                        ln.match_reason,
                        ln.buyer_confirmed_equivalent,
                        raw.raw_description if raw else None,
                        float(raw.raw_quoted_rate)
                        if raw and raw.raw_quoted_rate is not None
                        else None,
                        raw.raw_currency if raw else None,
                        raw.raw_billing_basis if raw else None,
                        float(ln.normalized_unit_inr_ex_gst)
                        if ln.normalized_unit_inr_ex_gst is not None
                        else None,
                        float(ln.normalized_line_total_inr_ex_gst)
                        if ln.normalized_line_total_inr_ex_gst is not None
                        else None,
                        float(ln.normalized_line_total_inr_incl_gst)
                        if ln.normalized_line_total_inr_incl_gst is not None
                        else None,
                        ln.confidence,
                        "; ".join(ln.assumptions),
                        raw.source.file if raw else None,
                        raw.source.location if raw else None,
                        raw.source.excerpt if raw else None,
                        ln.needs_clarification,
                        ln.clarification_draft,
                    ],
                )
            for qa in v.extraction.questionnaire:
                con.execute(
                    "INSERT INTO questionnaire_answers VALUES (?, ?, ?, ?, ?)",
                    [v.vendor_id, qa.question_id, qa.question, qa.status, qa.evidence],
                )
    finally:
        con.close()
