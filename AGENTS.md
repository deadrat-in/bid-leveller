# AGENTS.md

Instructions for AI coding agents working in this repository. Read this fully before doing anything. Also read DECISIONS.md.

## What we are building

Bid Leveller: a system that drafts a request for quotation with an AI co-pilot, reads vendor replies in whatever format they arrive, lands them in one side-by-side comparison (same lines, specifications, terms, currency), and lets a buyer ask questions about it in plain language, up to a defensible award decision.

Demo scale: 5 vendors, 30 line items of IT hardware (laptops, monitors, docking stations, network switches, access points, accessories), a questionnaire, attached documents. All data is synthetic.

The core thesis: extraction is a commodity. The product is trust. Provenance on every value, visible confidence, stated assumptions, and a clarification loop when unsure.

The original task brief is not in this repository and must never be committed. If a brief/ folder or similar exists locally, it is git-ignored. Do not copy its text into any tracked file. Describe the problem in your own words.

## Time and scope

Hard budget: about 10 hours of wall-clock time. Plan accordingly, work in vertical slices, and keep the app runnable at every commit.

Milestones, in order:

1. Skeleton and smoke test (30 min): repo layout, .gitignore, .env.example, Dockerfile, Docling running inside the container. Prove deployment is viable now, not at the end.
2. Synthetic dataset with ground truth (1 hour): generator creating the true 5 vendors x 30 lines, then rendering each vendor's reply in a different messy format (see traps below).
3. Ingestion, extraction, normalisation and eval (3 hours): pass 1 extraction, pass 2 deterministic normalisation, spec-aware line matching, and an eval script scoring against ground truth. Start with one vendor and one file type end to end, then widen.
4. Comparison view (1.5 hours): side-by-side table with provenance drill-down, confidence markers, assumptions, coverage, spec equivalence flags, and clarification drafts.
5. Analyst agent (1.5 hours): natural language over the comparison, with tables, charts and export.
6. RFx co-pilot (1 hour): thin. Chat to editable structured RFx (lines, questionnaire, terms), then outbox of .eml files.
7. Deploy and write-up (1 hour): deployment, final README, DECISIONS.md tidy, list of demo questions.

If behind schedule, cut in this order: RFx co-pilot polish, photo handling polish, chart variety. Never cut: provenance, confidence, the eval, or the analyst working on real extracted data.

Stop and report at the end of each milestone with what works, what does not, and what is next. Do not start the next milestone without saying so.

If you are blocked, write the blocker to BLOCKERS.md and move to the next unblocked task.

## Hard rules

1. **The AI loops must be real.** Extraction, reasoning, spec matching and the analyst run on actual documents and actual data. Never hardcode extraction results, demo answers, or demo-specific prompts. Never ship a path that returns pre-baked output behind an upload or a question.
2. **If you are blocked, say so.** Do not stub an AI step to keep moving. State what is blocked and what you need.
3. **The LLM reads, code calculates.** The LLM extracts verbatim claims (value, pack or unit text, currency, tax statement, spec attributes, conditions, source span). Deterministic code normalises packs, terms, currency and tax and does all arithmetic. The LLM may propose a mapping, but never produces final normalised numbers by itself.
4. **Never guess silently.** Every extracted value carries: source reference, confidence, and any assumption made. Low confidence values are marked needs review and excluded or flagged in totals.
5. **Provenance everywhere.** Any number shown to the user must be traceable to its source (file, page and region, sheet and cell, or email sentence). The analyst's figures must come from tool results, and the UI shows the query used.
6. **Partial quotes are flagged.** Show coverage next to every total. Offer a like-for-like view.
7. **Spec equivalence is a flagged judgement.** Match vendor lines to RFx lines as exact, equivalent (with a stated reason) or not comparable. Equivalent matches need buyer confirmation before counting in a like-for-like view. Never decide silently that a lower spec is acceptable. Never adjust prices for warranty or spec differences on your own.
8. **Unseen files must work.** Swapping in a new vendor file must not need code changes. Do not tune prompts to the specific five vendors. One vendor is a hold-out: never use its files for prompt or logic tuning.

## Traps the dataset must contain

