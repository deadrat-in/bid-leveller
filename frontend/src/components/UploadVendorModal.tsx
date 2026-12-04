import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  FileInput,
  Group,
  Modal,
  Paper,
  Progress,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { IconAlertCircle, IconFolderUp, IconUpload } from "@tabler/icons-react";
import { uploadVendorQuote } from "../api/client";
import type { ProcessedVendor } from "../types/bid";

interface UploadVendorModalProps {
  opened: boolean;
  suggestedVendorId?: string;
  onClose: () => void;
  onUploaded: (vendor: ProcessedVendor) => void;
}

interface FolderVendorGroup {
  vendorId: string;
  vendorName: string;
  folderName: string;
  files: File[];
}

const KNOWN_VENDOR_FOLDERS: Record<string, { vendorId: string; vendorName: string }> = {
  V1_ApexGrid_Systems: {
    vendorId: "V1",
    vendorName: "ApexGrid Enterprise Systems Pvt Ltd",
  },
  V2_ZenithCompute_Global: {
    vendorId: "V2",
    vendorName: "ZenithCompute Global Inc.",
  },
  V3_NexWave_Solutions: {
    vendorId: "V3",
    vendorName: "NexWave Office Solutions India Pvt Ltd",
  },
  V4_MetroTech_Distributors: {
    vendorId: "V4",
    vendorName: "MetroTech Distributors",
  },
  V5_Pinnacle_InfraTech_HOLDOUT: {
    vendorId: "V5_HOLDOUT",
    vendorName: "Pinnacle InfraTech Pvt Ltd",
  },
};

const ALLOWED_EXTS = new Set([
  "pdf",
  "docx",
  "doc",
  "xlsx",
  "xls",
  "csv",
  "eml",
  "txt",
  "png",
  "jpg",
  "jpeg",
]);

function parseVendorFolderMeta(folderName: string, fallbackIndex: number): {
  vendorId: string;
  vendorName: string;
} {
  const known = KNOWN_VENDOR_FOLDERS[folderName];
  if (known) return known;
  const parts = folderName.split("_").filter(Boolean);
  if (parts.length >= 2 && /^V\d+/i.test(parts[0])) {
    return {
      vendorId: parts[0].toUpperCase(),
      vendorName: parts.slice(1).join(" "),
    };
  }
  return {
    vendorId: `V${fallbackIndex}`,
    vendorName: folderName.replace(/_/g, " "),
  };
}

function groupFolderFiles(fileList: FileList): FolderVendorGroup[] {
  const buckets = new Map<string, File[]>();
  for (const file of Array.from(fileList)) {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_EXTS.has(ext) || file.name.startsWith(".")) continue;
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const segments = rel.split("/").filter(Boolean);
    // e.g. vendor_replies/V1_ApexGrid_Systems/file.xlsx -> V1_ApexGrid_Systems
    // or V1_ApexGrid_Systems/file.xlsx -> V1_ApexGrid_Systems
    const folderName =
      segments.length >= 3
        ? segments[segments.length - 2]
        : segments.length === 2
          ? segments[0]
          : "Uploaded_Vendor";
    const list = buckets.get(folderName) ?? [];
    list.push(file);
    buckets.set(folderName, list);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([folderName, files], idx) => {
      const meta = parseVendorFolderMeta(folderName, idx + 1);
      return {
        vendorId: meta.vendorId,
        vendorName: meta.vendorName,
        folderName,
        files,
      };
    });
}

