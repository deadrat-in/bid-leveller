import { useState } from "react";
import {
  Accordion,
  Alert,
  Badge,
  Button,
  Code,
  Group,
  Loader,
  NumberInput,
  Paper,
  ScrollArea,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  Title,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconCheck,
  IconDownload,
  IconFileText,
  IconMailForward,
  IconWand,
} from "@tabler/icons-react";
import { draftRfx, sendRfxToOutbox } from "../api/client";
import type { OutboxEmlFile, RfxDraft, RfxSpec } from "../types/bid";

interface RfxCopilotPanelProps {
  currentRfx: RfxSpec;
  onActivateRfx?: (draft: RfxDraft) => Promise<void>;
}

export function RfxCopilotPanel({ currentRfx, onActivateRfx }: RfxCopilotPanelProps) {
  const [prompt, setPrompt] = useState(
    "Draft an IT hardware RFx for 25 developer laptops (16GB RAM, 512GB NVMe), 15 USB-C docks, and 3-year NBD onsite warranty for Bengaluru & Chennai."
  );
  const [draft, setDraft] = useState<RfxDraft>(() => ({
    rfx_id: currentRfx.rfx_id,
    title: currentRfx.title,
    delivery_location: currentRfx.delivery_location,
    base_currency: currentRfx.base_currency,
    payment_terms: "Net-45",
    submission_deadline: currentRfx.submission_deadline,
    lines: currentRfx.lines,
    mandatory_questionnaire: currentRfx.mandatory_questionnaire,
  }));
  const [vendorEmails, setVendorEmails] = useState(
    "bids@apexgrid.example, quotes@zenithcompute.example, sales@nexwave.example, desk@metrotech.example, rfx@pinnacle.example"
  );
  const [drafting, setDrafting] = useState(false);
  const [sending, setSending] = useState(false);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outboxFiles, setOutboxFiles] = useState<OutboxEmlFile[]>([]);

  const handleDraft = async (refineExisting: boolean) => {
    if (!prompt.trim() || drafting) return;
    setDrafting(true);
    setError(null);
    try {
      const next = await draftRfx(prompt, refineExisting ? draft : null);
      setDraft(next);
      setOutboxFiles([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to draft RFx");
    } finally {
      setDrafting(false);
    }
  };

  const handleSendOutbox = async () => {
    const emails = vendorEmails
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (emails.length === 0 || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await sendRfxToOutbox(draft, emails);
      setOutboxFiles(res.files);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate .eml outbox");
    } finally {
      setSending(false);
    }
  };

  const downloadEml = (file: OutboxEmlFile) => {
    const blob = new Blob([file.content], { type: "message/rfc822" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Stack gap="md">
      <Paper withBorder p="md" radius="md" bg="var(--bl-surface)">
        <Stack gap="sm">
          <Group justify="space-between" wrap="wrap">
            <Group gap="xs">
              <IconWand size={18} color="var(--mantine-color-indigo-6)" />
              <Title order={5}>RFx Co-pilot</Title>
            </Group>
            <Badge variant="light" color="gray">
              Chat to editable structured RFx + .eml outbox
            </Badge>
          </Group>

          <Textarea
            label="Describe what you want to procure (or load the active 30-line RFx below)"
            minRows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.currentTarget.value)}
          />

          <Group gap="xs">
            <Button
              leftSection={drafting ? <Loader size={14} color="white" /> : <IconWand size={14} />}
              onClick={() => void handleDraft(false)}
              disabled={drafting || !prompt.trim()}
            >
              Generate New RFx Draft
            </Button>
            <Button
              variant="light"
              color="indigo"
              leftSection={drafting ? <Loader size={14} /> : <IconWand size={14} />}
              onClick={() => void handleDraft(true)}
              disabled={drafting || !prompt.trim() || draft.lines.length === 0}
            >
              Refine Current Draft
            </Button>
            <Button
              variant="light"
              color="gray"
              leftSection={<IconFileText size={14} />}
              onClick={() => {
                setDraft({
                  rfx_id: currentRfx.rfx_id,
                  title: currentRfx.title,
                  delivery_location: currentRfx.delivery_location,
                  base_currency: currentRfx.base_currency,
                  payment_terms: "Net-45",
                  submission_deadline: currentRfx.submission_deadline,
                  lines: currentRfx.lines,
                  mandatory_questionnaire: currentRfx.mandatory_questionnaire,
                });
                setOutboxFiles([]);
              }}
            >
              Reset to {currentRfx.rfx_id} ({currentRfx.lines.length} lines)
            </Button>
            {onActivateRfx && (
              <Button
                variant="light"
                color="teal"
                leftSection={activating ? <Loader size={14} /> : <IconCheck size={14} />}
                disabled={activating || draft.lines.length === 0}
                onClick={async () => {
                  setActivating(true);
                  setError(null);
                  try {
                    await onActivateRfx(draft);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Failed to activate RFx");
                  } finally {
                    setActivating(false);
                  }
                }}
              >
                Use as Active RFx (Start Fresh Comparison)
              </Button>
            )}
          </Group>

          {error && (
            <Alert color="red" icon={<IconAlertCircle size={16} />}>
              {error}
            </Alert>
          )}
        </Stack>
      </Paper>

      <Paper withBorder p="md" radius="md" bg="var(--bl-surface)">
        <Stack gap="sm">
          <Title order={6}>Editable RFx Specification ({draft.rfx_id})</Title>
          <Group grow align="flex-start">
            <TextInput
              size="xs"
              label="RFx Title"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.currentTarget.value })}
            />
            <TextInput
              size="xs"
              label="Delivery Location"
              value={draft.delivery_location}
              onChange={(e) => setDraft({ ...draft, delivery_location: e.currentTarget.value })}
            />
            <TextInput
              size="xs"
              label="Payment Terms"
              value={draft.payment_terms}
              onChange={(e) => setDraft({ ...draft, payment_terms: e.currentTarget.value })}
            />
            <TextInput
              size="xs"
              label="Deadline"
              value={draft.submission_deadline}
              onChange={(e) => setDraft({ ...draft, submission_deadline: e.currentTarget.value })}
            />
          </Group>

          <ScrollArea mah={280}>
            <Table striped withTableBorder fz="xs">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w={80}>Line</Table.Th>
                  <Table.Th w={110}>Category</Table.Th>
                  <Table.Th w={190}>Item</Table.Th>
                  <Table.Th>Specification</Table.Th>
                  <Table.Th w={90}>Qty</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {draft.lines.map((ln, idx) => (
                  <Table.Tr key={`${ln.line_id}-${idx}`}>
                    <Table.Td fw={600}>{ln.line_id}</Table.Td>
                    <Table.Td>{ln.category}</Table.Td>
                    <Table.Td>{ln.item}</Table.Td>
                    <Table.Td>
                      <TextInput
                        size="xs"
                        variant="unstyled"
                        value={ln.spec}
                        onChange={(e) => {
                          const val = e.currentTarget.value;
                          setDraft((prev) => ({
                            ...prev,
                            lines: prev.lines.map((item, i) =>
                              i === idx ? { ...item, spec: val } : item
                            ),
                          }));
                        }}
                      />
                    </Table.Td>
                    <Table.Td>
                      <NumberInput
                        size="xs"
                        min={1}
                        value={ln.qty}
                        onChange={(val) => {
                          const qty = typeof val === "number" ? val : 1;
                          setDraft((prev) => ({
                            ...prev,
                            lines: prev.lines.map((item, i) =>
                              i === idx ? { ...item, qty } : item
                            ),
                          }));
                        }}
                      />
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </ScrollArea>

          <Text size="xs" fw={600} c="dimmed">
            Questionnaire ({draft.mandatory_questionnaire.length} items)
          </Text>
          <Stack gap={4}>
            {draft.mandatory_questionnaire.map((q) => (
              <Group key={q.q_id} gap="xs">
                <Badge size="xs" color={q.mandatory ? "indigo" : "gray"} variant="light">
                  {q.q_id} {q.mandatory ? "Mandatory" : "Optional"}
                </Badge>
                <Text size="xs">{q.question}</Text>
              </Group>
            ))}
          </Stack>
        </Stack>
      </Paper>

      <Paper withBorder p="md" radius="md" bg="var(--bl-surface)">
        <Stack gap="sm">
          <Title order={6}>Outbox (.eml Dispatch)</Title>
          <TextInput
            size="xs"
            label="Vendor email addresses (comma-separated)"
            value={vendorEmails}
            onChange={(e) => setVendorEmails(e.currentTarget.value)}
          />
          <Group>
            <Button
              leftSection={
                sending ? <Loader size={14} color="white" /> : <IconMailForward size={14} />
              }
              onClick={() => void handleSendOutbox()}
              disabled={sending}
            >
              Write .eml Files to Outbox
            </Button>
          </Group>

          {outboxFiles.length > 0 && (
            <Accordion variant="separated" radius="sm">
              {outboxFiles.map((f) => (
                <Accordion.Item key={f.filename} value={f.filename}>
                  <Accordion.Control>
                    <Group justify="space-between" pr="sm">
                      <Text size="xs" fw={600}>
                        {f.filename}
                      </Text>
                      <Badge size="xs" color="teal" variant="light">
                        To: {f.to}
                      </Badge>
                    </Group>
                  </Accordion.Control>
                  <Accordion.Panel>
                    <Stack gap="xs">
                      <Group justify="flex-end">
                        <Button
                          size="compact-xs"
                          variant="light"
                          leftSection={<IconDownload size={12} />}
                          onClick={() => downloadEml(f)}
                        >
                          Download .eml
                        </Button>
                      </Group>
                      <Code block>{f.content}</Code>
                    </Stack>
                  </Accordion.Panel>
                </Accordion.Item>
              ))}
            </Accordion>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}
