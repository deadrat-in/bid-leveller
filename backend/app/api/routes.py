"""API routes for comparison matrix, vendor upload, equivalent confirmation, and export."""

from __future__ import annotations

import copy
import json
import os
import shutil
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response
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

SAMPLE_PROJECT_ID = "PRJ-2026-IT"
SAMPLE_RFX_ID = "RFX-2026-ITHW-042"

_STATE: dict[str, object] = {
    "projects": {},
    "active_project_id": None,
    "active_rfx_id": None,
}


def _dataset_root() -> Path:
    container_path = Path("/dataset/synthetic")
    if container_path.exists():
        return container_path
    return Path(__file__).resolve().parents[3] / "dataset" / "synthetic"


def _db_path() -> Path:
    return Path(os.getenv("LLM_CACHE_DIR", "/app/.cache/llm")).parent / "bids.duckdb"


def _uploads_dir() -> Path:
    return Path(os.getenv("LLM_CACHE_DIR", "/app/.cache/llm")).parent / "uploads"


def _fx_rates() -> dict:
    return {
        "INR": 1.0,
        "USD": float(os.getenv("FX_USD_TO_INR", "84.50")),
        "EUR": float(os.getenv("FX_EUR_TO_INR", "91.20")),
        "rate_date": os.getenv("FX_RATE_DATE", "2026-12-03"),
    }


def _comparison_payload(rfx_spec: dict, vendors: list[ProcessedVendor]) -> dict:
    return {
        "rfx": rfx_spec,
        "fx_rates": _fx_rates(),
        "vendors": [v.model_dump(mode="json") for v in vendors],
    }


def _load_sample_workspace() -> tuple[dict, list[ProcessedVendor]]:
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

    projects: dict = _STATE["projects"]  # type: ignore[assignment]
    projects.clear()
    sample_rfx_id = rfx_spec.get("rfx_id", SAMPLE_RFX_ID)

    campus_configs = [
        (
            SAMPLE_PROJECT_ID,
            "Bengaluru Campus IT Refresh",
            "Synthetic sample project for Bengaluru campus hardware procurement.",
            sample_rfx_id,
            rfx_spec.get("title", "Q4 Corporate IT Infrastructure Refresh & Office Expansion"),
            rfx_spec.get("delivery_location", "Bengaluru Campus (DDP Site)"),
        ),
        (
            "PRJ-2026-MUM",
            "Mumbai Campus IT Refresh",
            "Synthetic sample project for Mumbai BKC campus hardware procurement.",
            "RFX-2026-MUM-042",
            "Mumbai BKC IT Infrastructure Refresh & Expansion",
            "Mumbai BKC Campus (DDP Site)",
        ),
        (
            "PRJ-2026-CHN",
            "Chennai Campus IT Refresh",
            "Synthetic sample project for Chennai OMR campus hardware procurement.",
            "RFX-2026-CHN-042",
            "Chennai OMR IT Infrastructure Refresh & Expansion",
            "Chennai OMR Campus (DDP Site)",
        ),
    ]

    for pid, pname, pdesc, rid, rtitle, rloc in campus_configs:
        campus_rfx = copy.deepcopy(rfx_spec)
        campus_rfx["rfx_id"] = rid
        campus_rfx["title"] = rtitle
        campus_rfx["delivery_location"] = rloc
        campus_vendors = [v.model_copy(deep=True) for v in vendors]
        projects[pid] = {
            "project_id": pid,
            "name": pname,
            "description": pdesc,
            "is_sample": True,
            "rfxs": {
                rid: {
                    "rfx": campus_rfx,
                    "vendors": campus_vendors,
                }
            },
        }

    _STATE["active_project_id"] = SAMPLE_PROJECT_ID
    _STATE["active_rfx_id"] = sample_rfx_id
    build_duckdb(vendors, rfx_spec, _db_path())
    return rfx_spec, vendors


def _ensure_projects_loaded() -> dict[str, dict]:
    projects: dict[str, dict] = _STATE["projects"]  # type: ignore[assignment]
    if not projects:
        _load_sample_workspace()
    return projects


def _get_active_entry() -> tuple[dict, dict]:
    projects = _ensure_projects_loaded()
    pid = _STATE["active_project_id"] or SAMPLE_PROJECT_ID
    if pid not in projects or not projects[pid]["rfxs"]:
        pid = next(
            (k for k, p in projects.items() if p["rfxs"]),
            None,
        )
        if pid is None:
            raise HTTPException(status_code=400, detail="No active RFx available")
        _STATE["active_project_id"] = pid
    project = projects[pid]
    rfxs: dict[str, dict] = project["rfxs"]
    rid = _STATE["active_rfx_id"]
    if not rid or rid not in rfxs:
        rid = next(iter(rfxs))
        _STATE["active_rfx_id"] = rid
    return project, rfxs[rid]


