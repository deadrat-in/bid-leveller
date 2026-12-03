# Synthetic Dataset (`RFX-2026-ITHW-042`)

> **SYNTHETIC DATA NOTICE:** All vendors, prices, documents, emails, certificates, and questionnaire responses in this directory are 100% synthetic and created solely for testing and demonstrating Bid Leveller. Fictional vendor names are used; manufacturer model names are illustrative only.

## Structure
- `rfx/`: 30-line IT hardware RFx (`RFX-2026-ITHW-042_Template.xlsx` and `rfx_specification.json`)
- `vendor_replies/`: 5 vendor response packs in heterogeneous formats:
  - `V1_ApexGrid_Systems/`: off-template Excel + ISO/OEM PDFs (pack-of-10 pricing, 1-yr vs 3-yr licence trap, bundled FOC)
  - `V2_ZenithCompute_Global/`: PDF proposal + MAF/ISO PDFs (27/30 partial quote, USD pricing, PDF footnote 6.5% volume rebate)
  - `V3_NexWave_Solutions/`: Word `.docx` + ISO/reseller PDFs (paragraph commercials, mixed GST, lower-spec "or equivalent" substitutions, failed mandatory QA)
  - `V4_MetroTech_Distributors/`: angled blurred phone photo `.jpg` + compliance PDF (expired validity date, failed mandatory QA)
  - `V5_Pinnacle_InfraTech_HOLDOUT/`: `.eml` + PDF + ISO/OEM pack (**hold-out vendor**, never used for prompt or logic tuning)
- `ground_truth/ground_truth.json`: machine-readable expected claims, source references, commercial terms, questionnaire eligibility, and normalised reference values.