- A vendor who quoted only 27 of 30 lines
- A vendor who quoted in USD (for example imported networking gear), with a stated or missing FX basis
- Per unit vs per pack of 10 pricing, and licences priced per year vs for three years
- A volume discount hidden in a PDF footnote
- Commercials written inside a paragraph in a Word file
- An angled, slightly blurred phone photo of a printed price list
- A one-line email such as: laptop at 78k, dock at 9k, rest same as last quote, GST extra, delivery in three weeks
- An "or equivalent" substitution with a lower spec (for example 8 GB RAM where 16 GB was asked, or a lower CPU class)
- Different warranty and support terms (three-year vs five-year, next business day vs four-hour response)
- Bundled vs itemised extras (operating system, carry bag, imaging, installation)
- Mixed tax treatment (some inclusive of GST, some exclusive) and freight included vs extra
- One vendor with an expired quote validity date
- A questionnaire where one vendor fails a mandatory item (for example authorised partner status, security certification, or no service centre in the delivery city), plus attached documents such as certificates and datasheets

Vendor companies must be fictional. Product models may use real manufacturer model names for realism, but every price and term is invented. Label the dataset folder as synthetic.

## Stack

Prefer maintained libraries over hand-written code. Propose an alternative only if a listed library fails, and record it in DECISIONS.md.

- Backend: Python, FastAPI
- Documents: Docling (PDF, Word), pandas and openpyxl (spreadsheets, keep cell coordinates), vision-capable model for photos cross-checked with OCR
- LLM access: LiteLLM, with models set by environment variables per role (extraction, vision, analyst)
- Structured outputs: Instructor or PydanticAI with Pydantic schemas
- Money: Python Decimal, with an explicit FX table whose date and rate are shown in the UI. Use pint only if it earns its place
- Matching: spec attributes extracted as structured fields, then RapidFuzz plus embeddings, then LLM rerank, with a confidence score. Unmatched lines are flagged, never forced
- Analyst data layer: DuckDB, read-only SQL tool, plus chart and export tools. Prefer a plain tool-calling loop over an agent framework
- Frontend: React with Vite and an existing component library
- Synthetic data: use libraries for rendering PDFs, Word files and image distortion. Do not hand-draw layouts

Pin all dependency versions. Keep the dependency count low. Do not add a library without a reason recorded in DECISIONS.md.

## Testing

- Write unit tests for deterministic code: pack and term normalisation, currency, tax, landed cost, coverage maths. Keep them fast.
- The extraction eval compares output to ground truth and reports accuracy per file type and per trap, including line matching. Run it on demand, not in CI, because it costs money. Report the hold-out vendor's score separately.
- One GitHub Actions workflow for lint and unit tests. No other CI. No UI tests, no coverage targets.
- Run the relevant tests before every commit.

## Working method

- Plan first. Before writing code at the start, post a short plan and wait for approval.
- Build one vertical slice before widening: one vendor, one file type, extraction to comparison to one analyst question.
- Commit small and often, with clear messages. The app must run at every commit.
- Update DECISIONS.md whenever you make a non-trivial choice (what, why, what you rejected). Keep it short.
- Keep README.md honest. Its status checklist and run instructions must match reality.
- Cache LLM calls during development to save cost and time.
- Do not hide failures. Report extraction problems, flaky behaviour and shortcuts plainly.

## Security and hygiene

- Secrets only in .env. Never commit keys. .env is in .gitignore from the first commit.
- No client, employer or confidential material in the repo.
- Label all data as synthetic in the README and in the dataset folder.
- Public deployment needs spending cap awareness: rate limit or password-gate the LLM endpoints, and support a cached demo mode.

## Code style

- Python: type hints, Pydantic models for all data crossing a boundary, ruff for lint and format.
- Frontend: TypeScript, no custom component when the library has one.
- Prose in docs and UI copy: British English (optimisation, prioritisation). Use hyphens, colons or commas, not em dashes or en dashes.
- Keep functions small and files focused. No dead code, no commented-out blocks.

## Definition of done

- A new, unseen vendor file can be uploaded and gets extracted, normalised and compared without code changes.
- Every number on screen can be traced to its source in two clicks or fewer.
- Uncertain values and spec substitutions are visibly marked, and a clarification question can be drafted.
- The analyst answers an unrehearsed question correctly using real queries over the extracted data.
- The eval report exists and the README links to it.
- The deployed link works, and the README run instructions are tested from a clean clone.
- DECISIONS.md contains the final "deliberately left out" list.

## Final deliverables to produce

- Working app and live link
- README with tested run instructions
- Dataset generator and eval report
- DECISIONS.md
- A list of 8 to 10 demo questions, including some off-script ones, with notes on what each one proves