def _ensure_loaded() -> tuple[dict, list[ProcessedVendor]]:
    _, entry = _get_active_entry()
    return entry["rfx"], entry["vendors"]


def _serialize_project(project: dict) -> dict:
    rfx_list = []
    for rfx_id, entry in project["rfxs"].items():
        rfx = entry["rfx"]
        vendors: list[ProcessedVendor] = entry["vendors"]
        rfx_list.append(
            {
                "rfx_id": rfx_id,
                "title": rfx.get("title", rfx_id),
                "delivery_location": rfx.get("delivery_location", ""),
                "line_count": len(rfx.get("lines", [])),
                "vendor_count": len(vendors),
                "is_sample": rfx_id == SAMPLE_RFX_ID,
            }
        )
    return {
        "project_id": project["project_id"],
        "name": project["name"],
        "description": project.get("description", ""),
        "is_sample": bool(project.get("is_sample", False)),
        "rfxs": rfx_list,
    }


@router.get("/projects")
def list_projects() -> dict:
    projects = _ensure_projects_loaded()
    return {
        "active_project_id": _STATE["active_project_id"],
        "active_rfx_id": _STATE["active_rfx_id"],
        "projects": [_serialize_project(p) for p in projects.values()],
    }


class CreateProjectRequest(BaseModel):
    name: str
    description: str = ""


@router.post("/projects")
def create_project(req: CreateProjectRequest) -> dict:
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Project name cannot be empty")
    projects = _ensure_projects_loaded()
    idx = len(projects) + 1
    project_id = f"PRJ-2026-{idx:02d}"
    while project_id in projects:
        idx += 1
        project_id = f"PRJ-2026-{idx:02d}"

    projects[project_id] = {
        "project_id": project_id,
        "name": name,
        "description": req.description.strip(),
        "is_sample": False,
        "rfxs": {},
    }
    return _serialize_project(projects[project_id])


@router.post("/projects/{project_id}/rfxs/{rfx_id}/select")
def select_project_rfx(project_id: str, rfx_id: str) -> dict:
    projects = _ensure_projects_loaded()
    project = projects.get(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    entry = project["rfxs"].get(rfx_id)
    if not entry:
        raise HTTPException(status_code=404, detail="RFx not found in project")
    _STATE["active_project_id"] = project_id
    _STATE["active_rfx_id"] = rfx_id
    build_duckdb(entry["vendors"], entry["rfx"], _db_path())
    return _comparison_payload(entry["rfx"], entry["vendors"])


@router.get("/comparison")
def get_comparison() -> dict:
    rfx_spec, vendors = _ensure_loaded()
    return _comparison_payload(rfx_spec, vendors)


@router.post("/workspace/clear-vendors")
def clear_vendors() -> dict:
    _, entry = _get_active_entry()
    entry["vendors"] = []
    build_duckdb([], entry["rfx"], _db_path())
    return _comparison_payload(entry["rfx"], [])


@router.post("/workspace/reset-sample")
def reset_sample_workspace() -> dict:
    rfx_spec, vendors = _load_sample_workspace()
    return _comparison_payload(rfx_spec, vendors)


@router.delete("/vendors/{vendor_id}")
def delete_vendor(vendor_id: str) -> dict:
    _, entry = _get_active_entry()
    vendors: list[ProcessedVendor] = entry["vendors"]
    remaining = [v for v in vendors if v.vendor_id != vendor_id]
    if len(remaining) == len(vendors):
        raise HTTPException(status_code=404, detail="Vendor not found")
    entry["vendors"] = remaining
    build_duckdb(remaining, entry["rfx"], _db_path())
    return _comparison_payload(entry["rfx"], remaining)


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
    file: Annotated[UploadFile | None, File()] = None,
    files: Annotated[list[UploadFile] | None, File()] = None,
) -> dict:
    project, entry = _get_active_entry()
    rfx_spec = entry["rfx"]
    target_pid = project["project_id"]
    target_rid = rfx_spec.get("rfx_id")
    vendors: list[ProcessedVendor] = entry["vendors"]

    incoming = [f for f in (files or []) if f.filename]
    if file and file.filename:
        incoming.append(file)
    if not incoming:
        raise HTTPException(status_code=400, detail="Missing upload file(s)")

    safe_vid = Path(vendor_id).name
    vendor_dir = _uploads_dir() / target_pid / str(target_rid) / safe_vid
    if vendor_dir.exists():
        shutil.rmtree(vendor_dir)
    vendor_dir.mkdir(parents=True, exist_ok=True)
    for uf in incoming:
        safe_fname = Path(uf.filename or "upload").name
        dest = vendor_dir / safe_fname
        dest.write_bytes(await uf.read())

    pv = process_vendor(
        vendor_id=vendor_id,
        vendor_name_hint=vendor_name,
        vendor_dir=vendor_dir,
        rfx_spec=rfx_spec,
        parser_backend=os.getenv("PARSER_BACKEND", "pdfplumber"),
        use_cache=True,
    )

    vendors = [v for v in vendors if v.vendor_id != vendor_id] + [pv]
    entry["vendors"] = vendors
    if (
        _STATE["active_project_id"] == target_pid
        and _STATE["active_rfx_id"] == target_rid
    ):
        build_duckdb(vendors, rfx_spec, _db_path())
    return pv.model_dump(mode="json")


