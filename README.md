# Bid Leveller

Turn messy vendor quotes into one trustworthy, queryable comparison.

Bid levelling is the procurement practice of making bids comparable on scope, specification and terms before choosing a winner. Today it is done by hand in spreadsheets. A buyer sends an RFx to several vendors and gets replies in every shape: off-template Excel files, letterhead PDFs with the discount in a footnote, Word documents, phone photos of printed price lists, one-line emails. Someone retypes all of it, which takes days. Bid Leveller reads whatever arrives, puts every vendor on the same lines, specifications, terms and currency, and lets a buyer interrogate the result in plain language.

The demo category is IT hardware (laptops, monitors, docking stations, network switches, access points and accessories).

> All vendors, prices, documents and questionnaire answers in this repository are synthetic. Vendor companies are fictional. Product models may use real manufacturer model names for realism, but all prices and terms are invented. Nothing here comes from a real company or a real tender.

## The idea

Reading a PDF is a solved problem. The unsolved problem is trust: knowing what a number means, where it came from, and whether a large purchase decision can rest on it. So the product is built around three things.

1. **Provenance on every value.** Click any price or spec to see its source: the PDF region, the Excel cell, or the email sentence.
2. **Explicit confidence and assumptions.** Each value is marked verified, assumed or needs review, with the reason (for example "assumed pack of 10 because the price list header says Rate per pack").
3. **A clarification loop.** When the system is unsure, it drafts a question to the vendor instead of guessing.

Comparison is like-for-like, not just price. Lines are matched on specification, not on name: a vendor offering "or equivalent" with 8 GB of RAM where 16 GB was asked is flagged, not silently compared. Warranty, support response, tax, freight, discounts and currency are shown next to the price. Vendors who quoted only part of the scope are flagged, not rewarded for it.

## How it works

```
RFx co-pilot  ->  outbox (.eml files)  ->  vendor replies (inbox)
                                                |
                                   ingest: Docling, spreadsheet readers, vision model
                                                |
                          pass 1: LLM extracts verbatim claims with source spans
                          pass 2: code normalises packs, terms, currency, tax (deterministic)
                                                |
                    spec-aware line matching to RFx lines, with confidence
                                                |
                      comparison view  +  DuckDB  +  analyst agent (SQL and chart tools)
```

Principles:

- The LLM reads and proposes. Code does all arithmetic and conversion.
- Every number in an analyst answer comes from a tool result, and the UI shows the query behind it.
- Plumbing is stubbed (email sending, auth, storage). The AI parts are real: extraction, matching and analysis run on whatever files you give them.

## Stack

Python, FastAPI, React, Docling, LiteLLM, a structured-output library (Instructor or PydanticAI), DuckDB, pandas and openpyxl. Details and reasons are in [DECISIONS.md](DECISIONS.md).

## Status

- [x] Repo skeleton and Docling smoke test
- [x] Synthetic dataset with ground truth
- [x] Ingestion and extraction
- [x] Normalisation and extraction eval
- [x] Comparison view with provenance and confidence
- [x] Analyst agent
- [x] RFx co-pilot and outbox
- [x] Deployment

## Running it

> All commands below are tested with `podman` / `podman compose` (or `docker compose`).

### 1. Configure environment

```bash
cp .env.example .env
# Add your provider key (e.g. OPENROUTER_API_KEY) and choose models in .env
```

### 2. Start the full stack (Docling Serve + FastAPI + React UI)

```bash
podman compose up --build
```

- Frontend UI: `http://localhost:5173`
- Backend API & OpenAPI docs: `http://localhost:8000/docs`
- Docling Serve: `http://localhost:5001/docs`

### 3. Run lint & unit tests

```bash
podman run --rm -v ./backend:/app:Z -v ./dataset:/dataset:ro,Z bid-leveller-backend sh -c "ruff check . && pytest"
```

### 4. Run the extraction & matching evaluation (on demand)

```bash
podman run --rm --env-file .env -v ./backend:/app:Z -v ./dataset:/dataset:ro,Z bid-leveller-backend python -m app.eval --report-out /app/EVAL_REPORT.md
```

### 5. Demo questions

See [DEMO_QUESTIONS.md](DEMO_QUESTIONS.md) for 9 sample and off-script questions to test the Analyst Agent.

## Evaluation

The synthetic dataset ships with ground truth, so extraction accuracy is measured, not claimed. See the latest evaluation report in [EVAL_REPORT.md](EVAL_REPORT.md), including the hold-out vendor (`V5_HOLDOUT`) scored separately.

## Known limits

- One category only (IT hardware).
- No vendor portal, authentication or real email sending.
- Spec equivalence is a flagged judgement for the buyer to confirm, not an automatic decision.
- Handwriting and very low quality photos are flagged as needs review, not solved.

## Not built, next

- **Per-project RAG / vectorisation:** Index each project's RFx specifications, vendor attachments, and historical quotes in a vector store so the Co-pilot can retrieve across unstructured project context (deliberately skipped for MVP in favour of DuckDB SQL and direct RFx context).
- **CI prompt regression evals:** Wrap `app.eval` in `promptfoo` (or similar) to catch extraction/matching regressions on prompt or model changes.
- **Tracing & observability:** Add Langfuse or OpenTelemetry tracing plus LLM-judge scoring for the analyst's written answers.
- **Multi-category support:** Generalise spec attribute schemas and normalisation rules beyond IT hardware.
- **Real email & vendor portal:** Replace the `.eml` outbox and manual upload with inbound SMTP/IMAP parsing and a vendor response link.

## Licence

To be decided.
