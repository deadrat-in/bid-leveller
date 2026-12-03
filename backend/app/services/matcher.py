"""Spec-aware line matching: RapidFuzz candidates + LLM spec equivalence check."""

from __future__ import annotations

import re

from pydantic import BaseModel, Field
from rapidfuzz import fuzz

from app.models.bid import MatchType, RawClaimLine
from app.services.llm import extract_structured


class LineMatchDecision(BaseModel):
    claim_index: int
    rfx_line_id: str | None
    match_type: MatchType
    match_confidence: float = 0.9
    match_reason: str = ""


class VendorMatchBatch(BaseModel):
    decisions: list[LineMatchDecision] = Field(default_factory=list)


MATCH_SYSTEM_PROMPT = """You are a procurement specification matching engine.
For each vendor line claim (identified by claim_index), match it to the best RFx line_id
from the provided RFx lines (or null if unmatched).
Classify match_type strictly:
- "exact": meets or exceeds all core hardware/software specs (CPU class, RAM, storage,
  screen size/panel, PoE wattage, warranty). Note: if only the licence billing term
  (e.g. 1-yr vs 3-yr) differs for the exact same software edition, still classify "exact"
  because Pass 2 normalises term length.
- "equivalent": different brand/platform (e.g. AMD Ryzen 7 Pro vs Intel Core i7) that meets
  or exceeds functional specs. State the exact reason.
- "not_comparable": lower spec than asked (e.g. 8GB RAM when 16GB asked, Core i3 when i5
  asked, 21.5" TN when 27" IPS asked, 370W PoE when 740W asked). State the exact shortfall.
Never silently treat a lower spec as "exact" or "equivalent".
"""


def _extract_rfx_id(text: str | None) -> str | None:
    if not text:
        return None
    m = re.search(r"RFX-\d{2}", text.upper())
    return m.group(0) if m else None


def match_claims_to_rfx(
    *,
    vendor_id: str,
    rfx_lines: list[dict],
    claims: list[RawClaimLine],
    use_cache: bool = True,
) -> dict[str, tuple[RawClaimLine, LineMatchDecision]]:
    """Match a vendor's claims to RFx lines, returning rfx_line_id -> (claim, decision)."""
    if not claims:
        return {}

    rfx_by_id = {line["line_id"]: line for line in rfx_lines}
    explicit_map: dict[int, str] = {}
    candidates_text: list[str] = []

    for idx, claim in enumerate(claims):
        explicit_id = _extract_rfx_id(claim.vendor_line_ref) or _extract_rfx_id(
            claim.raw_description
        )
        if explicit_id and explicit_id in rfx_by_id:
            explicit_map[idx] = explicit_id
            top = [rfx_by_id[explicit_id]]
        else:
            top = sorted(
                rfx_lines,
                key=lambda line: fuzz.token_set_ratio(
                    f"{line['item']} {line['spec']}", claim.raw_description
                ),
                reverse=True,
            )[:3]

        cand_str = "; ".join(
            f"{c['line_id']}: {c['item']} ({c['spec']})" for c in top
        )
        specs_str = claim.specs.model_dump_json(exclude_none=True)
        candidates_text.append(
            f"[{idx}] ref={claim.vendor_line_ref!r} desc={claim.raw_description!r} "
            f"specs={specs_str} | candidates: {cand_str}"
        )

    user_prompt = (
        f"Vendor: {vendor_id}\nMatch each claim_index to one of its candidate rfx_line_ids "
        "(when only 1 candidate is listed, you MUST use that rfx_line_id):\n\n"
        + "\n".join(candidates_text)
    )

    batch = extract_structured(
        system_prompt=MATCH_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_model=VendorMatchBatch,
        model_env="EXTRACTION_MODEL",
        use_cache=use_cache,
    )

    matched: dict[str, tuple[RawClaimLine, LineMatchDecision]] = {}
    for dec in batch.decisions:
        if not (0 <= dec.claim_index < len(claims)):
            continue
        # Enforce deterministic RFx ID when explicitly present in vendor_line_ref/description
        target_id = explicit_map.get(dec.claim_index, dec.rfx_line_id)
        if target_id and target_id in rfx_by_id:
            dec.rfx_line_id = target_id
            claim = claims[dec.claim_index]
            prev = matched.get(target_id)
            if prev is None or dec.match_confidence > prev[1].match_confidence:
                matched[target_id] = (claim, dec)

    # Ensure any explicit_map claim omitted by the LLM is still included
    for idx, target_id in explicit_map.items():
        if target_id not in matched:
            matched[target_id] = (
                claims[idx],
                LineMatchDecision(
                    claim_index=idx,
                    rfx_line_id=target_id,
                    match_type="exact",
                    match_confidence=0.85,
                    match_reason="Matched by explicit RFx line reference",
                ),
            )

    return matched
