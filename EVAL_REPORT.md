# Extraction & Normalisation Evaluation Report

| Vendor | Role | Format | Coverage Acc | Price Acc (±1%) | Match Acc | Eligibility |
|---|---|---|---:|---:|---:|---|
| V1 (ApexGrid Enterprise Systems Pvt Ltd) | training_set | xlsx | 100.0% | 100.0% | 93.3% | PASS |
| V2 (ZenithCompute Global Inc.) | training_set | pdf | 100.0% | 80.0% | 100.0% | PASS |
| V3 (NexWave Office Solutions India Pvt Ltd) | training_set | docx | 100.0% | 100.0% | 90.0% | PASS |
| V4 (MetroTech Distributors) | training_set | image+pdf | 100.0% | 100.0% | 100.0% | PASS |
| V5_HOLDOUT (Pinnacle InfraTech Pvt Ltd) | holdout_test_set | eml+pdf | 100.0% | 100.0% | 100.0% | PASS |

## Trap Breakdown

### V1 (xlsx)
- `1yr_vs_3yr_license_trap`: 2/2
- `bundled_foc_with_laptops`: 1/1
- `pack_of_10_pricing`: 2/2

### V2 (pdf)
- `partial_quote_27_of_30`: 3/3
- `usd_currency`: 0/6
- `usd_currency + footnote_6.5pct_volume_rebate`: 21/21

### V3 (docx)
- `gst_exclusive_lines_16_30`: 15/15
- `gst_inclusive_lines_1_15`: 10/11
- `lower_spec_or_equivalent_21.5in_TN_60Hz + gst_inclusive`: 0/1
- `lower_spec_or_equivalent_370W_vs_740W_PoE + gst_inclusive`: 1/1
- `lower_spec_or_equivalent_i3_8gb_256gb + gst_inclusive`: 1/1
- `valid_equivalent_amd_workstation + gst_inclusive`: 0/1

### V4 (image+pdf)
- `angled_blurred_photo + expired_quote_2026_11_15 + failed_mandatory_qa`: 30/30

### V5_HOLDOUT (eml+pdf)
- `one_line_email_wrapper_holdout_vendor`: 30/30
