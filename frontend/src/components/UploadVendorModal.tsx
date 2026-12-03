import { useEffect, useState } from "react";
import { Alert, Button, FileInput, Group, Modal, Stack, Text, TextInput } from "@mantine/core";
import { IconAlertCircle, IconUpload } from "@tabler/icons-react";
import { uploadVendorQuote } from "../api/client";
import type { ProcessedVendor } from "../types/bid";

interface UploadVendorModalProps {
  opened: boolean;
  suggestedVendorId?: string;
  onClose: () => void;
  onUploaded: (vendor: ProcessedVendor) => void;
}

export function UploadVendorModal({
  opened,
  suggestedVendorId = "V6",
  onClose,
  onUploaded,
}: UploadVendorModalProps) {
  const [vendorId, setVendorId] = useState(suggestedVendorId);
  const [vendorIdEdited, setVendorIdEdited] = useState(false);
  const [vendorName, setVendorName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (opened) {
      if (!vendorIdEdited) {
        setVendorId(suggestedVendorId);
      }
      setError(null);
    } else {
      setVendorIdEdited(false);
    }
  }, [opened, suggestedVendorId, vendorIdEdited]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!vendorId.trim() || !vendorName.trim() || !file) {
      setError("Please provide a vendor ID, vendor name, and quote file.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await uploadVendorQuote(vendorId.trim(), vendorName.trim(), file);
      onUploaded(result);
      setVendorId("");
      setVendorIdEdited(false);
      setVendorName("");
      setFile(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal opened={opened} onClose={submitting ? () => {} : onClose} title="Upload Vendor Quote" size="md">
      <form onSubmit={handleSubmit}>
        <Stack gap="sm">
          <Text size="xs" c="dimmed">
            Upload a PDF, Word (.docx), Excel (.xlsx), email (.eml/.txt), or image quote. It will be
            extracted, normalised, and matched against the active RFx lines.
          </Text>

          {error && (
            <Alert color="red" icon={<IconAlertCircle size={16} />}>
              <Text size="xs">{error}</Text>
            </Alert>
          )}

          {submitting && (
            <Alert color="indigo" variant="light">
              <Text size="xs">
                Running live pipeline: parsing document → extracting verbatim claims → normalising
                packs, currency &amp; GST → matching specs to RFx lines...
              </Text>
            </Alert>
          )}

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
            label="Quote Document"
            placeholder="Choose PDF, DOCX, XLSX, EML, or image"
            required
            leftSection={<IconUpload size={14} />}
            accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.eml,.txt,.png,.jpg,.jpeg"
            value={file}
            onChange={setFile}
          />

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting} leftSection={<IconUpload size={14} />}>
              Ingest & Compare
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
