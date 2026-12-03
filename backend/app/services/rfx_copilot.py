"""Thin RFx Co-pilot: chat prompt -> structured RFx draft -> .eml outbox files."""

from __future__ import annotations

from email.message import EmailMessage
from pathlib import Path

from pydantic import BaseModel, Field

from app.services.llm import extract_structured


class RfxDraftLine(BaseModel):
    line_id: str
    category: str
    item: str
    spec: str
    qty: int = 1
    uom: str = "unit"
    target_inr: float = 0.0


class RfxDraftQuestion(BaseModel):
    q_id: str
    question: str
    mandatory: bool = True
    expected: str = "Yes"


class RfxDraft(BaseModel):
    rfx_id: str = "RFX-2026-ITHW-NEW"
    title: str
    delivery_location: str = "Bengaluru & Chennai Campuses (DDP Site)"
    base_currency: str = "INR"
    payment_terms: str = "Net-45"
    submission_deadline: str = "2026-12-15"
    lines: list[RfxDraftLine] = Field(default_factory=list)
    mandatory_questionnaire: list[RfxDraftQuestion] = Field(default_factory=list)


COPILOT_SYSTEM_PROMPT = """You are Bid Leveller's RFx Co-pilot.
Convert the buyer's plain-language procurement request (and optional existing draft)
into a clean, structured RFx specification with:
- Clear line_ids (RFX-01, RFX-02, ...), category, item, detailed technical spec, qty, uom,
  and realistic target_inr unit price estimate.
- Mandatory supplier compliance questionnaire items (Q1..Q5, e.g. OEM authorisation,
  ISO 9001/27001, NBD onsite SLA, minimum warranty, payment terms).
Keep specs crisp and measurable so vendor quotes can be compared like-for-like.
"""


def draft_rfx_from_prompt(prompt: str, existing: RfxDraft | None = None) -> RfxDraft:
    user_content = f"Buyer request:\n{prompt.strip()}"
    if existing:
        user_content += f"\n\nExisting draft to refine:\n{existing.model_dump_json(indent=2)}"
    return extract_structured(
        system_prompt=COPILOT_SYSTEM_PROMPT,
        user_prompt=user_content,
        response_model=RfxDraft,
        model_env="EXTRACTION_MODEL",
        use_cache=True,
    )


def generate_outbox_emls(
    draft: RfxDraft,
    vendor_emails: list[str],
    outbox_dir: Path,
) -> list[dict[str, str]]:
    outbox_dir.mkdir(parents=True, exist_ok=True)
    generated: list[dict[str, str]] = []

    line_rows = [
        f"  - {ln.line_id} | {ln.category} | {ln.item} ({ln.spec}) | Qty: {ln.qty} {ln.uom}"
        for ln in draft.lines
    ]
    qa_rows = [
        f"  - {q.q_id} [{'MANDATORY' if q.mandatory else 'OPTIONAL'}]: "
        f"{q.question} (Expected: {q.expected})"
        for q in draft.mandatory_questionnaire
    ]

    body = (
        f"Dear Supplier,\n\n"
        f"You are invited to submit a commercial & technical quote for:\n"
        f"  RFx ID: {draft.rfx_id}\n"
        f"  Title: {draft.title}\n"
        f"  Delivery Location: {draft.delivery_location}\n"
        f"  Base Currency: {draft.base_currency} | Payment Terms: {draft.payment_terms}\n"
        f"  Submission Deadline: {draft.submission_deadline}\n\n"
        f"Line Items ({len(draft.lines)}):\n"
        + "\n".join(line_rows)
        + "\n\nSupplier Questionnaire:\n"
        + "\n".join(qa_rows)
        + "\n\nNote: You may reply in your preferred format (Excel, PDF, Word, or email), "
        "stating GST treatment, freight, warranty, and quote validity explicitly.\n\n"
        "Regards,\nProcurement Team (via Bid Leveller)\n"
    )

    for idx, addr in enumerate(vendor_emails, start=1):
        clean_addr = addr.strip()
        if not clean_addr:
            continue
        msg = EmailMessage()
        msg["From"] = "procurement@synthetic-buyer.example"
        msg["To"] = clean_addr
        msg["Subject"] = f"[{draft.rfx_id}] Request for Quotation: {draft.title}"
        msg.set_content(body)

        safe_name = clean_addr.split("@")[0].replace(".", "_").replace("+", "_")
        filename = f"{draft.rfx_id}_{idx:02d}_{safe_name}.eml"
        out_path = outbox_dir / filename
        raw_eml = msg.as_string()
        out_path.write_text(raw_eml)
        generated.append(
            {
                "filename": filename,
                "to": clean_addr,
                "subject": str(msg["Subject"]),
                "content": raw_eml,
            }
        )

    return generated
