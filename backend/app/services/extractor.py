"""Pass 1: Chunked LLM verbatim claim extraction from ingested vendor artifacts."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.models.bid import (
    CommercialTerms,
    QuestionnaireAnswer,
    RawClaimLine,
    VendorExtraction,
)
from app.services.ingestor import IngestedArtifact
from app.services.llm import extract_structured


class VendorHeaderAndQA(BaseModel):
    vendor_id: str
    vendor_name: str
    commercial_terms: CommercialTerms
    questionnaire: list[QuestionnaireAnswer] = Field(default_factory=list)
    overall_eligible: bool = True
    warnings: list[str] = Field(default_factory=list)


class LineClaimBatch(BaseModel):
    lines: list[RawClaimLine] = Field(default_factory=list)


HEADER_SYSTEM_PROMPT = """You are a procurement document extraction engine.
Extract ONLY the vendor's commercial terms, quote validity, and mandatory compliance
questionnaire status from the provided documents and certificates.
Check ALL footnotes, paragraphs, and headers for:
- currency, quote_date, valid_until, expired (evaluation date: 2026-12-03)
- gst_included, gst_rate, freight_pct, freight_flat_inr
- volume_discount_pct (as decimal, e.g. 0.065 for 6.5%), volume_discount_excludes
- Questionnaire Q1 (OEM Auth/MAF), Q2 (ISO 9001 & ISO 27001), Q3 (NBD Onsite SLA),
  Q4 (3-Yr Warranty), Q5 (Net-45). Set overall_eligible=false if any mandatory item fails.
"""

LINES_SYSTEM_PROMPT = """You are a procurement line-item extraction engine (Pass 1 ONLY).
Extract ONLY verbatim line item claims from the provided excerpt.
CRITICAL RULES:
1. NEVER compute normalised prices, never convert currencies, never divide pack prices,
   never multiply 1-year licences to 3 years. Record exact verbatim rates, pack_size
   (e.g. 10 if "Per Pack of 10"), term_years (e.g. 1 or 3 if stated), and raw_currency.
2. Record exact source provenance: file name, exact location
   (e.g. "Commercial_Schedule_FY26!F5", "Page 2 Table 1", "Paragraph 4", "Image row 3"),
   and a short verbatim excerpt.
3. Extract structured spec attributes (brand, model, cpu, ram_gb, storage_gb,
   screen_inches, poe_watts, warranty_years, support_sla) for every line.
4. Set confidence="needs_review" if any figure is blurred, illegible, or ambiguous;
   set confidence="assumed" if you had to infer billing basis or tax; otherwise "verified".
"""


def _chunk_text(text: str, max_lines: int = 18) -> list[str]:
    raw_lines = [ln for ln in text.splitlines() if ln.strip()]
    if len(raw_lines) <= max_lines:
        return [text]
    return [
        "\n".join(raw_lines[i : i + max_lines])
        for i in range(0, len(raw_lines), max_lines)
    ]


def extract_vendor_claims(
    *,
    vendor_id: str,
    vendor_name_hint: str,
    artifacts: list[IngestedArtifact],
    use_cache: bool = True,
) -> VendorExtraction:
    """Extract commercial terms, QA, and chunked verbatim line claims for one vendor."""
    image_artifact = next((a for a in artifacts if a.image_b64), None)

    if image_artifact:
        text_blocks = [
            f"=== FILE: {a.filename} (type: {a.kind}) ===\n{a.text}"
            for a in artifacts
        ]
        header = extract_structured(
            system_prompt=HEADER_SYSTEM_PROMPT,
            user_prompt=(
                f"Vendor ID: {vendor_id}\nVendor Name Hint: {vendor_name_hint}\n"
                f"Evaluation Date: 2026-12-03\n\n" + "\n\n".join(text_blocks)
            ),
            response_model=VendorHeaderAndQA,
            model_env="VISION_MODEL",
            image_b64=image_artifact.image_b64,
            image_mime=image_artifact.image_mime,
            use_cache=use_cache,
        )
        all_img_lines: list[RawClaimLine] = []
        for part_label in ("first half (rows 1 to 15)", "second half (rows 16 to 30)"):
            batch = extract_structured(
                system_prompt=LINES_SYSTEM_PROMPT,
                user_prompt=(
                    f"Vendor: {vendor_id} ({header.vendor_name})\n"
                    f"File: {image_artifact.filename}\n"
                    f"Extract ONLY the {part_label} of the table in this image."
                ),
                response_model=LineClaimBatch,
                model_env="VISION_MODEL",
                image_b64=image_artifact.image_b64,
                image_mime=image_artifact.image_mime,
                use_cache=use_cache,
            )
            all_img_lines.extend(batch.lines)

        return VendorExtraction(
            vendor_id=header.vendor_id,
            vendor_name=header.vendor_name,
            commercial_terms=header.commercial_terms,
            lines=all_img_lines,
            questionnaire=header.questionnaire,
            overall_eligible=header.overall_eligible,
            warnings=header.warnings,
        )

    full_text = "\n\n".join(
        f"=== FILE: {a.filename} (type: {a.kind}) ===\n{a.text}" for a in artifacts
    )
    header = extract_structured(
        system_prompt=HEADER_SYSTEM_PROMPT,
        user_prompt=(
            f"Vendor ID: {vendor_id}\nVendor Name Hint: {vendor_name_hint}\n"
            f"Evaluation Date: 2026-12-03\n\n{full_text}"
        ),
        response_model=VendorHeaderAndQA,
        model_env="EXTRACTION_MODEL",
        use_cache=use_cache,
    )

    all_lines: list[RawClaimLine] = []
    # Chunk primary quote artifacts (skip pure cert PDFs for line extraction if huge)
    for art in artifacts:
        if any(k in art.filename.lower() for k in ("iso", "maf", "auth", "reseller", "compliance")):
            continue
        for idx, chunk in enumerate(_chunk_text(art.text, max_lines=18), start=1):
            batch = extract_structured(
                system_prompt=LINES_SYSTEM_PROMPT,
                user_prompt=(
                    f"Vendor: {vendor_id} ({header.vendor_name})\n"
                    f"File: {art.filename} (chunk {idx})\n\n{chunk}"
                ),
                response_model=LineClaimBatch,
                model_env="EXTRACTION_MODEL",
                use_cache=use_cache,
            )
            all_lines.extend(batch.lines)

    return VendorExtraction(
        vendor_id=header.vendor_id,
        vendor_name=header.vendor_name,
        commercial_terms=header.commercial_terms,
        lines=all_lines,
        questionnaire=header.questionnaire,
        overall_eligible=header.overall_eligible,
        warnings=header.warnings,
    )