export function UploadVendorModal({
  opened,
  suggestedVendorId = "V6",
  onClose,
  onUploaded,
}: UploadVendorModalProps) {
  const [mode, setMode] = useState<"single" | "folder">("single");
  const [vendorId, setVendorId] = useState(suggestedVendorId);
  const [vendorIdEdited, setVendorIdEdited] = useState(false);
  const [vendorName, setVendorName] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [folderGroups, setFolderGroups] = useState<FolderVendorGroup[]>([]);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    label: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (opened) {
      if (!vendorIdEdited) {
        setVendorId(suggestedVendorId);
      }
      setError(null);
      setBatchProgress(null);
    } else {
      setVendorIdEdited(false);
    }
  }, [opened, suggestedVendorId, vendorIdEdited]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "single") {
      if (!vendorId.trim() || !vendorName.trim() || files.length === 0) {
        setError("Please provide a vendor ID, vendor name, and at least one quote file.");
        return;
      }
      setSubmitting(true);
      setError(null);
      try {
        const result = await uploadVendorQuote(vendorId.trim(), vendorName.trim(), files);
        onUploaded(result);
        setVendorId("");
        setVendorIdEdited(false);
        setVendorName("");
        setFiles([]);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (folderGroups.length === 0) {
      setError("Please select a vendor folder or vendor_replies directory.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      for (let i = 0; i < folderGroups.length; i += 1) {
        const grp = folderGroups[i];
        setBatchProgress({
          current: i + 1,
          total: folderGroups.length,
          label: `${grp.vendorId} · ${grp.vendorName} (${grp.files.length} file${grp.files.length > 1 ? "s" : ""})`,
        });
        const result = await uploadVendorQuote(grp.vendorId, grp.vendorName, grp.files);
        onUploaded(result);
      }
      setFolderGroups([]);
      setBatchProgress(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch folder upload failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={submitting ? () => {} : onClose}
      title="Upload Vendor Quote"
      size="md"
    >
      <form onSubmit={handleSubmit}>
        <Stack gap="sm">
          <SegmentedControl
            fullWidth
            size="xs"
            disabled={submitting}
            value={mode}
            onChange={(val) => {
              setMode(val as "single" | "folder");
              setError(null);
            }}
            data={[
              { label: "Single Vendor (Files)", value: "single" },
              { label: "Upload Folder (Batch)", value: "folder" },
            ]}
          />

          <Text size="xs" c="dimmed">
            {mode === "single"
              ? "Upload one or more files (quote + ISO/OEM certificates) for a vendor. They will be extracted, normalised, and matched against the active RFx."
              : "Select a vendor folder or a parent vendor_replies/ directory containing vendor subfolders to ingest and normalise all vendors in sequence."}
          </Text>

          {error && (
            <Alert color="red" icon={<IconAlertCircle size={16} />}>
              <Text size="xs">{error}</Text>
            </Alert>
          )}

          {submitting && (
            <Alert color="indigo" variant="light">
              <Stack gap={6}>
                <Text size="xs" fw={500}>
                  {batchProgress
                    ? `Processing vendor ${batchProgress.current} of ${batchProgress.total}: ${batchProgress.label}`
                    : "Running live pipeline: parsing document(s) → extracting verbatim claims → normalising packs, currency & GST → matching specs..."}
                </Text>
                {batchProgress && (
                  <Progress
                    value={(batchProgress.current / batchProgress.total) * 100}
                    size="sm"
                    animated
                    color="indigo"
                  />
                )}
              </Stack>
            </Alert>
          )}

          {mode === "single" ? (
            <>
              <TextInput
                label="Vendor ID"
                placeholder="e.g. V6"
                required
                value={vendorId}
                onChange={(e) => {
                  setVendorId(e.currentTarget.value);
                  setVendorIdEdited(true);
                }}
              />

              <TextInput
                label="Vendor Name"
                placeholder="e.g. Horizon Tech Supplies Pvt Ltd"
                required
                value={vendorName}
                onChange={(e) => setVendorName(e.currentTarget.value)}
              />

              <FileInput
                label="Quote & Compliance Document(s)"
                placeholder="Choose PDF, DOCX, XLSX, EML, or image files"
                required
                multiple
                leftSection={<IconUpload size={14} />}
                accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.eml,.txt,.png,.jpg,.jpeg"
                value={files}
                onChange={setFiles}
              />
            </>
          ) : (
            <Stack gap="xs">
              <input
                ref={folderInputRef}
                type="file"
                multiple
                // @ts-expect-error webkitdirectory is supported in Chromium/Firefox/Safari
                webkitdirectory=""
                directory=""
                style={{ display: "none" }}
                onChange={(e) => {
                  if (e.currentTarget.files) {
                    setFolderGroups(groupFolderFiles(e.currentTarget.files));
                    setError(null);
                  }
                }}
              />

              <Button
                variant="light"
                color="indigo"
                leftSection={<IconFolderUp size={15} />}
                disabled={submitting}
                onClick={() => folderInputRef.current?.click()}
              >
                {folderGroups.length > 0
                  ? `Change Folder (${folderGroups.length} vendor${folderGroups.length > 1 ? "s" : ""} detected)`
                  : "Select Vendor Folder or vendor_replies/"}
              </Button>

              {folderGroups.length > 0 && (
                <Paper withBorder p="xs" radius="sm" bg="var(--bl-surface-muted)">
                  <Stack gap={6}>
                    {folderGroups.map((grp) => (
                      <Group key={grp.folderName} justify="space-between" wrap="nowrap" gap="xs">
                        <Text size="xs" truncate>
                          <Text span fw={600} className="mono-ref">
                            {grp.vendorId}
                          </Text>{" "}
                          · {grp.vendorName}
                        </Text>
                        <Badge size="xs" variant="light" color="indigo" style={{ flexShrink: 0 }}>
                          {grp.files.length} file{grp.files.length > 1 ? "s" : ""}
                        </Badge>
                      </Group>
                    ))}
                  </Stack>
                </Paper>
              )}
            </Stack>
          )}

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting} leftSection={<IconUpload size={14} />}>
              {mode === "folder" && folderGroups.length > 1
                ? `Ingest ${folderGroups.length} Vendors`
                : "Ingest & Compare"}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
