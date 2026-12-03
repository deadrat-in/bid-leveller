# Decisions

A running log of what was decided, why, and what was rejected. Newest entries at the bottom. The agent updates this file whenever it makes a non-trivial choice. It is the source for the one-page write-up.

Entry format:

```
## D<number>: <title>
Status: accepted | revised | rejected
Context: what forced the decision
Decision: what we chose
Alternatives rejected: and why
Consequence: what this costs or enables
```

## D0: Name
Status: accepted
Decision: Bid Leveller. Bid levelling is the standard procurement term for making bids comparable on scope, specification and terms, so the name describes the product. Repository name: bid-leveller.

## D1: Build time box
Status: accepted
Context: Roughly 10 working hours, with sleep in between.
Decision: One vertical slice first, then widen. Milestones are in AGENTS.md. If behind schedule, cut the RFx co-pilot polish first, then photo handling polish. Never cut provenance, confidence, the eval, or the analyst running on real extracted data.
Consequence: Anything outside the milestones goes in "Deliberately left out" below.

## D2: Category is IT hardware
Status: revised (replaces an earlier choice of corrugated packaging)
Context: The category must have genuine comparison mess, and the builder must know the domain well enough to defend judgement calls in a live demo.
Decision: IT hardware, 30 lines: laptops, monitors, docking stations, network switches, access points, accessories. The mess is in specification equivalence ("or equivalent" substitutions), warranty and support terms, bundled vs itemised extras, pack and term units (per unit vs per pack of 10, licences per year vs three years), tax and freight treatment, USD vs INR, and quote validity.
Alternatives rejected: Corrugated packaging (messier units, but weaker domain fluency and a less interesting trust problem). Freight lanes (different data model). MRO spares (long tail, slow to make realistic).
Consequence: Unit conversion matters less. Spec equivalence and terms normalisation become the central trust problem, which is a better showcase for flagging uncertainty.

## D3: The product thesis is trust and comparability, not extraction
Status: accepted
Context: Document extraction is becoming a commodity.
Decision: Invest the differentiating effort in provenance, confidence, assumptions, vendor clarification and like-for-like comparison. Use libraries for extraction itself.
Consequence: The UI must make uncertainty visible. A system that is silently confident is treated as a failure.

## D4: Library first
Status: accepted
Decision: Docling for PDF and Word. pandas and openpyxl for spreadsheets, keeping sheet and cell coordinates. Vision-capable model for photos, cross-checked against OCR. LiteLLM for model access. Instructor or PydanticAI for structured outputs. DuckDB for the analyst data layer. RapidFuzz and embeddings for line matching. Python Decimal for money, with an explicit FX table. pint only if it earns its place.
Alternatives rejected: Writing custom parsers (slow, worse). A heavy agent framework (extra complexity for a tool-calling loop we can write in a page). An agent framework can be reconsidered only if the analyst loop outgrows a plain tool loop.
Consequence: Dependencies must be pinned and kept few. Docling pulls models and needs memory, so deployment is smoke-tested first.

## D4b: Docling via docling-serve-cpu container + interchangeable parser interface
Status: accepted
Context: Installing `docling` directly in the backend image pulled ~4-5 GB of CUDA/PyTorch wheels, and runtime HuggingFace model downloads failed because `us.aws.cdn.hf.co` refused connections on the local network.
Decision: Run the official `quay.io/docling-project/docling-serve-cpu` container (which has layout and TableFormer models baked in) as a compose service called over HTTP (`/v1/convert/file` with `do_ocr=false` for text-layer PDFs). Keep the backend image slim by dropping `docling` and `torch` from `requirements.txt`, and place PDF/Word parsing behind a single interface (`app/services/parser.py`) so `docling_serve` and `pdfplumber` + `python-docx` are interchangeable via `PARSER_BACKEND`.
Alternatives rejected: Bundling `docling` + `torch` inside the backend container (slow builds, blocked runtime model download).
Consequence: Both `docling-serve` and `pdfplumber` work cleanly; CI and lightweight environments can use `pdfplumber`, while full runs use `docling_serve`.

