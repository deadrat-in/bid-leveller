# Graph Report - aerchain  (2026-12-03)

## Corpus Check
- 40 files · ~15,311 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 302 nodes · 680 edges · 19 communities (14 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13

## God Nodes (most connected - your core abstractions)
1. `normalise_claim_to_rfx_line()` - 14 edges
2. `_ensure_loaded()` - 13 edges
3. `ProcessedVendor` - 13 edges
4. `parse_document()` - 12 edges
5. `process_vendor()` - 12 edges
6. `App()` - 12 edges
7. `upload_vendor_quote()` - 11 edges
8. `_sample_db()` - 10 edges
9. `run_analyst()` - 9 edges
10. `build_duckdb()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `_ensure_loaded()` --calls--> `process_vendor()`  [EXTRACTED]
  backend/app/api/routes.py → backend/app/services/pipeline.py
- `upload_vendor_quote()` --calls--> `process_vendor()`  [EXTRACTED]
  backend/app/api/routes.py → backend/app/services/pipeline.py
- `analyst_query()` --calls--> `run_analyst()`  [EXTRACTED]
  backend/app/api/routes.py → backend/app/services/analyst.py
- `analyst_export()` --calls--> `export_sql_to_csv()`  [EXTRACTED]
  backend/app/api/routes.py → backend/app/services/analyst.py
- `rfx_draft()` --calls--> `draft_rfx_from_prompt()`  [EXTRACTED]
  backend/app/api/routes.py → backend/app/services/rfx_copilot.py

## Import Cycles
- None detected.

## Communities (19 total, 5 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.08
Nodes (23): CommercialTerms, NormalisedLine, QuestionnaireAnswer, RawClaimLine, SourceReference, SpecAttributes, _extract_rfx_id(), LineMatchDecision (+15 more)

### Community 1 - "Community 1"
Cohesion: 0.14
Nodes (16): analyst_export(), analyst_query(), AnalystExportRequest, AnalystQuestionRequest, confirm_equivalent(), ConfirmEquivalentRequest, _dataset_root(), _db_path() (+8 more)

### Community 2 - "Community 2"
Cohesion: 0.14
Nodes (11): parse_document(), _parse_with_docling_serve(), _parse_with_pdfplumber(), _parse_with_python_docx(), ParsedDocument, ParsedPage, ParsedTable, build_sample_pdf() (+3 more)

### Community 3 - "Community 3"
Cohesion: 0.12
Nodes (10): _build_router(), _cache_dir(), _cache_key(), extract_structured(), draft_rfx_from_prompt(), generate_outbox_emls(), RfxDraft, RfxDraftLine (+2 more)

### Community 4 - "Community 4"
Cohesion: 0.15
Nodes (11): VendorExtraction, _chunk_text(), extract_vendor_claims(), LineClaimBatch, VendorHeaderAndQA, _ingest_eml(), ingest_file(), _ingest_image() (+3 more)

### Community 5 - "Community 5"
Cohesion: 0.12
Nodes (21): draftRfx(), inrFormatter, inrPreciseFormatter, sendRfxToOutbox(), handleDraft(), handleSendOutbox(), RfxCopilotPanelProps, AnalystChartSeries (+13 more)

### Community 6 - "Community 6"
Cohesion: 0.12
Nodes (6): require_llm_access(), reset_rate_limiter(), health(), HealthResponse, test_app_password_gate(), test_rate_limit_enforced()

### Community 7 - "Community 7"
Cohesion: 0.22
Nodes (14): formatRawMoney(), BoxWithTitle(), ClarificationsDrawer(), ClarificationsDrawerProps, ComparisonTableProps, confidenceBadge(), matchBadge(), ProvenanceDrawer() (+6 more)

### Community 8 - "Community 8"
Cohesion: 0.24
Nodes (8): AnalystResponse, ChartSeries, ChartSpec, export_sql_to_csv(), QueryResult, run_analyst(), run_readonly_sql(), validate_readonly_sql()

### Community 9 - "Community 9"
Cohesion: 0.23
Nodes (8): confirmEquivalent(), fetchComparison(), uploadVendorQuote(), App(), RfxCopilotPanel(), UploadVendorModal(), handleSubmit(), theme

### Community 10 - "Community 10"
Cohesion: 0.22
Nodes (6): _dataset_root(), main(), score_vendor(), _within_tol(), _dataset_root(), test_dataset_files_and_ground_truth_structure()

### Community 11 - "Community 11"
Cohesion: 0.23
Nodes (12): askAnalyst(), exportAnalystCsv(), AnalystPanel(), submitQuestion(), ChartCard(), MarkdownAnswer(), parseTableRow(), renderInlineMarkdown() (+4 more)

### Community 12 - "Community 12"
Cohesion: 0.73
Nodes (5): formatInr(), toNumber(), ComparisonTable(), getCellAmount(), isLineComparableForVendor()

### Community 13 - "Community 13"
Cohesion: 0.53
Nodes (5): GroupCellExpired(), QuestionnairePanel(), QuestionnairePanelProps, statusBadge(), RfxQuestion

## Knowledge Gaps
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `process_vendor()` connect `Community 0` to `Community 1`, `Community 10`, `Community 4`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.07764876632801161 - nodes in this community are weakly interconnected._
- **Why does `parse_document()` connect `Community 2` to `Community 1`, `Community 4`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.13548387096774195 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.13793103448275862 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.12307692307692308 - nodes in this community are weakly interconnected._
- **Should `Community 4` be split into smaller, more focused modules?**
  _Cohesion score 0.14855072463768115 - nodes in this community are weakly interconnected._