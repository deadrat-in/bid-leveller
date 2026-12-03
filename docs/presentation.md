---
marp: true
theme: default
paginate: true
size: 16:9
style: |
  section {
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    color: #0f172a;
    background: #ffffff;
    padding: 42px 54px;
    font-size: 20px;
    line-height: 1.45;
  }
  h1 {
    color: #0f172a;
    font-size: 38px;
    margin-bottom: 10px;
    letter-spacing: -0.02em;
  }
  h2 {
    color: #1d4ed8;
    font-size: 28px;
    margin-bottom: 14px;
    border-bottom: 2px solid #e2e8f0;
    padding-bottom: 6px;
  }
  table {
    font-size: 15px;
    width: 100%;
    border-collapse: collapse;
    margin-top: 10px;
  }
  th {
    background: #f1f5f9;
    color: #0f172a;
    text-align: left;
  }
  th, td {
    padding: 7px 10px;
    border: 1px solid #cbd5e1;
  }
  code {
    background: #f1f5f9;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 0.88em;
  }
  .lead {
    color: #475569;
    font-size: 22px;
    margin-top: 4px;
  }
  .callout {
    background: #eff6ff;
    border-left: 4px solid #1d4ed8;
    padding: 12px 16px;
    border-radius: 4px;
    margin-top: 14px;
    font-size: 18px;
  }
  .cols {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
  }
---

# Bid Leveller
<p class="lead">Turn messy vendor quotes into one trustworthy, queryable comparison.</p>

<div class="callout">
<strong>Core thesis:</strong> Document extraction is a commodity. The real procurement problem is <strong>trust</strong>: provenance on every number, explicit confidence and assumptions, spec-equivalence flagging, and a clarification loop when unsure.
</div>

- **Scope:** 5 synthetic IT hardware vendors × 30 line items, compliance questionnaire, and attached certificates across 5 messy formats (`.xlsx`, `.pdf`, `.docx`, blurred phone photo, 1-line `.eml` + `.pdf`).
- **Rule:** Plumbing is stubbed (`.eml` outbox, file upload). All AI loops (extraction, matching, clarification drafting, DuckDB analyst) are real.
- **Stack:** Python 3.15, FastAPI, Docling Serve, LiteLLM + Instructor, DuckDB, React 19 + Mantine 9.

---

## Architecture: The LLM Reads, Code Calculates

```text
RFx Co-pilot  ->  .eml outbox  ->  Vendor replies (xlsx, pdf, docx, photo, eml)
                                          |
                     Docling Serve / openpyxl / Vision + OCR
                                          |
         Pass 1: LLM extracts verbatim claims + source spans (Instructor)
         Pass 2: Deterministic Decimal code normalises packs, terms, FX, tax
                                          |
                 Spec-aware matching (RapidFuzz + LLM rerank)
                                          |
          Comparison Matrix  +  DuckDB (read-only SQL)  +  Analyst Agent
```

- **Two-pass separation:** The LLM never computes final normalised prices. Every figure in the UI traces back to a verbatim excerpt, file, sheet/page, or cell in two clicks or fewer.
- **Analyst grounding:** Plain tool-calling loop over LiteLLM with read-only DuckDB SQL, chart builder, and CSV export. Every SQL query and row count is shown in the UI.

---

## Handling the Ugly Edges

<div class="cols">
<div>

- **Partial quotes (27/30 lines):** Never rewarded silently. Coverage bars sit next to totals, with a strict **Like-for-like** filter.
- **Currency & hidden rebates:** USD quotes converted via an explicit FX table (date and rate shown); 6.5% PDF footnote volume rebate extracted and applied deterministically.
- **Pack & term traps:** Per-pack-of-10 cables and 1-year vs 3-year software licences normalised with explicit assumptions.

</div>
<div>

- **Spec equivalence (`EQUIV.?`):** "Or equivalent" substitutions (e.g. 8 GB RAM or 370W PoE where 16 GB / 740W was asked) are flagged as `not_comparable` or `equivalent`, requiring buyer confirmation.
- **Compliance & validity:** Expired quotes (`EXPIRED`) and mandatory ISO 27001 / OEM failures mark vendors `INELIGIBLE`.
- **Clarification loop:** Low-confidence and assumed lines auto-draft vendor clarification questions.

