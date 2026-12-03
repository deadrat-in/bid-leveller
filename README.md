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
- [ ] Analyst agent
- [ ] RFx co-pilot and outbox
- [ ] Deployment

## Running it

To be filled in once the app exists. This section must contain exact, tested commands for setup, generating the dataset, running the app, running unit tests and running the extraction eval.

## Evaluation

The synthetic dataset ships with ground truth, so extraction accuracy is measured, not claimed. See the latest evaluation report in [EVAL_REPORT.md](EVAL_REPORT.md), including the hold-out vendor (`V5_HOLDOUT`) scored separately.

## Known limits

- One category only (IT hardware).
- No vendor portal, authentication or real email sending.
- Spec equivalence is a flagged judgement for the buyer to confirm, not an automatic decision.
- Handwriting and very low quality photos are flagged as needs review, not solved.

## Licence

To be decided.
