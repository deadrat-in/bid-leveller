"""API routes for comparison matrix, vendor upload, equivalent confirmation, and export."""

from __future__ import annotations

import json
import os
import tempfile
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel

from app.api.guardrails import require_llm_access
from app.services.analyst import export_sql_to_csv, run_analyst
from app.services.pipeline import ProcessedVendor, process_vendor
from app.services.rfx_copilot import RfxDraft, draft_rfx_from_prompt, generate_outbox_emls
from app.services.store import build_duckdb

router = APIRouter(prefix="/api", tags=["bids"])

VENDOR_DIRS = {
    "V1": ("V1_ApexGrid_Systems", "ApexGrid Enterprise Systems Pvt Ltd"),
    "V2": ("V2_ZenithCompute_Global", "ZenithCompute Global Inc."),
    "V3": ("V3_NexWave_Solutions", "NexWave Office Solutions India Pvt Ltd"),
    "V4": ("V4_MetroTech_Distributors", "MetroTech Distributors"),
    "V5_HOLDOUT": ("V5_Pinnacle_InfraTech_HOLDOUT", "Pinnacle InfraTech Pvt Ltd"),
}

_STATE: dict[str, object] = {"rfx": None, "vendors": []}


def _dataset_root() -> Path:
    container_path = Path("/dataset/synthetic")
    if container_path.exists():
        return container_path
    return Path(__file__).resolve().parents[3] / "dataset" / "synthetic"


def _db_path() -> Path:
    return Path(os.getenv("LLM_CACHE_DIR", "/app/.cache/llm")).parent / "bids.duckdb"


def _ensure_loaded() -> tuple[dict, list[ProcessedVendor]]:
    if _STATE["rfx"] is not None and _STATE["vendors"]:
        return _STATE["rfx"], _STATE["vendors"]  # type: ignore[return-value]

    root = _dataset_root()
    rfx_spec = json.loads((root / "rfx" / "rfx_specification.json").read_text())
    vendors: list[ProcessedVendor] = []
    for vid, (folder, hint) in VENDOR_DIRS.items():
        pv = process_vendor(
            vendor_id=vid,
            vendor_name_hint=hint,
            vendor_dir=root / "vendor_replies" / folder,
            rfx_spec=rfx_spec,
            parser_backend=os.getenv("PARSER_BACKEND", "pdfplumber"),
            use_cache=True,
        )
        vendors.append(pv)

    build_duckdb(vendors, rfx_spec, _db_path())
    _STATE["rfx"] = rfx_spec
    _STATE["vendors"] = vendors
    return rfx_spec, vendors


@router.get("/comparison")
def get_comparison() -> dict:
    rfx_spec, vendors = _ensure_loaded()
    return {
        "rfx": rfx_spec,
        "fx_rates": {
            "INR": 1.0,
            "USD": float(os.getenv("FX_USD_TO_INR", "84.50")),
            "EUR": float(os.getenv("FX_EUR_TO_INR", "91.20")),
            "rate_date": os.getenv("FX_RATE_DATE", "2026-12-03"),
        },
        "vendors": [v.model_dump(mode="json") for v in vendors],
    }


class ConfirmEquivalentRequest(BaseModel):
    vendor_id: str
    rfx_line_id: str
    confirmed: bool


@router.post("/vendors/confirm-equivalent")
def confirm_equivalent(req: ConfirmEquivalentRequest) -> dict:
    rfx_spec, vendors = _ensure_loaded()
    for v in vendors:
        if v.vendor_id == req.vendor_id:
            for ln in v.lines:
                if ln.rfx_line_id == req.rfx_line_id:
                    ln.buyer_confirmed_equivalent = req.confirmed
                    build_duckdb(vendors, rfx_spec, _db_path())
                    return {"status": "ok", "confirmed": req.confirmed}
    raise HTTPException(status_code=404, detail="Vendor or line not found")


@router.post("/vendors/upload", dependencies=[Depends(require_llm_access)])
async def upload_vendor_quote(
    vendor_id: Annotated[str, Form(...)],
    vendor_name: Annotated[str, Form(...)],
    file: Annotated[UploadFile, File(...)],
) -> dict:
    rfx_spec, vendors = _ensure_loaded()
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename")

    with tempfile.TemporaryDirectory() as tmpdir:
        dest = Path(tmpdir) / file.filename
        dest.write_bytes(await file.read())
        pv = process_vendor(
            vendor_id=vendor_id,
            vendor_name_hint=vendor_name,
            vendor_dir=Path(tmpdir),
            rfx_spec=rfx_spec,
            parser_backend=os.getenv("PARSER_BACKEND", "pdfplumber"),
            use_cache=True,
        )

    vendors = [v for v in vendors if v.vendor_id != vendor_id] + [pv]
    _STATE["vendors"] = vendors
    build_duckdb(vendors, rfx_spec, _db_path())
    return pv.model_dump(mode="json")


class AnalystQuestionRequest(BaseModel):
    question: str


@router.post("/analyst/query", dependencies=[Depends(require_llm_access)])
def analyst_query(req: AnalystQuestionRequest) -> dict:
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    _ensure_loaded()
    result = run_analyst(req.question.strip(), _db_path())
    return result.model_dump(mode="json")


class AnalystExportRequest(BaseModel):
    sql: str


@router.post("/analyst/export")
def analyst_export(req: AnalystExportRequest) -> Response:
    _ensure_loaded()
    try:
        csv_text, _ = export_sql_to_csv(req.sql, _db_path())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="bid_leveller_export.csv"'},
    )


class RfxDraftRequest(BaseModel):
    prompt: str
    existing: RfxDraft | None = None


@router.post("/rfx/draft", dependencies=[Depends(require_llm_access)])
def rfx_draft(req: RfxDraftRequest) -> dict:
    if not req.prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt cannot be empty")
    draft = draft_rfx_from_prompt(req.prompt, req.existing)
    return draft.model_dump(mode="json")


class RfxSendRequest(BaseModel):
    draft: RfxDraft
    vendor_emails: list[str]


@router.post("/rfx/send")
def rfx_send(req: RfxSendRequest) -> dict:
    if not req.vendor_emails:
        raise HTTPException(status_code=400, detail="Provide at least one vendor email")
    outbox_dir = Path(os.getenv("LLM_CACHE_DIR", "/app/.cache/llm")).parent / "outbox"
    files = generate_outbox_emls(req.draft, req.vendor_emails, outbox_dir)
    return {"count": len(files), "outbox_dir": str(outbox_dir), "files": files}
