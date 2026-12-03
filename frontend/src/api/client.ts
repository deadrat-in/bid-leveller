import type { ComparisonResponse, ProcessedVendor } from "../types/bid";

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
  file: File
): Promise<ProcessedVendor> {
  const form = new FormData();
  form.append("vendor_id", vendorId);
  form.append("vendor_name", vendorName);
  form.append("file", file);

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
