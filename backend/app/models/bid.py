"""Pydantic schemas for Pass 1 verbatim claims and Pass 2 deterministic normalisation."""

from __future__ import annotations

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

ConfidenceLevel = Literal["verified", "assumed", "needs_review"]
MatchType = Literal["exact", "equivalent", "not_comparable", "missing"]


class SourceReference(BaseModel):
    file: str
    location: str
    excerpt: str = ""


class SpecAttributes(BaseModel):
    brand: str | None = None
    model: str | None = None
    cpu: str | None = None
    ram_gb: int | None = None
    storage_gb: int | None = None
    screen_inches: float | None = None
    poe_watts: int | None = None
    warranty_years: int | None = None
    support_sla: str | None = None
    other: dict[str, str] = Field(default_factory=dict)


class RawClaimLine(BaseModel):
    vendor_line_ref: str | None = None
    raw_description: str
    category_hint: str | None = None
    raw_quoted_rate: Decimal | None = None
    raw_currency: str = "INR"
    raw_billing_basis: str = "Per Unit"
    pack_size: int = 1
    term_years: int | None = None
    raw_qty: Decimal | None = None
    gst_included: bool | None = None
    gst_rate: Decimal | None = None
    is_bundled_foc: bool = False
    specs: SpecAttributes = Field(default_factory=SpecAttributes)
    source: SourceReference
    confidence: ConfidenceLevel = "verified"
    assumption: str | None = None


class CommercialTerms(BaseModel):
    currency: str = "INR"
    quote_date: str | None = None
    valid_until: str | None = None
    expired: bool = False
    gst_included: bool | None = None
    gst_rate: Decimal = Decimal("0.18")
    freight_pct: Decimal | None = None
    freight_flat_inr: Decimal | None = None
    volume_discount_pct: Decimal = Decimal("0")
    volume_discount_excludes: list[str] = Field(default_factory=list)
    payment_terms: str | None = None
    delivery_lead_time: str | None = None
    source: SourceReference | None = None


class QuestionnaireAnswer(BaseModel):
    question_id: str
    question: str
    status: Literal["Pass", "Fail", "Partial", "Missing"]
    evidence: str = ""
    source: SourceReference | None = None


class VendorExtraction(BaseModel):
    vendor_id: str
    vendor_name: str
    commercial_terms: CommercialTerms
    lines: list[RawClaimLine] = Field(default_factory=list)
    questionnaire: list[QuestionnaireAnswer] = Field(default_factory=list)
    overall_eligible: bool = True
    warnings: list[str] = Field(default_factory=list)


class NormalisedLine(BaseModel):
    rfx_line_id: str
    rfx_description: str
    rfx_qty: int
    quoted: bool
    match_type: MatchType
    match_confidence: float = 1.0
    match_reason: str | None = None
    buyer_confirmed_equivalent: bool = False
    normalized_unit_inr_ex_gst: Decimal | None = None
    normalized_line_total_inr_ex_gst: Decimal | None = None
    normalized_line_total_inr_incl_gst: Decimal | None = None
    confidence: ConfidenceLevel = "verified"
    assumptions: list[str] = Field(default_factory=list)
    needs_clarification: bool = False
    clarification_draft: str | None = None
    raw_claim: RawClaimLine | None = None
