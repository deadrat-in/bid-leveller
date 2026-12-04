export type ConfidenceLevel = "verified" | "assumed" | "needs_review";
export type MatchType = "exact" | "equivalent" | "not_comparable" | "missing";

export interface SourceReference {
  file: string;
  location: string;
  excerpt: string;
}

export interface SpecAttributes {
  brand: string | null;
  model: string | null;
  cpu: string | null;
  ram_gb: number | null;
  storage_gb: number | null;
  screen_inches: number | null;
  poe_watts: number | null;
  warranty_years: number | null;
  support_sla: string | null;
  other: Record<string, string>;
}

export interface RawClaimLine {
  vendor_line_ref: string | null;
  raw_description: string;
  category_hint: string | null;
  raw_quoted_rate: string | number | null;
  raw_currency: string;
  raw_billing_basis: string;
  pack_size: number;
  term_years: number | null;
  raw_qty: string | number | null;
  gst_included: boolean | null;
  gst_rate: string | number | null;
  is_bundled_foc: boolean;
  specs: SpecAttributes;
  source: SourceReference;
  confidence: ConfidenceLevel;
  assumption: string | null;
}

export interface CommercialTerms {
  currency: string;
  quote_date: string | null;
  valid_until: string | null;
  expired: boolean;
  gst_included: boolean | null;
  gst_rate: string | number;
  freight_pct: string | number | null;
  freight_flat_inr: string | number | null;
  volume_discount_pct: string | number;
  volume_discount_excludes: string[];
  payment_terms: string | null;
  delivery_lead_time: string | null;
  source: SourceReference | null;
}

export interface QuestionnaireAnswer {
  question_id: string;
  question: string;
  status: "Pass" | "Fail" | "Partial" | "Missing";
  evidence: string;
  source: SourceReference | null;
}

export interface VendorExtraction {
  vendor_id: string;
  vendor_name: string;
  commercial_terms: CommercialTerms;
  lines: RawClaimLine[];
  questionnaire: QuestionnaireAnswer[];
  overall_eligible: boolean;
  warnings: string[];
}

export interface NormalisedLine {
  rfx_line_id: string;
  rfx_description: string;
  rfx_qty: number;
  quoted: boolean;
  match_type: MatchType;
  match_confidence: number;
  match_reason: string | null;
  buyer_confirmed_equivalent: boolean;
  normalized_unit_inr_ex_gst: string | number | null;
  normalized_line_total_inr_ex_gst: string | number | null;
  normalized_line_total_inr_incl_gst: string | number | null;
  confidence: ConfidenceLevel;
  assumptions: string[];
  needs_clarification: boolean;
  clarification_draft: string | null;
  raw_claim: RawClaimLine | null;
}

export interface SourceFileInfo {
  filename: string;
  kind: string;
}

export interface ProcessedVendor {
  vendor_id: string;
  vendor_name: string;
  extraction: VendorExtraction;
  lines: NormalisedLine[];
  source_files?: SourceFileInfo[];
  quoted_count: number;
  total_rfx_lines: number;
  coverage_pct: number;
  total_ex_gst_inr: string | number;
  total_incl_gst_inr: string | number;
}

export interface RfxLine {
  line_id: string;
  category: string;
  item: string;
  spec: string;
  qty: number;
  uom: string;
  target_inr?: number;
}

export interface RfxQuestion {
  q_id: string;
  question: string;
  mandatory: boolean;
  expected: string;
}

export interface RfxSpec {
  rfx_id: string;
  title: string;
  issue_date: string;
  submission_deadline: string;
  evaluation_date: string;
  base_currency: string;
  fx_rates_to_inr: Record<string, number>;
  standard_gst_rate: number;
  delivery_location: string;
  mandatory_questionnaire: RfxQuestion[];
  lines: RfxLine[];
}

export interface FxRatesInfo {
  INR: number;
  USD: number;
  EUR: number;
  rate_date: string;
}

export interface ComparisonResponse {
  rfx: RfxSpec;
  fx_rates: FxRatesInfo;
  vendors: ProcessedVendor[];
}

export interface AnalystQueryResult {
  sql: string;
  columns: string[];
  rows: (string | number | boolean | null)[][];
  row_count: number;
  error: string | null;
}

export interface AnalystChartSeries {
  name: string;
  values: number[];
}

export interface AnalystChartSpec {
  title: string;
  chart_type: string;
  labels: string[];
  series: AnalystChartSeries[];
  unit: string;
}

export interface AnalystResponse {
  question: string;
  answer: string;
  queries: AnalystQueryResult[];
  charts: AnalystChartSpec[];
}

export interface RfxDraft {
  rfx_id: string;
  title: string;
  delivery_location: string;
  base_currency: string;
  payment_terms: string;
  submission_deadline: string;
  lines: RfxLine[];
  mandatory_questionnaire: RfxQuestion[];
}

export interface OutboxEmlFile {
  filename: string;
  to: string;
  subject: string;
  content: string;
}

export interface ProjectRfxSummary {
  rfx_id: string;
  title: string;
  delivery_location: string;
  line_count: number;
  vendor_count: number;
  is_sample: boolean;
}

export interface ProjectSummary {
  project_id: string;
  name: string;
  description: string;
  is_sample: boolean;
  rfxs: ProjectRfxSummary[];
}

export interface ProjectsListResponse {
  active_project_id: string | null;
  active_rfx_id: string | null;
  projects: ProjectSummary[];
}
