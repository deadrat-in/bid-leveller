"""On-demand extraction, normalisation, and line-matching evaluation against ground truth."""

from __future__ import annotations

import argparse
import json
from collections import defaultdict
from pathlib import Path

from app.services.pipeline import ProcessedVendor, process_vendor
from app.services.store import build_duckdb

VENDOR_DIRS = {
    "V1": "V1_ApexGrid_Systems",
    "V2": "V2_ZenithCompute_Global",
    "V3": "V3_NexWave_Solutions",
    "V4": "V4_MetroTech_Distributors",
    "V5_HOLDOUT": "V5_Pinnacle_InfraTech_HOLDOUT",
}

VENDOR_FILE_TYPES = {
    "V1": "xlsx",
    "V2": "pdf",
    "V3": "docx",
    "V4": "image+pdf",
    "V5_HOLDOUT": "eml+pdf",
}


def _dataset_root() -> Path:
    container_path = Path("/dataset/synthetic")
    if container_path.exists():
        return container_path
    return Path(__file__).resolve().parents[2] / "dataset" / "synthetic"


def _within_tol(pred: float | None, truth: float | None, tol: float = 0.01) -> bool:
    if pred is None and truth is None:
        return True
    if pred is None or truth is None:
        return False
    if truth == 0:
        return abs(pred) < 0.01
    return abs(pred - truth) / abs(truth) <= tol


def score_vendor(pred: ProcessedVendor, gt_vendor: dict) -> dict:
    gt_lines = gt_vendor["lines"]
    pred_by_id = {ln.rfx_line_id: ln for ln in pred.lines}

    total = len(gt_lines)
    quoted_ok = 0
    price_ok = 0
    match_ok = 0
    trap_stats: dict[str, list[bool]] = defaultdict(list)

    for lid, gt_ln in gt_lines.items():
        p_ln = pred_by_id.get(lid)
        p_quoted = bool(p_ln and p_ln.quoted)
        g_quoted = bool(gt_ln["quoted"])
        if p_quoted == g_quoted:
            quoted_ok += 1

        p_match = p_ln.match_type if p_ln else "missing"
        g_match = gt_ln["match_type"]
        if p_match == g_match:
            match_ok += 1

        p_unit = (
            float(p_ln.normalized_unit_inr_ex_gst)
            if p_ln and p_ln.normalized_unit_inr_ex_gst is not None
            else None
        )
        g_unit = gt_ln.get("normalized_unit_inr_ex_gst")
        p_ok = _within_tol(p_unit, g_unit) if g_quoted else (not p_quoted)
        if p_ok:
            price_ok += 1

        trap = gt_ln.get("trap")
        if trap:
            trap_stats[trap].append(p_ok and (p_match == g_match))

    elig_ok = pred.extraction.overall_eligible == gt_vendor["questionnaire"]["overall_eligible"]
    return {
        "vendor_id": pred.vendor_id,
        "vendor_name": pred.vendor_name,
        "role": gt_vendor["role"],
        "file_type": VENDOR_FILE_TYPES.get(pred.vendor_id, "unknown"),
        "total_lines": total,
        "coverage_acc": round(quoted_ok / total * 100, 1),
        "price_acc": round(price_ok / total * 100, 1),
        "match_acc": round(match_ok / total * 100, 1),
        "eligibility_ok": elig_ok,
        "trap_stats": {
            k: f"{sum(v)}/{len(v)}" for k, v in sorted(trap_stats.items())
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--vendor", help="Optional single vendor ID (e.g. V1)")
    parser.add_argument("--parser-backend", default="pdfplumber")
    parser.add_argument("--no-cache", action="store_true")
    parser.add_argument("--report-out", default="/app/EVAL_REPORT.md")
    args = parser.parse_args()

    root = _dataset_root()
    rfx_spec = json.loads((root / "rfx" / "rfx_specification.json").read_text())
    gt = json.loads((root / "ground_truth" / "ground_truth.json").read_text())

    target_ids = [args.vendor] if args.vendor else list(VENDOR_DIRS.keys())
    processed: list[ProcessedVendor] = []
    scores: list[dict] = []

    for vid in target_ids:
        v_dir = root / "vendor_replies" / VENDOR_DIRS[vid]
        gt_v = gt["vendors"][vid]
        print(f"Processing {vid} ({gt_v['vendor_name']})...")
        pv = process_vendor(
            vendor_id=vid,
            vendor_name_hint=gt_v["vendor_name"],
            vendor_dir=v_dir,
            rfx_spec=rfx_spec,
            parser_backend=args.parser_backend,
            use_cache=not args.no_cache,
        )
        processed.append(pv)
        sc = score_vendor(pv, gt_v)
        scores.append(sc)
        print(
            f"  -> coverage_acc={sc['coverage_acc']}% price_acc={sc['price_acc']}% "
            f"match_acc={sc['match_acc']}% elig_ok={sc['eligibility_ok']}"
        )

    if len(processed) == len(VENDOR_DIRS):
        db_path = Path("/app/.cache/bids.duckdb")
        build_duckdb(processed, rfx_spec, db_path)
        print(f"Built DuckDB at {db_path}")

    lines = [
        "# Extraction & Normalisation Evaluation Report",
        "",
        "| Vendor | Role | Format | Coverage Acc | Price Acc (±1%) | Match Acc | Eligibility |",
        "|---|---|---|---:|---:|---:|---|",
    ]
    for sc in scores:
        lines.append(
            f"| {sc['vendor_id']} ({sc['vendor_name']}) | {sc['role']} | {sc['file_type']} | "
            f"{sc['coverage_acc']}% | {sc['price_acc']}% | {sc['match_acc']}% | "
            f"{'PASS' if sc['eligibility_ok'] else 'FAIL'} |"
        )
    lines += ["", "## Trap Breakdown", ""]
    for sc in scores:
        lines.append(f"### {sc['vendor_id']} ({sc['file_type']})")
        if sc["trap_stats"]:
            for trap, ratio in sc["trap_stats"].items():
                lines.append(f"- `{trap}`: {ratio}")
        else:
            lines.append("- No special traps on this vendor")
        lines.append("")

    report_path = Path(args.report_out)
    report_path.write_text("\n".join(lines))
    print(f"Wrote eval report to {report_path}")


if __name__ == "__main__":
    main()
