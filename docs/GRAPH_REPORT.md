# Graph Report - aerchain  (2026-12-04)

## Corpus Check
- 126 files · ~209,716 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 5, .example 1, .cmd 1)

## Summary
- 1842 nodes · 4029 edges · 107 communities (99 shown, 8 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 123 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `09dc960b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- test_analyst.py
- routes.py
- parser.py
- pathlib
- pipeline.py
- bid.ts
- guardrails.py
- ProvenanceDrawer.tsx
- analyst.py
- App.tsx
- ProcessedVendor
- AnalystPanel.tsx
- live-browser.js
- QuestionnairePanel.tsx
- modern-screenshot.umd.js
- connectSSE
- renderDesignVisual
- showToast
- startVariantObserver
- setLiveState
- initGlobalBar
- el
- live.md
- createLiveBrowserDomHelpers
- backend
- mountSvelteComponentVariant
- Responsive Design
- SKILL.md
- updatePendingCounter
- Decisions
- package.json
- handleGo
- pages.yml
- captureElementToBlob
- Communities (19 total, 5 thin omitted)
- animate.md
- onboard.md
- new-work.md
- initPageChat
- Impeccable Asset Producer
- The Toolkit
- createLiveBrowserSessionState
- showBar
- resolveLiveInjectionAnchor
- steps
- compilerOptions
- @mantine/core
- actOnAgentTarget
- onAnnotDown
- Generate Report
- audit.native.md
- Handle `generate`
- new-work-world.md
- New visual work
- optimize.md
- AGENTS.md
- critique.md
- Scan mode (approach C: auto-extract, then confirm descriptive language)
- startVoice
- Simplify the Design
- Hardening Dimensions
- focusSteerChat
- Bid Leveller
- clarify.md
- Generate Combined Critique Report
- Nielsen's 10 Heuristics
- document.md
- polish.md
- quieter.md
- Cognitive Load Assessment
- Init flow
- Common Cognitive Load Violations
- doctor.md
- iOS platform
- Operate mode depth (and Read notes)
- Shape
- typeset.md
- Bid Leveller
- Trap Breakdown
- adapt.native.md
- Android platform
- colorize.md
- Persona-Based Design Testing
- Extract Flow
- Impeccable Finish Reviewer
- Impeccable Manual Edit Applier
- Impeccable Finish Reviewer
- Impeccable Manual Edit Applier
- live-browser-ignores.js
- README.md
- Impeccable Motion Reviewer
- bolder.md
- Running it
- Impeccable Documenter
- Impeccable Documenter
- Visualize: Direction Comps & Asset Production
- syncInsertCreateButton
- Scoring the report
- renovate.json
- Synthetic Dataset (`RFX-2026-ITHW-042`)
- hasTextRows

## God Nodes (most connected - your core abstractions)
1. `connectSSE()` - 38 edges
2. `setLiveState()` - 34 edges
3. `showToast()` - 33 edges
4. `resumeSession()` - 33 edges
5. `initGlobalBar()` - 30 edges
6. `el()` - 29 edges
7. `buildInsertConfigureRow()` - 28 edges
8. `handleKeyDown()` - 28 edges
9. `cleanup()` - 27 edges
10. `injectSvelteComponentsFromManifest()` - 26 edges

## Surprising Connections (you probably didn't know these)
- `Surprising Connections (you probably didn't know these)` --references--> `export_sql_to_csv()`  [INFERRED]
  docs/GRAPH_REPORT.md → backend/app/services/analyst.py
- `God Nodes (most connected - your core abstractions)` --references--> `run_analyst()`  [INFERRED]
  docs/GRAPH_REPORT.md → backend/app/services/analyst.py
- `Surprising Connections (you probably didn't know these)` --references--> `run_analyst()`  [INFERRED]
  docs/GRAPH_REPORT.md → backend/app/services/analyst.py
- `God Nodes (most connected - your core abstractions)` --references--> `normalise_claim_to_rfx_line()`  [INFERRED]
  docs/GRAPH_REPORT.md → backend/app/services/normaliser.py
- `God Nodes (most connected - your core abstractions)` --references--> `parse_document()`  [INFERRED]
  docs/GRAPH_REPORT.md → backend/app/services/parser.py

## Import Cycles
- None detected.

## Communities (107 total, 8 thin omitted)

### Community 0 - "test_analyst.py"
Cohesion: 0.22
Nodes (16): CommercialTerms, NormalisedLine, QuestionnaireAnswer, RawClaimLine, SourceReference, SpecAttributes, VendorExtraction, normalise_claim_to_rfx_line() (+8 more)

### Community 1 - "routes.py"
Cohesion: 0.11
Nodes (33): analyst_export(), analyst_query(), AnalystExportRequest, AnalystQuestionRequest, clear_vendors(), _comparison_payload(), confirm_equivalent(), ConfirmEquivalentRequest (+25 more)

### Community 2 - "parser.py"
Cohesion: 0.10
Nodes (17): _ingest_eml(), ingest_file(), _ingest_image(), ingest_vendor_directory(), _ingest_xlsx(), IngestedArtifact, parse_document(), _parse_with_docling_serve() (+9 more)

### Community 3 - "pathlib"
Cohesion: 0.31
Nodes (5): generate_outbox_emls(), RfxDraft, RfxDraftLine, RfxDraftQuestion, test_generate_outbox_emls()

### Community 4 - "pipeline.py"
Cohesion: 0.10
Nodes (12): _chunk_text(), extract_vendor_claims(), LineClaimBatch, VendorHeaderAndQA, _cache_dir(), _cache_key(), extract_structured(), _extract_rfx_id() (+4 more)

### Community 5 - "bid.ts"
Cohesion: 0.15
Nodes (15): RfxCopilotPanelProps, AnalystChartSeries, AnalystQueryResult, CommercialTerms, ConfidenceLevel, MatchType, OutboxEmlFile, ProjectRfxSummary (+7 more)

### Community 6 - "guardrails.py"
Cohesion: 0.13
Nodes (6): require_llm_access(), reset_rate_limiter(), health(), HealthResponse, test_app_password_gate(), test_rate_limit_enforced()

### Community 7 - "ProvenanceDrawer.tsx"
Cohesion: 0.21
Nodes (18): formatInr(), formatRawMoney(), toNumber(), BoxWithTitle(), ClarificationsDrawer(), ClarificationsDrawerProps, ComparisonTable(), ComparisonTableProps (+10 more)

### Community 8 - "analyst.py"
Cohesion: 0.19
Nodes (10): AnalystResponse, ChartSeries, ChartSpec, export_sql_to_csv(), QueryResult, run_analyst(), run_readonly_sql(), validate_readonly_sql() (+2 more)

### Community 9 - "App.tsx"
Cohesion: 0.13
Nodes (21): activateRfx(), clearVendors(), confirmEquivalent(), createProject(), draftRfx(), fetchComparison(), fetchProjects(), inrFormatter (+13 more)

### Community 10 - "ProcessedVendor"
Cohesion: 0.18
Nodes (8): _dataset_root(), main(), score_vendor(), _within_tol(), process_vendor(), ProcessedVendor, _dataset_root(), test_dataset_files_and_ground_truth_structure()

### Community 11 - "AnalystPanel.tsx"
Cohesion: 0.23
Nodes (12): askAnalyst(), exportAnalystCsv(), AnalystPanel(), submitQuestion(), ChartCard(), MarkdownAnswer(), parseTableRow(), renderInlineMarkdown() (+4 more)

### Community 12 - "live-browser.js"
Cohesion: 0.04
Nodes (83): absolutizeUrls(), addManualContextText(), applyPlaceholderSizingStyles(), bindEditBadgeProxy(), bufferToBase64(), buildPlaceholderResizeHandles(), canRestoreManualEditElement(), collectFontCssText() (+75 more)

### Community 13 - "QuestionnairePanel.tsx"
Cohesion: 0.53
Nodes (5): GroupCellExpired(), QuestionnairePanel(), QuestionnairePanelProps, statusBadge(), RfxQuestion

### Community 19 - "modern-screenshot.umd.js"
Cohesion: 0.09
Nodes (53): ae(), be(), bt(), Ce(), Ct(), de(), dt(), _e() (+45 more)

### Community 20 - "connectSSE"
Cohesion: 0.10
Nodes (44): abortSvelteComponentInjection(), applySavedSessionMeta(), clampVariantIndex(), connectSSE(), enterRecoveryWaitingForAnchor(), findActiveSessionSummary(), findAdoptableServerSession(), findAnyVariantsWrapper() (+36 more)

### Community 21 - "renderDesignVisual"
Cohesion: 0.07
Nodes (44): buildCollapsible(), buildColorModels(), buildDesignHeader(), buildListHtml(), buildRadiiModels(), buildTypographyModels(), copyToClipboard(), cssSafe() (+36 more)

### Community 22 - "showToast"
Cohesion: 0.08
Nodes (41): abandonForeignSession(), abandonSupersededGo(), buildInsertPlaceholderSnapshotFromDom(), cleanup(), clearHandled(), clearMountErrorCard(), clearScrollY(), clearSession() (+33 more)

### Community 23 - "startVariantObserver"
Cohesion: 0.10
Nodes (42): applyParamDefaults(), applyParamValue(), applyPlaceholderDimensions(), applySavedParamValues(), buildParamsPanel(), closedClipPath(), completeParameterGenerationIfReady(), completeParameterPublication() (+34 more)

### Community 24 - "setLiveState"
Cohesion: 0.15
Nodes (41): applyLiveBarPreference(), beginNewLiveConfiguration(), cancelEditing(), cancelEditingToPicking(), cancelInsertConfigure(), cleanupAcceptedSession(), clearAnnotations(), clearInsertPicking() (+33 more)

### Community 25 - "initGlobalBar"
Cohesion: 0.11
Nodes (30): agentHasWorkInFlight(), agentStatusText(), barPaletteForTheme(), brandMarkSvg(), buildSteerProcessingDots(), buildSteerQueueHint(), detectPageTheme(), ensureAgentPollTooltip() (+22 more)

### Community 26 - "el"
Cohesion: 0.14
Nodes (31): bindConfigureCountPillTooltip(), bindConfigureInlineControlHover(), bindConfigureModifierPillHover(), buildConfigureActionControl(), buildConfigureCountControl(), buildConfigureRow(), buildConfigureSubmitButton(), buildConfigureTrailingCluster() (+23 more)

### Community 27 - "live.md"
Cohesion: 0.07
Nodes (26): Step 1: Parse the request, Step 2: Reuse the page, then start, Step 3: Generate, Step 4: Accept and close, Cleanup, Exit, First-time setup, Handle `accept` (+18 more)

### Community 28 - "createLiveBrowserDomHelpers"
Cohesion: 0.11
Nodes (24): collectEditableTextRows(), visit(), createLiveBrowserDomHelpers(), activeElementDeep(), cloneWithoutChrome(), copyTextViaSelection(), cssId(), liveUiRoot() (+16 more)

### Community 29 - "backend"
Cohesion: 0.09
Nodes (27): build, depends_on, env_file, healthcheck, ports, volumes, context, dockerfile (+19 more)

### Community 30 - "mountSvelteComponentVariant"
Cohesion: 0.12
Nodes (27): acceptedDomAlreadyClean(), applyOriginalAttrsToSvelteAnchor(), clearHandledWrapperReloadStamp(), commitAcceptedSvelteComponentToDom(), commitAcceptedVariantToDom(), componentModuleCandidates(), deferredRecoverySuperseded(), describeMountFailure() (+19 more)

### Community 31 - "Responsive Design"
Cohesion: 0.08
Nodes (25): Assess Adaptation Challenge, Breakpoints: Content-Driven, Content Adaptation, Desktop Adaptation (Mobile → Desktop), Detect Input Method, Not Just Screen Size, Email Adaptation (Web → Email), Implement Adaptations, Layout Adaptation Patterns (+17 more)

### Community 32 - "SKILL.md"
Cohesion: 0.08
Nodes (20): Craft floor, Refuse, Verify, /impeccable foundations, What "done" means, With an id: fix that one item, Without an argument: the roadmap, Constraints (+12 more)

### Community 33 - "updatePendingCounter"
Cohesion: 0.18
Nodes (26): clearStoredManualApplyState(), fetchPendingCount(), handleManualEditActivity(), hidePendingApplyDock(), manualApplyLoadingText(), manualApplyStateKey(), manualEditEventForCurrentPage(), numberOrNull() (+18 more)

### Community 34 - "Decisions"
Cohesion: 0.08
Nodes (25): D0: Name, D10: Evaluation, D11: Tests and CI kept small, D12: Deployment, D13: Repository hygiene, D14: Spending-cap guardrails and LLM caching, D15: Evaluation and observability scope, D16: Project -> RFx hierarchy and skipping per-project RAG for MVP (+17 more)

### Community 35 - "package.json"
Cohesion: 0.10
Nodes (23): @mantine/hooks@^9.0.0, react-dom@19.3.1, devDependencies, @types/react@19.3.3, @types/react-dom@19.3.0, typescript@7.0.2, vite@8.4.1, @vitejs/plugin-react@6.3.1 (+15 more)

### Community 36 - "handleGo"
Cohesion: 0.13
Nodes (25): applyEditing(), buildLocatorForLeaf(), buildPickedAnchorSnapshot(), copyEditContainerContext(), copyEditLeafContext(), disableInlineEdit(), documentRefClassSuffix(), documentRefForElement() (+17 more)

### Community 37 - "pages.yml"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, environment, runs-on, steps, name, url (+16 more)

### Community 38 - "captureElementToBlob"
Cohesion: 0.11
Nodes (23): averageRgb01(), captureAndEmit(), captureChromeNodes(), captureElementFromRenderedAncestor(), captureElementToBlob(), checkpointPayload(), compileShader(), cssColorToRgb01() (+15 more)

### Community 39 - "Communities (19 total, 5 thin omitted)"
Cohesion: 0.09
Nodes (22): Communities (19 total, 5 thin omitted), Community 0 - "Community 0", Community 10 - "Community 10", Community 11 - "Community 11", Community 12 - "Community 12", Community 13 - "Community 13", Community 1 - "Community 1", Community 2 - "Community 2" (+14 more)

### Community 40 - "animate.md"
Cohesion: 0.09
Nodes (20): Accessibility and control, Choose material by meaning, Find the job, Hover, Implement to the runtime, Set the motion thesis, Timing and easing, Verify (+12 more)

### Community 41 - "onboard.md"
Cohesion: 0.09
Nodes (22): Assess Onboarding Needs, Context Over Ceremony, Contextual Help, Design Onboarding Experiences, Documentation & Help, Empty State Design, Feature Discovery & Adoption, Guided Tours & Walkthroughs (+14 more)

### Community 42 - "new-work.md"
Cohesion: 0.12
Nodes (13): Craft (deprecated alias), Apply, Live-mode signature params, Set the spatial thesis, Two isolated assessments, Verify, Visitor mode, Comp-led: the comp is a measured contract (+5 more)

### Community 43 - "initPageChat"
Cohesion: 0.21
Nodes (22): applyGlobalBarLabelState(), armPageChatForTyping(), clearSteerAwaitTimer(), collapsePageChat(), expandPageChat(), focusPageChatInput(), globalBarModeToggles(), initPageChat() (+14 more)

### Community 44 - "Impeccable Asset Producer"
Cohesion: 0.10
Nodes (18): Core Rule, Decision Comps, Impeccable Asset Producer, Input Contract, Output Contract, Review handoff, The job, Act on the receipt (+10 more)

### Community 45 - "The Toolkit"
Cohesion: 0.10
Nodes (20): Animate complex properties, Assess What "Extraordinary" Means Here, For data-heavy interfaces, For functional UI, For performance-critical UI, For visual/marketing surfaces, Implement with Discipline, Interact with the device (+12 more)

### Community 46 - "createLiveBrowserSessionState"
Cohesion: 0.19
Nodes (17): createLiveBrowserSessionState(), clearHandled(), clearScrollY(), clearSession(), isHandled(), loadSession(), markHandled(), nextCheckpointRevision() (+9 more)

### Community 47 - "showBar"
Cohesion: 0.16
Nodes (19): actionLabel(), applyConfigureBarChrome(), buildConfirmedRow(), buildCyclingRow(), buildDots(), buildGeneratingRow(), buildSavingRow(), cycleVariant() (+11 more)

### Community 48 - "resolveLiveInjectionAnchor"
Cohesion: 0.16
Nodes (19): buildSvelteExpressionTextMap(), buildSveltePropValuesFromLiveElement(), buildSveltePropValuesV2(), cloneWithoutElements(), collectTextNodes(), collectVisibleTexts(), cssEscapeIdent(), elementMatchesOriginalMarkup() (+11 more)

### Community 49 - "steps"
Cohesion: 0.11
Nodes (18): defaults, runs-on, steps, run, jobs, backend-lint-and-test, name, on (+10 more)

### Community 50 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+9 more)

### Community 51 - "@mantine/core"
Cohesion: 0.18
Nodes (14): dependencies, @mantine/core@^9.0.0, react@19.3.1, @tabler/icons-react@^3.55.0, uploadVendorQuote(), ProjectsHubProps, UploadVendorModal(), handleSubmit() (+6 more)

### Community 52 - "actOnAgentTarget"
Cohesion: 0.29
Nodes (17): actOnAgentTarget(), agentTargetBusyReason(), agentTargetOverlayGone(), agentTargetTaken(), claimAgentTarget(), claimAndActOnAgentTarget(), declineAgentTargetBusy(), declineAgentTargetUnresolvable() (+9 more)

### Community 53 - "onAnnotDown"
Cohesion: 0.20
Nodes (17): beginEditPin(), buildAnnotationsForCapture(), buildPinElement(), cancelEditingPin(), clampPlaceholderSize(), finalizeEditingPin(), initAnnotOverlay(), localCoords() (+9 more)

### Community 54 - "Generate Report"
Cohesion: 0.12
Nodes (15): 1. Accessibility (A11y), 2. Performance, 3. Theming, 4. Responsive Design, 5. Implementation Integrity (CRITICAL), Audit Health Score, Detailed Findings by Severity, Diagnostic Scan (+7 more)

### Community 55 - "audit.native.md"
Cohesion: 0.12
Nodes (15): 1. Accessibility (VoiceOver / TalkBack), 2. Performance, 3. Appearance & Theming, 4. Platform Conformance (CRITICAL), 5. Adaptivity, Audit Health Score, Detailed Findings by Severity, Diagnostic Scan (+7 more)

### Community 56 - "Handle `generate`"
Cohesion: 0.12
Nodes (16): 1. Read the screenshot (if present), 2. Wrap the element, 3. Load the action's reference, 4. Plan three variants: identity first, then mode, then axes, 5. Apply the freeform prompt (if present), 6. Deliver variants, 7. Parameters (composition-sized, 0-4 per variant), 8. Signal done (+8 more)

### Community 57 - "new-work-world.md"
Cohesion: 0.13
Nodes (11): Comps, Directions, Operate, Comps, Directions, Persuade and Experience, Comps, Directions (+3 more)

### Community 58 - "New visual work"
Cohesion: 0.14
Nodes (14): 1. Decide what is already true, 2. Ask what will change the work, 3. Choose the right amount of invention, 4. Commit the world, 5. Record the decision, 6. Build with full commitment, 7. Inspect and finish, Both paths (+6 more)

### Community 59 - "optimize.md"
Cohesion: 0.14
Nodes (13): Animation Performance, Assess Performance Issues, Core Web Vitals Optimization, Cumulative Layout Shift (CLS < 0.1), Interaction to Next Paint (INP < 200ms), Largest Contentful Paint (LCP < 2.5s), Loading Performance, Network Optimization (+5 more)

### Community 60 - "AGENTS.md"
Cohesion: 0.15
Nodes (11): Code style, Definition of done, Final deliverables to produce, Hard rules, Security and hygiene, Stack, Testing, Time and scope (+3 more)

### Community 61 - "critique.md"
Cohesion: 0.15
Nodes (12): Action Summary, Ask the User, Assessment A: Design Review, Assessment B: Detector + Browser Evidence, Assessment Orchestration, Deliver the Report, Hard Invariants, Persist the Snapshot (+4 more)

### Community 62 - "Scan mode (approach C: auto-extract, then confirm descriptive language)"
Cohesion: 0.15
Nodes (13): Component translation rules, Narrative mapping, Scan mode (approach C: auto-extract, then confirm descriptive language), Schema, Step 1: Find the design assets, Step 2: Auto-extract what can be auto-extracted, Step 2b: Stage the frontmatter, Step 3: Ask the user for qualitative language (+5 more)

### Community 63 - "startVoice"
Cohesion: 0.26
Nodes (13): configureVoiceContext(), finishVoiceSession(), isEmbeddedPreviewBrowser(), releaseVoiceEngine(), startVoice(), steerSpeechRecognitionCtor(), steerVoiceErrorMessage(), steerVoiceUnavailableMessage() (+5 more)

### Community 64 - "Simplify the Design"
Cohesion: 0.17
Nodes (11): Assess Current State, Code Simplification, Content Simplification, Document Removed Complexity, Information Architecture, Interaction Simplification, Layout Simplification, Plan Simplification (+3 more)

### Community 65 - "Hardening Dimensions"
Cohesion: 0.17
Nodes (11): Accessibility Resilience, Assess Hardening Needs, Edge Cases & Boundary Conditions, Error Handling, Hardening Dimensions, Input Validation & Sanitization, Internationalization (i18n), Performance Resilience (+3 more)

### Community 67 - "focusSteerChat"
Cohesion: 0.29
Nodes (12): attachSteerFocusDebug(), attachSteerFocusGuard(), clearSteerFocusRecoverTimer(), focusConfigureInput(), focusSteerChat(), notePagePointerDown(), pageHasHostTextSelection(), scheduleSteerFocusRecover() (+4 more)

### Community 68 - "Bid Leveller"
Cohesion: 0.18
Nodes (10): Architecture: The LLM Reads, Code Calculates, Artefacts, Bid Leveller, Deliberately left out, Deliberately Left Out & Where to Look Next, Handling the Ugly Edges, Key Architectural Decisions (`DECISIONS.md`), MVP vs. Production Architecture (+2 more)

### Community 69 - "clarify.md"
Cohesion: 0.18
Nodes (10): Actions and navigation, Audit the language, Errors and permissions, Forms, Help and instructional text, Loading, empty, and success states, Rewrite by function, Set the message hierarchy (+2 more)

### Community 70 - "Generate Combined Critique Report"
Cohesion: 0.18
Nodes (11): All Findings, Design Health Score, Design Specificity Verdict, Generate Combined Critique Report, Minor Observations, Overall Impression, Persona Red Flags, Priority Issues (+3 more)

### Community 71 - "Nielsen's 10 Heuristics"
Cohesion: 0.18
Nodes (11): 10. Help and Documentation, 1. Visibility of System Status, 2. Match Between System and Real World, 3. User Control and Freedom, 4. Consistency and Standards, 5. Error Prevention, 6. Recognition Rather Than Recall, 7. Flexibility and Efficiency of Use (+3 more)

### Community 72 - "document.md"
Cohesion: 0.18
Nodes (10): Pitfalls, Seed mode, Step 1: Route through new-work's workshop, Step 2: Write seed DESIGN.md, Step 3: Confirm, Style guidelines, The frontmatter: token schema, The markdown body: eight sections (canonical order) (+2 more)

### Community 73 - "polish.md"
Cohesion: 0.18
Nodes (10): 1. Establish the system, 2. Gather the evidence, 3. Triage, 4. Polish the whole path, 5. Verify and finish, Color, imagery, and icons, Content and code, Flow and hierarchy (+2 more)

### Community 74 - "quieter.md"
Cohesion: 0.18
Nodes (10): Assess Current State, Color Refinement, Composition Refinement, Motion Reduction, Plan Refinement, Refine the Design, Simplification, Verify Quality (+2 more)

### Community 75 - "Cognitive Load Assessment"
Cohesion: 0.20
Nodes (9): Cognitive Load Assessment, Cognitive Load Checklist, Critique rubric, Extraneous Load: Bad Design, Germane Load: Learning Effort, Heuristics Scoring Guide, Intrinsic Load: The Task Itself, The Working Memory Rule (+1 more)

### Community 76 - "Init flow"
Cohesion: 0.20
Nodes (10): Completion gate, Init flow, Step 1: Load current state, Step 2: Explore the project, Step 3: Interview for product truth, Step 4: Write PRODUCT.md, Step 5: Record workflow defaults, Step 6: Wrap up or resume (+2 more)

### Community 77 - "Common Cognitive Load Violations"
Cohesion: 0.22
Nodes (9): 1. The Wall of Options, 2. The Memory Bridge, 3. The Hidden Navigation, 4. The Jargon Barrier, 5. The Visual Noise Floor, 6. The Inconsistent Pattern, 7. The Multi-Task Demand, 8. The Context Switch (+1 more)

### Community 78 - "doctor.md"
Cohesion: 0.22
Nodes (8): Monorepo notes, Opting out of the boot check, Step 1: Run the pass, Step 2: Act by severity, Step 3: Deprecated fields are binding, Step 4: Do not overclaim on truth drift, Step 5: Compact DESIGN.md only with consent, What this owns, and what it does not

### Community 79 - "iOS platform"
Cohesion: 0.22
Nodes (9): Color & materials, Components & controls, iOS platform, Layout & structure, Motion, The iOS slop test, Touch targets, Typography (+1 more)

### Community 80 - "Operate mode depth (and Read notes)"
Cohesion: 0.22
Nodes (9): Color, Components, Layout, Motion, Operate mode depth (and Read notes), Product constraints, Product permissions, The product slop test (+1 more)

### Community 81 - "Shape"
Cohesion: 0.22
Nodes (8): Cadence, Confirm and stop, Phase 1: Discovery interview, Phase 2: Resolve the design direction, Phase 3: Write the brief, Round 1: purpose, people, and outcome, Round 2: material, behavior, and boundaries, Shape

### Community 82 - "typeset.md"
Cohesion: 0.22
Nodes (8): Apply, Line breaks, Live-mode signature params, Optical alignment, Set the system, Two isolated assessments, Verify, Visitor mode

### Community 83 - "Bid Leveller"
Cohesion: 0.22
Nodes (9): Bid Leveller, Evaluation, How it works, Known limits, Licence, Not built, next, Stack, Status (+1 more)

### Community 84 - "Trap Breakdown"
Cohesion: 0.25
Nodes (7): Extraction & Normalisation Evaluation Report, Trap Breakdown, V1 (xlsx), V2 (pdf), V3 (docx), V4 (image+pdf), V5_HOLDOUT (eml+pdf)

### Community 85 - "adapt.native.md"
Cohesion: 0.25
Nodes (7): Adaptation Strategies, Assess Adaptation Challenge, Implement & Verify, Orientation & foldables, Phone → Tablet (iPad / large screens), Platform → platform (iOS ↔ Android), Web → native (porting a website or web app)

### Community 86 - "Android platform"
Cohesion: 0.25
Nodes (8): Android platform, Color & theming, Components & motion, Layout & structure, The Android slop test, Touch targets, Typography, Verifying the build

### Community 87 - "colorize.md"
Cohesion: 0.25
Nodes (7): Apply at system scale, Audit before choosing, Choose a strategy, Contrast and perception, Live-mode signature params, Verify, Visitor mode

### Community 88 - "Persona-Based Design Testing"
Cohesion: 0.25
Nodes (8): 1. Impatient Power User: "Alex", 2. Confused First-Timer: "Jordan", 3. Accessibility-Dependent User: "Sam", 4. Deliberate Stress Tester: "Riley", 5. Distracted Mobile User: "Casey", Persona-Based Design Testing, Project-Specific Personas, Selecting Personas

### Community 89 - "Extract Flow"
Cohesion: 0.25
Nodes (7): Extract Flow, Step 1: Discover the Design System, Step 2: Identify Patterns, Step 3: Plan Extraction, Step 4: Extract & Enrich, Step 5: Migrate, Step 6: Document

### Community 90 - "Impeccable Finish Reviewer"
Cohesion: 0.29
Nodes (6): Checks, in order, Disposition, Impeccable Finish Reviewer, Input Contract, Output Contract, Verdict Pass

### Community 91 - "Impeccable Manual Edit Applier"
Cohesion: 0.29
Nodes (6): Checks, Entry Atomicity, Impeccable Manual Edit Applier, Input Contract, Output Contract, Workflow

### Community 92 - "Impeccable Finish Reviewer"
Cohesion: 0.29
Nodes (6): Checks, in order, Disposition, Impeccable Finish Reviewer, Input Contract, Output Contract, Verdict Pass

### Community 93 - "Impeccable Manual Edit Applier"
Cohesion: 0.29
Nodes (6): Checks, Entry Atomicity, Impeccable Manual Edit Applier, Input Contract, Output Contract, Workflow

### Community 94 - "live-browser-ignores.js"
Cohesion: 0.52
Nodes (6): globToRegex(), matchesScope(), normalizeIgnoreRule(), normalizeIgnoreValue(), pageCandidates(), resolveDetectIgnores()

### Community 95 - "README.md"
Cohesion: 0.33
Nodes (3): Core Procurement Scenarios, Demo Questions for Bid Leveller, Off-Script & Edge-Case Questions

### Community 96 - "Impeccable Motion Reviewer"
Cohesion: 0.33
Nodes (5): Checks, in order, Impeccable Motion Reviewer, Input Contract, Output Contract, Verdict Pass

### Community 97 - "bolder.md"
Cohesion: 0.33
Nodes (5): Before you finish, Scope is sovereign, The amplification, The skeleton test, Why it reads flat

### Community 98 - "Running it"
Cohesion: 0.33
Nodes (6): 1. Configure environment, 2. Start the full stack (Docling Serve + FastAPI + React UI), 3. Run lint & unit tests, 4. Run the extraction & matching evaluation (on demand), 5. Demo questions, Running it

### Community 99 - "Impeccable Documenter"
Cohesion: 0.40
Nodes (4): Impeccable Documenter, Input Contract, Output Contract, Workflow

### Community 100 - "Impeccable Documenter"
Cohesion: 0.40
Nodes (4): Impeccable Documenter, Input Contract, Output Contract, Workflow

### Community 101 - "Visualize: Direction Comps & Asset Production"
Cohesion: 0.40
Nodes (5): After approval: the comp becomes a spec, Generate three compositional options, One approval point, Plates and provenance, Visualize: Direction Comps & Asset Production

### Community 102 - "syncInsertCreateButton"
Cohesion: 0.50
Nodes (5): canCreateInsert(), hideInsertCreateTooltip(), insertCreateDisabledReason(), insertCreateGateState(), syncInsertCreateButton()

### Community 103 - "Scoring the report"
Cohesion: 0.50
Nodes (4): Issue Severity (P0–P3), Reference Material, Score Summary, Scoring the report

### Community 104 - "renovate.json"
Cohesion: 0.50
Nodes (3): local>deadrat-in/.github:renovate-config, extends, $schema

## Knowledge Gaps
- **1 isolated node(s):** `local>deadrat-in/.github:renovate-config`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 688 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `God Nodes (most connected - your core abstractions)` connect `routes.py` to `test_analyst.py`, `parser.py`, `Communities (19 total, 5 thin omitted)`, `analyst.py`, `App.tsx`, `ProcessedVendor`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `initGlobalBar()` (e.g. with `hideAgentPollTooltip()` and `onDetectMessage()`) actually correct?**
  _`initGlobalBar()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **What connects `local>deadrat-in/.github:renovate-config` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `routes.py` be split into smaller, more focused modules?**
  _Cohesion score 0.11304347826086956 - nodes in this community are weakly interconnected._
- **Why does `Critique rubric` connect `Cognitive Load Assessment` to `Persona-Based Design Testing`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **Should `parser.py` be split into smaller, more focused modules?**
  _Cohesion score 0.09513742071881606 - nodes in this community are weakly interconnected._
- **Why does `App()` connect `App.tsx` to `routes.py`, `ProvenanceDrawer.tsx`, `AnalystPanel.tsx`, `QuestionnairePanel.tsx`, `@mantine/core`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._