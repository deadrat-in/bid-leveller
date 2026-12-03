from decimal import Decimal

from app.models.bid import CommercialTerms, RawClaimLine, SourceReference
from app.services.normaliser import normalise_claim_to_rfx_line


def _src() -> SourceReference:
    return SourceReference(file="quote.xlsx", location="Sheet1!F5", excerpt="1000")


def test_pack_of_10_normalisation() -> None:
    claim = RawClaimLine(
        raw_description="Cat6A Patch Cord 2m (Pack of 10)",
        raw_quoted_rate=Decimal("2500"),
        raw_currency="INR",
        raw_billing_basis="Per Pack of 10",
        pack_size=10,
        source=_src(),
    )
    res = normalise_claim_to_rfx_line(
        rfx_line_id="RFX-25",
        rfx_description="Cat6A Patch Cord",
        rfx_qty=100,
        rfx_term_years=None,
        rfx_category="Accessories",
        claim=claim,
        terms=CommercialTerms(),
        match_type="exact",
    )
    assert res.normalized_unit_inr_ex_gst == Decimal("250.00")
    assert res.normalized_line_total_inr_ex_gst == Decimal("25000.00")


def test_usd_plus_footnote_discount_excludes_software() -> None:
    terms = CommercialTerms(
        currency="USD",
        volume_discount_pct=Decimal("0.065"),
        volume_discount_excludes=["software", "licences"],
    )
    hw_claim = RawClaimLine(
        raw_description="Switch",
        raw_quoted_rate=Decimal("1000"),
        raw_currency="USD",
        source=_src(),
    )
    sw_claim = RawClaimLine(
        raw_description="OS Licence 3yr",
        raw_quoted_rate=Decimal("100"),
        raw_currency="USD",
        term_years=3,
        source=_src(),
    )
    hw = normalise_claim_to_rfx_line(
        rfx_line_id="RFX-10",
        rfx_description="Switch",
        rfx_qty=2,
        rfx_term_years=None,
        rfx_category="Networking",
        claim=hw_claim,
        terms=terms,
        match_type="exact",
    )
    sw = normalise_claim_to_rfx_line(
        rfx_line_id="RFX-28",
        rfx_description="Licence",
        rfx_qty=2,
        rfx_term_years=3,
        rfx_category="Software Licences",
        claim=sw_claim,
        terms=terms,
        match_type="exact",
    )
    # 1000 * 84.50 * (1 - 0.065) = 79007.50
    assert hw.normalized_unit_inr_ex_gst == Decimal("79007.50")
    # 100 * 84.50 = 8450.00 (discount excluded)
    assert sw.normalized_unit_inr_ex_gst == Decimal("8450.00")


def test_gst_inclusive_stripping_and_1yr_to_3yr_licence() -> None:
    claim = RawClaimLine(
        raw_description="Endpoint Security 1yr",
        raw_quoted_rate=Decimal("1180"),
        raw_currency="INR",
        term_years=1,
        gst_included=True,
        gst_rate=Decimal("0.18"),
        source=_src(),
    )
    res = normalise_claim_to_rfx_line(
        rfx_line_id="RFX-29",
        rfx_description="Endpoint Security 3yr",
        rfx_qty=10,
        rfx_term_years=3,
        rfx_category="Software",
        claim=claim,
        terms=CommercialTerms(),
        match_type="exact",
    )
    # (1180 * 3) / 1.18 = 3000.00
    assert res.normalized_unit_inr_ex_gst == Decimal("3000.00")
    assert res.confidence == "assumed"


def test_percentage_discount_greater_than_one_normalised() -> None:
    terms = CommercialTerms(currency="INR", volume_discount_pct=Decimal("6.5"))
    claim = RawClaimLine(raw_description="Laptop*", raw_quoted_rate=Decimal("1000"), source=_src())
    res = normalise_claim_to_rfx_line(
        rfx_line_id="RFX-01",
        rfx_description="Laptop",
        rfx_qty=1,
        rfx_term_years=None,
        rfx_category="Laptops",
        claim=claim,
        terms=terms,
        match_type="exact",
    )
    assert res.normalized_unit_inr_ex_gst == Decimal("935.00")
