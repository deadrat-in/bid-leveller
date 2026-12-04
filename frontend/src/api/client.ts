import type {
  AnalystResponse,
  ComparisonResponse,
  OutboxEmlFile,
  ProcessedVendor,
  ProjectSummary,
  ProjectsListResponse,
  RfxDraft,
} from "../types/bid";

export function vendorFileUrl(vendorId: string, filename: string): string {
  return `/api/vendors/${encodeURIComponent(vendorId)}/files/${encodeURIComponent(filename)}`;
}

export async function fetchComparison(): Promise<ComparisonResponse> {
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
  const res = await fetch("/api/projects");
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Failed to load projects (${res.status}): ${detail || res.statusText}`);
  }
  return res.json() as Promise<ProjectsListResponse>;
}

export async function createProject(name: string, description: string): Promise<ProjectSummary> {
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
