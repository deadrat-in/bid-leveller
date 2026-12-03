import json
from pathlib import Path


def _dataset_root() -> Path:
    container_path = Path("/dataset/synthetic")
    if container_path.exists():
        return container_path
    return Path(__file__).resolve().parents[2] / "dataset" / "synthetic"


def test_dataset_files_and_ground_truth_structure() -> None:
    root = _dataset_root()
    assert root.exists(), f"Missing dataset root at {root}"

    rfx_spec = json.loads((root / "rfx" / "rfx_specification.json").read_text())
    assert len(rfx_spec["lines"]) == 30

    gt = json.loads((root / "ground_truth" / "ground_truth.json").read_text())
    vendors = gt["vendors"]
    assert len(vendors) == 5

    holdouts = [v for v in vendors.values() if v.get("role") == "holdout_test_set"]
    assert len(holdouts) == 1

    all_traps: set[str] = set()
    for vendor in vendors.values():
        primary = root / "vendor_replies" / vendor["primary_file"]
        assert primary.exists(), f"Missing primary file: {primary}"
        for att in vendor.get("attachments", []):
            att_path = root / "vendor_replies" / att
            assert att_path.exists(), f"Missing attachment: {att_path}"

        assert len(vendor["lines"]) == 30
        for line in vendor["lines"].values():
            if line.get("trap"):
                all_traps.add(line["trap"])

    joined = " | ".join(sorted(all_traps))
    for expected in [
        "partial_quote_27_of_30",
        "usd_currency",
        "footnote_6.5pct_volume_rebate",
        "pack_of_10_pricing",
        "1yr_vs_3yr_license_trap",
        "bundled_foc_with_laptops",
        "gst_inclusive_lines_1_15",
        "lower_spec_or_equivalent",
        "expired_quote",
        "failed_mandatory_qa",
        "angled_blurred_photo",
        "one_line_email_wrapper_holdout_vendor",
    ]:
        assert expected in joined, f"Missing expected trap: {expected}"