## D4a: Frontend
Status: accepted
Decision: React with Vite and an off-the-shelf component library. Provenance drill-down needs custom UI, so a pure dashboard tool is not enough.
Fallback: If the comparison view is not usable by the midpoint of milestone 4, simplify the UI rather than add features.

## D4c: No agent framework (LangGraph, Google ADK, BeeAI and similar)
Status: accepted
Context: Most of the system is a fixed pipeline (parse, extract, normalise, match). Only the analyst needs an agent loop, and it is a single tool-calling loop with a step cap.
Decision: Plain Python functions for the pipeline, and a plain tool-calling loop over LiteLLM for the analyst, with every tool call logged and shown in the UI.
Alternatives rejected: LangGraph, Google ADK and BeeAI. Their strengths (durable execution, checkpointing, multi-agent handoffs, tracing) are not needed at this scale. They would add state models, version risk and an abstraction layer between us and the prompts, in a project where transparency of every tool call is a core requirement and the time budget is about 10 hours.
Consequence: Less code to debug and a simpler deployment. We give up built-in tracing and graph tooling.
Revisit if: the analyst needs multiple cooperating agents, long-running resumable workflows, or production-grade tracing and evals.

## D5: Two-pass extraction
Status: accepted
Context: LLMs are unreliable at arithmetic and at normalising terms.
Decision: Pass 1, the LLM extracts exactly what the document says (value, unit or pack text, currency, tax statement, spec attributes, conditions, source span). Pass 2, deterministic code normalises pack sizes, term lengths, currency and tax using stated rules and a stated FX table.
Alternatives rejected: Asking the LLM to output normalised prices directly. It is faster but hides errors.
Consequence: Every normalised value can be traced back to a verbatim claim.

## D6: Never guess silently
Status: accepted
Decision: Each value carries source, confidence and any assumption made. Low confidence values are marked needs review. The system can draft a clarification question to the vendor.
Consequence: The comparison can show gaps honestly. Totals exclude or flag unresolved values and say so.

## D7: Partial quotes are flagged, not rewarded
Status: accepted
Context: A vendor quoting 27 of 30 lines can look cheapest by omission.
Decision: Rankings use like-for-like views (only lines every compared vendor quoted) and always show coverage next to totals.

## D7a: Spec equivalence is a flagged judgement
Status: accepted
Context: Vendors offer different models, "or equivalent" substitutions, and different RAM, storage, CPU class or port counts.
Decision: Extract specs as structured attributes (brand, model, CPU, RAM, storage, ports, warranty, and so on). Match each vendor line to an RFx line as exact, equivalent (with a stated reason) or not comparable. Equivalent matches need buyer confirmation before they count in a like-for-like view. The system never decides silently that a lower spec is acceptable.
Consequence: The buyer sees exactly where a cheaper quote is cheaper because it offers less.

## D7b: Warranty and support are attributes, not price adjustments
Status: accepted
Decision: Warranty length, support response time, validity and delivery lead time are extracted and shown next to price. The system does not adjust prices for them on its own. The buyer may set a rule (for example a minimum three-year onsite warranty) that filters the like-for-like view, and an optional per-year-of-cover view is shown where terms differ.

## D8: Analyst agent uses tools, not memory
Status: accepted
Decision: The analyst gets read-only SQL over DuckDB plus chart and export tools. Every figure in an answer must come from a tool result, and the UI shows the query used. Questions are never hardcoded.
Consequence: Off-script questions work, and answers are auditable.

## D9: Stub the plumbing, keep the AI real
Status: accepted
Stubbed: email sending (write .eml files to an outbox), vendor replies (files dropped into an inbox), authentication, persistent storage beyond what the demo needs.
Real: extraction, normalisation proposals, spec matching, clarification drafting, analyst reasoning.
Consequence: Swapping in a new vendor file must work without code changes.

## D10: Evaluation
Status: accepted
Decision: The dataset generator produces ground truth. An eval script scores extraction, normalisation and line matching accuracy per file type and per trap. One vendor's files are held out and never used for prompt tuning. The eval runs on demand, not in CI, because it costs money and is nondeterministic.

