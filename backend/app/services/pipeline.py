"""End-to-end vendor processing pipeline: ingest -> extract -> match -> normalise."""

from __future__ import annotations

import os
import re
from decimal import Decimal
from pathlib import Path

from pydantic import BaseModel, Field

from app.models.bid import NormalisedLine, VendorExtraction
from app.services.extractor import extract_vendor_claims
from app.services.ingestor import ingest_vendor_directory
from app.services.matcher import match_claims_to_rfx
from app.services.normaliser import DEFAULT_FX_RATES, normalise_claim_to_rfx_line


class SourceFileInfo(BaseModel):
    filename: str
    kind: str


class ProcessedVendor(BaseModel):
    vendor_id: str
    vendor_name: str
    extraction: VendorExtraction
    lines: list[NormalisedLine] = Field(default_factory=list)
    source_files: list[SourceFileInfo] = Field(default_factory=list)
    quoted_count: int = 0
    total_rfx_lines: int = 0
    coverage_pct: float = 0.0
    total_ex_gst_inr: Decimal = Decimal("0.00")
    total_incl_gst_inr: Decimal = Decimal("0.00")


def _infer_term_years(category: str, item: str, spec_text: str) -> int | None:
    text = f"{category} {item}".lower()
    if not any(k in text for k in ("software", "licen", "subscription")):
        return None
    m = re.search(r"(\d+)\s*-?\s*(?:year|yr)", spec_text.lower())
    return int(m.group(1)) if m else None


def process_vendor(
    *,
    vendor_id: str,
    vendor_name_hint: str,
    vendor_dir: Path,
    rfx_spec: dict,
    parser_backend: str | None = None,
    use_cache: bool = True,
) -> ProcessedVendor:
    artifacts = ingest_vendor_directory(vendor_dir, parser_backend=parser_backend)
    extraction = extract_vendor_claims(
        vendor_id=vendor_id,
        vendor_name_hint=vendor_name_hint,
        artifacts=artifacts,
        use_cache=use_cache,
    )

    rfx_lines = rfx_spec["lines"]
    matched = match_claims_to_rfx(
        vendor_id=vendor_id,
        rfx_lines=rfx_lines,
        claims=extraction.lines,
        use_cache=use_cache,
    )

    fx_rates = {
        "INR": Decimal("1.0"),
        "USD": Decimal(os.getenv("FX_USD_TO_INR", "84.50")),
        "EUR": Decimal(os.getenv("FX_EUR_TO_INR", "91.20")),
    }
    fx_rates = {**DEFAULT_FX_RATES, **fx_rates}

    normalised_lines: list[NormalisedLine] = []
    total_ex = Decimal("0.00")
    total_incl = Decimal("0.00")
    quoted_count = 0

    for rfx_line in rfx_lines:
        lid = rfx_line["line_id"]
        pair = matched.get(lid)
        claim = pair[0] if pair else None
        dec = pair[1] if pair else None

        norm = normalise_claim_to_rfx_line(
            rfx_line_id=lid,
            rfx_description=f"{rfx_line['item']} ({rfx_line['spec']})",
            rfx_qty=int(rfx_line["qty"]),
            rfx_term_years=_infer_term_years(
                rfx_line["category"], rfx_line["item"], rfx_line["spec"]
            ),
            rfx_category=rfx_line["category"],
            claim=claim,
            terms=extraction.commercial_terms,
            match_type=dec.match_type if dec else "missing",
            match_confidence=dec.match_confidence if dec else 0.0,
            match_reason=dec.match_reason if dec else None,
            fx_rates=fx_rates,
        )
        normalised_lines.append(norm)
        if norm.quoted and norm.normalized_line_total_inr_ex_gst is not None:
            quoted_count += 1
            total_ex += norm.normalized_line_total_inr_ex_gst
            total_incl += norm.normalized_line_total_inr_incl_gst or Decimal("0.00")

    total_rfx = len(rfx_lines)
    coverage = round((quoted_count / total_rfx) * 100.0, 1) if total_rfx else 0.0

    return ProcessedVendor(
        vendor_id=vendor_id,
        vendor_name=extraction.vendor_name or vendor_name_hint,
        extraction=extraction,
        lines=normalised_lines,
        source_files=[SourceFileInfo(filename=a.filename, kind=a.kind) for a in artifacts],
        quoted_count=quoted_count,
        total_rfx_lines=total_rfx,
        coverage_pct=coverage,
        total_ex_gst_inr=total_ex,
        total_incl_gst_inr=total_incl,
    )