@router.get("/vendors/{vendor_id}/files/{filename}")
def get_vendor_file(vendor_id: str, filename: str) -> FileResponse:
    project, entry = _get_active_entry()
    vendors: list[ProcessedVendor] = entry["vendors"]
    vendor = next((v for v in vendors if v.vendor_id == vendor_id), None)
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")

    safe_name = Path(filename).name
    if safe_name != filename or not any(f.filename == safe_name for f in vendor.source_files):
        raise HTTPException(status_code=404, detail="File not found for vendor")

    target_pid = project["project_id"]
    target_rid = str(entry["rfx"].get("rfx_id", ""))
    candidates = [
        _uploads_dir() / target_pid / target_rid / Path(vendor_id).name / safe_name,
    ]
    if vendor_id in VENDOR_DIRS:
        candidates.append(
            _dataset_root() / "vendor_replies" / VENDOR_DIRS[vendor_id][0] / safe_name
        )

    file_path = next((p for p in candidates if p.is_file()), None)
    if not file_path:
        raise HTTPException(status_code=404, detail="Source file not found on disk")

    media_type = "text/plain; charset=utf-8" if file_path.suffix.lower() == ".eml" else None
    return FileResponse(
        path=file_path,
        filename=safe_name,
        media_type=media_type,
        content_disposition_type="inline",
    )


class AnalystQuestionRequest(BaseModel):
    question: str


@router.post("/analyst/query", dependencies=[Depends(require_llm_access)])
def analyst_query(req: AnalystQuestionRequest) -> dict:
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    _ensure_loaded()
    try:
        result = run_analyst(req.question.strip(), _db_path())
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=503,
            detail=f"Upstream LLM temporarily unavailable ({type(exc).__name__}). Please retry.",
        ) from exc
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


@router.post("/rfx/activate")
def rfx_activate(draft: RfxDraft, project_id: str | None = None) -> dict:
    if not draft.lines:
        raise HTTPException(status_code=400, detail="RFx must have at least one line item")
    line_ids = [ln.line_id for ln in draft.lines]
    if len(line_ids) != len(set(line_ids)):
        raise HTTPException(status_code=400, detail="RFx line_ids must be unique")

    projects = _ensure_projects_loaded()
    pid = project_id or _STATE["active_project_id"] or SAMPLE_PROJECT_ID
    project = projects.get(pid)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    rfx_spec = draft.model_dump(mode="json")
    rfx_id = rfx_spec["rfx_id"]
    if rfx_id in project["rfxs"] or rfx_id == SAMPLE_RFX_ID:
        suffix = len(project["rfxs"]) + 1
        candidate = f"RFX-2026-{suffix:03d}"
        while candidate in project["rfxs"]:
            suffix += 1
            candidate = f"RFX-2026-{suffix:03d}"
        rfx_id = candidate
        rfx_spec["rfx_id"] = rfx_id

    vendors: list[ProcessedVendor] = []
    project["rfxs"][rfx_id] = {"rfx": rfx_spec, "vendors": vendors}
    _STATE["active_project_id"] = pid
    _STATE["active_rfx_id"] = rfx_id
    build_duckdb(vendors, rfx_spec, _db_path())
    return _comparison_payload(rfx_spec, vendors)