</div>
</div>

---

## Quantitative Evaluation (Including Hold-Out Vendor)

| Vendor | Role | Format | Coverage Acc | Price Acc (±1%) | Match Acc | Eligibility |
|---|---|---|---:|---:|---:|---|
| V1 (ApexGrid) | `training_set` | `xlsx` | 100.0% | 100.0% | 93.3% | PASS |
| V2 (ZenithCompute) | `training_set` | `pdf` | 100.0% | 80.0% | 100.0% | PASS |
| V3 (NexWave) | `training_set` | `docx` | 100.0% | 100.0% | 90.0% | PASS |
| V4 (MetroTech) | `training_set` | `image+pdf` | 100.0% | 100.0% | 100.0% | PASS |
| **V5_HOLDOUT (Pinnacle)** | `holdout_test_set` | `eml+pdf` | **100.0%** | **100.0%** | **100.0%** | **PASS** |

- **Honest failure modes:** V2's 6 non-rebate USD lines missed the ±1% price check (0/6) and 2 of V3's substitution lines missed match classification (21.5" TN monitor, AMD workstation).
- **Hold-out discipline:** `V5_HOLDOUT` was never used for prompt or rule tuning and scored 100% across all metrics.

---

## Key Architectural Decisions (`DECISIONS.md`)

- **Docling Serve sidecar (`D4b`):** Moved `docling` out of the backend image into `docling-serve-cpu` behind a swappable `PARSER_BACKEND` interface (`docling_serve` / `pdfplumber`), keeping backend builds slim and CI fast.
- **No agent framework (`D4c`):** Used plain Python functions for the fixed pipeline and a single LiteLLM tool-calling loop for the analyst instead of LangGraph, Google ADK, or BeeAI. Plain code makes each tool call and SQL query visible; for multi-agent or resumable workflows, we would reach for LangGraph.
- **Custom ground-truth eval (`D15`):** Exact ground-truth scoring per file type and trap instead of `promptfoo` / `deepeval` or Langfuse/OTel. Structured responses are cached on disk (`LLM_CACHE_DIR`) and analyst SQL/chart tool calls are shown in the UI, with full tracing left for production.
- **Public-demo guardrails (`D14`):** Disk SHA-256 LLM cache for instant demo loads plus `APP_PASSWORD` and per-IP `RATE_LIMIT_PER_MIN`.

---

## MVP vs. Production Architecture

| Layer | MVP (Built) | Production (At Scale) |
|---|---|---|
| **Projects & Bid Store** | In-memory Projects/RFx + **DuckDB** (fast, zero-ops SQL) | **PostgreSQL** (multi-user persistence, audit logs) + object storage |
| **Co-pilot Context** | Direct RFx JSON + DuckDB SQL (**per-project RAG skipped**) | Per-project **vector store (RAG)** over historical quotes & certificates |
| **Document Ingestion** | **Docling Serve** + `pdfplumber` / `openpyxl` / Vision LLM | Async worker queue with retries & inbound document versioning |
| **Email & Auth** | `.eml` outbox + Welcome profile screen (no credentials) | Real inbound/outbound SMTP/IMAP + SSO / RBAC |

---

## Deliberately Left Out & Where to Look Next

<div class="cols">
<div>

### Deliberately left out
- Vendor portal, auth, and multi-user roles
- Real SMTP email sending and receiving
- Per-project RAG / vectorised document store
- Multiple procurement categories
- Approval workflows and ERP integration
- Handwriting recognition & legal clause review
- Automatic price adjustments for warranty/spec diffs

</div>
<div>

### Next in production
- Wrap `app.eval` in `promptfoo` for CI prompt regression
- Add Langfuse or OpenTelemetry tracing + LLM-judge metrics for analyst prose
- Multi-currency historical FX + buyer approval audit log

### Artefacts
- Repo (`main`), `DECISIONS.md`, `EVAL_REPORT.md`, `DEMO_QUESTIONS.md`

</div>
</div>
