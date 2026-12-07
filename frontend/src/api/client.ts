import type {
  AnalystResponse,
  ComparisonResponse,
  OutboxEmlFile,
  ProcessedVendor,
  ProjectSummary,
  ProjectsListResponse,
  RfxDraft,
} from "../types/bid";

export const IS_STATIC_DEMO = import.meta.env.VITE_STATIC_DEMO === "true";
const BASE_URL = import.meta.env.BASE_URL || "/";

let _staticProjectsCache: ProjectsListResponse | null = null;
let _staticComparisonCache: ComparisonResponse | null = null;
let _staticAnalystCache: AnalystResponse[] | null = null;

async function loadStaticJson<T>(relPath: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${relPath}`);
  if (!res.ok) {
    throw new Error(`Failed to load static archive data (${relPath})`);
  }
  return res.json() as Promise<T>;
}

async function getStaticAnalystCache(): Promise<AnalystResponse[]> {
  if (!_staticAnalystCache) {
    _staticAnalystCache = await loadStaticJson<AnalystResponse[]>("demo-data/analyst_cache.json");
  }
  return _staticAnalystCache;
}

export function vendorFileUrl(vendorId: string, filename: string): string {
  if (IS_STATIC_DEMO) {
    return `${BASE_URL}demo-files/${encodeURIComponent(vendorId)}/${encodeURIComponent(filename)}`;
  }
  return `/api/vendors/${encodeURIComponent(vendorId)}/files/${encodeURIComponent(filename)}`;
}

export async function fetchComparison(): Promise<ComparisonResponse> {
  if (IS_STATIC_DEMO) {
    if (!_staticComparisonCache) {
      _staticComparisonCache = await loadStaticJson<ComparisonResponse>("demo-data/comparison.json");
    }
    return structuredClone(_staticComparisonCache);
  }
  const res = await fetch("/api/comparison");
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Failed to load comparison (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<ComparisonResponse>;
}

export async function confirmEquivalent(
  vendorId: string,
  rfxLineId: string,
  confirmed: boolean
): Promise<{ status: string; confirmed: boolean }> {
  if (IS_STATIC_DEMO) {
    return { status: "ok", confirmed };
  }
  const res = await fetch("/api/vendors/confirm-equivalent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      vendor_id: vendorId,
      rfx_line_id: rfxLineId,
      confirmed,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Failed to update equivalence (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<{ status: string; confirmed: boolean }>;
}

export async function uploadVendorQuote(
  vendorId: string,
  vendorName: string,
  files: File | File[]
): Promise<ProcessedVendor> {
  if (IS_STATIC_DEMO) {
    throw new Error(
      "Static archive mode (live backend offline). Run locally with podman compose up to ingest new files."
    );
  }
  const form = new FormData();
  form.append("vendor_id", vendorId);
  form.append("vendor_name", vendorName);
  const fileList = Array.isArray(files) ? files : [files];
  for (const f of fileList) {
    form.append("files", f, f.name);
  }

  const res = await fetch("/api/vendors/upload", {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Upload failed (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<ProcessedVendor>;
}

export async function askAnalyst(question: string): Promise<AnalystResponse> {
  if (IS_STATIC_DEMO) {
    const cache = await getStaticAnalystCache();
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
    const target = norm(question);
    const hit = cache.find((item) => norm(item.question) === target);
    if (!hit) {
      throw new Error(
        "Static archive mode: click one of the cached demo questions above, or run locally with podman compose up for live SQL queries."
      );
    }
    return structuredClone(hit);
  }
  const res = await fetch("/api/analyst/query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Analyst query failed (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<AnalystResponse>;
}

export async function exportAnalystCsv(sql: string): Promise<void> {
  if (IS_STATIC_DEMO) {
    const cache = await getStaticAnalystCache();
    const qres = cache.flatMap((a) => a.queries).find((q) => q.sql.trim() === sql.trim());
    if (!qres) {
      throw new Error("Query result not found in static cache.");
    }
    const esc = (v: unknown) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csvLines = [
      qres.columns.map(esc).join(","),
      ...qres.rows.map((row) => row.map(esc).join(",")),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bid_leveller_export.csv";
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const res = await fetch("/api/analyst/export", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sql }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Export failed (${res.status}): ${detail || res.statusText}`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bid_leveller_export.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export async function draftRfx(prompt: string, existing: RfxDraft | null): Promise<RfxDraft> {
  if (IS_STATIC_DEMO) {
    throw new Error(
      "Static archive mode (live backend offline). You can still edit the pre-loaded RFx and download .eml outbox files."
    );
  }
  const res = await fetch("/api/rfx/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, existing }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`RFx draft failed (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<RfxDraft>;
}

export async function sendRfxToOutbox(
  draft: RfxDraft,
  vendorEmails: string[]
): Promise<{ count: number; outbox_dir: string; files: OutboxEmlFile[] }> {
  if (IS_STATIC_DEMO) {
    const linesText = draft.lines
      .map((ln) => `  - ${ln.line_id} | ${ln.category} | ${ln.item} (${ln.spec}) | Qty: ${ln.qty} ${ln.uom}`)
      .join("\n");
    const qaText = draft.mandatory_questionnaire
      .map((q) => `  - ${q.q_id} [${q.mandatory ? "MANDATORY" : "OPTIONAL"}]: ${q.question} (Expected: ${q.expected})`)
      .join("\n");
    const files: OutboxEmlFile[] = vendorEmails
      .map((s) => s.trim())
      .filter(Boolean)
      .map((to, i) => {
        const subject = `[${draft.rfx_id}] Request for Quotation: ${draft.title}`;
        const content = [
          "From: procurement@synthetic-buyer.example",
          `To: ${to}`,
          `Subject: ${subject}`,
          "Content-Type: text/plain; charset=\"utf-8\"",
          "",
          "Dear Supplier,",
          "",
          `RFx ID: ${draft.rfx_id}`,
          `Title: ${draft.title}`,
          `Delivery Location: ${draft.delivery_location}`,
          `Base Currency: ${draft.base_currency} | Payment Terms: ${draft.payment_terms}`,
          `Submission Deadline: ${draft.submission_deadline}`,
          "",
          `Line Items (${draft.lines.length}):`,
          linesText,
          "",
          "Supplier Questionnaire:",
          qaText,
          "",
          "Regards,",
          "Procurement Team (via Bid Leveller)",
        ].join("\n");
        const safe = to.split("@")[0].replace(/[.+]/g, "_");
        return {
          filename: `${draft.rfx_id}_${String(i + 1).padStart(2, "0")}_${safe}.eml`,
          to,
          subject,
          content,
        };
      });
    return { count: files.length, outbox_dir: "browser-download", files };
  }
  const res = await fetch("/api/rfx/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ draft, vendor_emails: vendorEmails }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Outbox send failed (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<{ count: number; outbox_dir: string; files: OutboxEmlFile[] }>;
}

export async function clearVendors(): Promise<ComparisonResponse> {
  const res = await fetch("/api/workspace/clear-vendors", { method: "POST" });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Failed to clear vendors (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<ComparisonResponse>;
}

export async function resetSampleWorkspace(): Promise<ComparisonResponse> {
  if (IS_STATIC_DEMO) {
    return fetchComparison();
  }
  const res = await fetch("/api/workspace/reset-sample", { method: "POST" });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Failed to load sample (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<ComparisonResponse>;
}

export async function deleteVendor(vendorId: string): Promise<ComparisonResponse> {
  const res = await fetch(`/api/vendors/${encodeURIComponent(vendorId)}`, { method: "DELETE" });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Failed to remove vendor (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<ComparisonResponse>;
}

export async function activateRfx(
  draft: RfxDraft,
  projectId?: string
): Promise<ComparisonResponse> {
  const qs = projectId ? `?project_id=${encodeURIComponent(projectId)}` : "";
  const res = await fetch(`/api/rfx/activate${qs}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(draft),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Failed to activate RFx (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<ComparisonResponse>;
}

export async function fetchProjects(): Promise<ProjectsListResponse> {
  if (IS_STATIC_DEMO) {
    if (!_staticProjectsCache) {
      _staticProjectsCache = await loadStaticJson<ProjectsListResponse>("demo-data/projects.json");
    }
    return structuredClone(_staticProjectsCache);
  }
  const res = await fetch("/api/projects");
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Failed to load projects (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<ProjectsListResponse>;
}

export async function createProject(name: string, description: string): Promise<ProjectSummary> {
  if (IS_STATIC_DEMO) {
    throw new Error("Static archive mode (live backend offline).");
  }
  const res = await fetch("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Failed to create project (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<ProjectSummary>;
}

export async function selectProjectRfx(
  projectId: string,
  rfxId: string
): Promise<ComparisonResponse> {
  if (IS_STATIC_DEMO) {
    const [projRes, comp] = await Promise.all([fetchProjects(), fetchComparison()]);
    const proj = projRes.projects.find((p) => p.project_id === projectId);
    const rfxMeta = proj?.rfxs.find((r) => r.rfx_id === rfxId);
    if (rfxMeta) {
      comp.rfx.rfx_id = rfxMeta.rfx_id;
      comp.rfx.title = rfxMeta.title;
      comp.rfx.delivery_location = rfxMeta.delivery_location;
    }
    return comp;
  }
  const res = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}/rfxs/${encodeURIComponent(rfxId)}/select`,
    { method: "POST" }
  );
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Failed to open RFx (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<ComparisonResponse>;
}

export function toNumber(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = typeof val === "number" ? val : Number(val);
  return Number.isFinite(n) ? n : null;
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrPreciseFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatInr(val: string | number | null | undefined, precise = false): string {
  const n = toNumber(val);
  if (n === null) return "--";
  return precise ? inrPreciseFormatter.format(n) : inrFormatter.format(n);
}

export function formatRawMoney(val: string | number | null | undefined, currency: string): string {
  const n = toNumber(val);
  if (n === null) return "--";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${currency} ${n.toLocaleString("en-IN")}`;
  }
}
