import { useState } from "react";
import { Alert, Button, FileInput, Group, Modal, Stack, Text, TextInput } from "@mantine/core";
import { IconAlertCircle, IconUpload } from "@tabler/icons-react";
import { uploadVendorQuote } from "../api/client";
import type { ProcessedVendor } from "../types/bid";

interface UploadVendorModalProps {
  opened: boolean;
  onClose: () => void;
  onUploaded: (vendor: ProcessedVendor) => void;
}

export function UploadVendorModal({ opened, onClose, onUploaded }: UploadVendorModalProps) {
  const [vendorId, setVendorId] = useState("");
  const [vendorName, setVendorName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <Modal opened={opened} onClose={onClose} title="Upload Vendor Quote" size="md">
      <form onSubmit={handleSubmit}>
        <Stack gap="sm">
          <Text size="xs" c="dimmed">
            Upload a PDF, Word (.docx), Excel (.xlsx), email (.eml/.txt), or image quote. It will be
            extracted, normalised, and added to the comparison matrix.
          </Text>

          {error && (
            <Alert color="red" icon={<IconAlertCircle size={16} />}>
              <Text size="xs">{error}</Text>
            </Alert>
          )}

          <TextInput
            label="Vendor ID"
            placeholder="e.g. V6"
            required
            value={vendorId}
            onChange={(e) => setVendorId(e.currentTarget.value)}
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
