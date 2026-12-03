"""Pass 2: Deterministic Decimal normalisation for packs, terms, FX, tax, and coverage."""

from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal

from app.models.bid import CommercialTerms, ConfidenceLevel, MatchType, NormalisedLine, RawClaimLine

DEFAULT_FX_RATES: dict[str, Decimal] = {
    "INR": Decimal("1.0"),
    "USD": Decimal("84.50"),
    "EUR": Decimal("91.20"),
}

TWO_DP = Decimal("0.01")


def _q2(val: Decimal) -> Decimal:
    return val.quantize(TWO_DP, rounding=ROUND_HALF_UP)


def normalise_claim_to_rfx_line(
    *,
    rfx_line_id: str,
    rfx_description: str,
    rfx_qty: int,
    rfx_term_years: int | None,
    rfx_category: str,
    claim: RawClaimLine | None,
    terms: CommercialTerms,
    match_type: MatchType,
    match_confidence: float = 1.0,
    match_reason: str | None = None,
    fx_rates: dict[str, Decimal] | None = None,
) -> NormalisedLine:
    """Deterministically convert a Pass 1 verbatim claim into normalised INR ex-GST."""
    if claim is None or match_type == "missing":
        return NormalisedLine(
            rfx_line_id=rfx_line_id,
            rfx_description=rfx_description,
            rfx_qty=rfx_qty,
            quoted=False,
            match_type="missing",
            match_confidence=0.0,
            match_reason="Line not quoted by vendor",
            confidence="needs_review",
            needs_clarification=True,
            clarification_draft=(
                f"Please confirm whether you can quote for {rfx_line_id} "
                f"({rfx_description}, qty {rfx_qty})."
            ),
        )

    rates = fx_rates or DEFAULT_FX_RATES
    assumptions: list[str] = []
    if claim.assumption:
        assumptions.append(claim.assumption)
    confidence: ConfidenceLevel = claim.confidence

    if claim.is_bundled_foc:
        return NormalisedLine(
            rfx_line_id=rfx_line_id,
            rfx_description=rfx_description,
            rfx_qty=rfx_qty,
            quoted=True,
            match_type=match_type,
            match_confidence=match_confidence,
            match_reason=match_reason,
            normalized_unit_inr_ex_gst=Decimal("0.00"),
            normalized_line_total_inr_ex_gst=Decimal("0.00"),
            normalized_line_total_inr_incl_gst=Decimal("0.00"),
            confidence=confidence,
            assumptions=assumptions + ["Bundled FOC with primary hardware"],
            raw_claim=claim,
        )

    if claim.raw_quoted_rate is None:
        return NormalisedLine(
            rfx_line_id=rfx_line_id,
            rfx_description=rfx_description,
            rfx_qty=rfx_qty,
            quoted=True,
            match_type=match_type,
            match_confidence=match_confidence,
            match_reason=match_reason,
            confidence="needs_review",
            assumptions=assumptions,
            needs_clarification=True,
            clarification_draft=(
                f"Rate could not be read for {rfx_line_id}. Please confirm unit price."
            ),
            raw_claim=claim,
        )

    unit_rate = claim.raw_quoted_rate

    # 1. Pack size normalisation
    if claim.pack_size and claim.pack_size > 1:
        unit_rate = unit_rate / Decimal(claim.pack_size)
        assumptions.append(f"Divided pack rate by {claim.pack_size} ({claim.raw_billing_basis})")

    # 2. Term normalisation (e.g. 1-year licence scaled to 3-year RFx term)
    if rfx_term_years and claim.term_years and claim.term_years != rfx_term_years:
        factor = Decimal(rfx_term_years) / Decimal(claim.term_years)
        unit_rate = unit_rate * factor
        assumptions.append(
            f"Scaled {claim.term_years}-yr licence rate x{factor} "
            f"to match {rfx_term_years}-yr RFx term"
        )
        if confidence == "verified":
            confidence = "assumed"

    # 3. Currency conversion
    currency = (claim.raw_currency or terms.currency or "INR").upper()
    if currency not in rates:
        return NormalisedLine(
            rfx_line_id=rfx_line_id,
            rfx_description=rfx_description,
            rfx_qty=rfx_qty,
            quoted=True,
            match_type=match_type,
            match_confidence=match_confidence,
            match_reason=match_reason,
            confidence="needs_review",
            assumptions=assumptions + [f"Unknown currency {currency}"],
            needs_clarification=True,
            clarification_draft=f"Please confirm FX basis for {currency} on {rfx_line_id}.",
            raw_claim=claim,
        )
    fx = rates[currency]
    if currency != "INR":
        unit_rate = unit_rate * fx
        assumptions.append(f"Converted {currency} to INR at {fx}")

    # 4. Tax normalisation (strip GST if quoted inclusive)
    gst_incl = claim.gst_included if claim.gst_included is not None else terms.gst_included
    gst_rate = claim.gst_rate if claim.gst_rate is not None else terms.gst_rate
    if gst_rate > Decimal("1"):
        gst_rate = gst_rate / Decimal("100")
    if gst_incl:
        unit_rate = unit_rate / (Decimal("1") + gst_rate)
        assumptions.append(f"Stripped {gst_rate * 100:.0f}% GST from inclusive quote")

    # 5. Volume discount (normalise 6.5 -> 0.065 if given as percentage; skip excluded lines)
    disc_pct = terms.volume_discount_pct
    if disc_pct > Decimal("1"):
        disc_pct = disc_pct / Decimal("100")
    cat_lower = rfx_category.lower()
    lid_lower = rfx_line_id.lower()
    excl_text = " ".join(terms.volume_discount_excludes).lower()
    excluded = (
        any(ex.lower() in cat_lower for ex in terms.volume_discount_excludes)
        or lid_lower in excl_text
        or ("non-asterisk" in excl_text and "*" not in claim.raw_description)
    )
    if disc_pct > Decimal("0") and not excluded:
        unit_rate = unit_rate * (Decimal("1") - disc_pct)
        assumptions.append(f"Applied {disc_pct * 100:.1f}% volume discount")

    unit_ex_gst = _q2(unit_rate)
    line_ex_gst = _q2(unit_ex_gst * Decimal(rfx_qty))
    line_incl_gst = _q2(line_ex_gst * (Decimal("1") + gst_rate))

    needs_clarification = (
        confidence == "needs_review" or match_type in ("equivalent", "not_comparable")
    )
    clarification = None
    if match_type == "not_comparable":
        clarification = (
            f"Quoted spec for {rfx_line_id} appears lower than RFx requirement "
            f"({match_reason or 'spec mismatch'}). Please confirm compliance or requote."
        )
    elif match_type == "equivalent":
        clarification = (
            f"Proposed equivalent for {rfx_line_id} ({match_reason or 'alternate model'}). "
            "Buyer confirmation required before like-for-like inclusion."
        )

    return NormalisedLine(
        rfx_line_id=rfx_line_id,
        rfx_description=rfx_description,
        rfx_qty=rfx_qty,
        quoted=True,
        match_type=match_type,
        match_confidence=match_confidence,
        match_reason=match_reason,
        normalized_unit_inr_ex_gst=unit_ex_gst,
        normalized_line_total_inr_ex_gst=line_ex_gst,
        normalized_line_total_inr_incl_gst=line_incl_gst,
        confidence=confidence,
        assumptions=assumptions,
        needs_clarification=needs_clarification,
        clarification_draft=clarification,
        raw_claim=claim,
    )