## D11: Tests and CI kept small
Status: accepted
Decision: Unit tests for deterministic code (pack and term normalisation, currency, tax, landed cost, coverage). One GitHub Actions workflow for lint and unit tests. No UI tests, no coverage targets, no CD pipeline.
Rationale: A wrong number costs real money, and those tests are cheap. The rest does not pay back in 10 hours.

## D12: Deployment
Status: accepted
Decision: Single instance with Docker Compose and HTTPS via a reverse proxy, 8 GB RAM or more. Cached demo mode so the live link is fast, plus a working upload path so the pipeline is visibly real. Provider-side spending cap on LLM keys, and a shared password or rate limit on the public link. Billing alarm on day one, terminate after review.
Alternatives rejected: ECS, Terraform, load balancers (setup time not justified).

## D13: Repository hygiene
Status: accepted
Decision: No client or employer material in the repo. The original brief is kept outside the repo and listed in .gitignore. All data is labelled synthetic, vendor companies are fictional, and secrets live only in .env, never committed.

## D14: Spending-cap guardrails and LLM caching
Status: accepted
Context: Public demos and repeated eval runs can burn API quota quickly.
Decision: Cache all structured LLM calls on disk (`LLM_CACHE_DIR`) keyed by SHA-256 of `(model, messages, schema)`. Protect LLM-backed endpoints (`/api/vendors/upload`, `/api/analyst/query`, `/api/rfx/draft`) with an optional `X-App-Password` (`APP_PASSWORD`) and per-IP rate limiting (`RATE_LIMIT_PER_MIN`).
Consequence: Demo mode loads instantaneously from cache with zero token spend, while live uploads and analyst questions remain protected.

## D15: Evaluation and observability scope
Status: accepted
Context: About 10 hours of build time. Risk is concentrated in extraction correctness and analyst trust, not in tooling.
Decision: A custom eval against synthetic ground truth (per file type, per trap, hold-out vendor reported separately) and in-app transparency (provenance, shown SQL, logged tool calls). No eval framework, no tracing platform.
Alternatives rejected: promptfoo and deepeval (generic prompt and LLM-judge evaluation adds setup time and is weaker than exact ground truth for structured extraction). OpenTelemetry, Opik or Langfuse (useful in production, not needed to demonstrate the product).
Consequence: No prompt regression suite in CI and no hosted traces. Structured LLM responses are cached on disk (`LLM_CACHE_DIR`) and analyst tool calls (SQL queries and chart specs) are returned to the UI, while full request/token tracing is not yet built.
Next steps: wrap the eval in promptfoo for CI regression, add Langfuse or OpenTelemetry tracing, add LLM-judge metrics for the analyst's written answers.

## D16: Project -> RFx hierarchy and skipping per-project RAG for MVP
Status: accepted
Context: Opening straight into a 30-line x 5-vendor matrix made the app look single-purpose. Grouping tenders as Projects -> RFx rounds gives a natural multi-project UX, and raises the question of whether each project's documents should be vectorised (RAG) for the co-pilot.
Decision: Use a lightweight Welcome -> Project -> RFx Hub in-memory workspace, and skip per-project RAG / vectorisation for MVP. Structured comparison data is queried deterministically via DuckDB SQL, and the RFx Co-pilot operates directly on the active RFx draft.
Alternatives rejected: Building a vector database and chunking/embedding pipeline per project (adds infrastructure, latency, and retrieval tuning overhead not needed for MVP).
Consequence: Each project is isolated and reusable, while cross-document semantic retrieval across historical project attachments is deferred.

## Deliberately left out

- Vendor portal and vendor-side UX
- Real email sending and receiving
- Authentication and multi-user support
- Multiple categories
- Approval workflows and ERP integration
- Handwriting recognition
- Contract and legal clause analysis
- Automatic price adjustment for warranty or spec differences
- Per-project RAG / vectorised document store for the co-pilot

## Open questions

- Licence (placeholder in README).
- Which LLM provider and model for each role (extraction, vision, analyst): Configured via environment variables (`EXTRACTION_MODEL`, `VISION_MODEL`, `ANALYST_MODEL`, `LITELLM_API_BASE`, `LITELLM_API_KEY`). Default test configuration uses `openai/gpt-6-luna` via `https://litellm.kolofon.ai`.
