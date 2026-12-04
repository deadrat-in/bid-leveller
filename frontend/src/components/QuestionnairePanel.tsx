import {
  Anchor,
  Badge,
  Box,
  Paper,
  ScrollArea,
  Stack,
  Table,
  Text,
  Tooltip,
} from "@mantine/core";
import { IconCheck, IconClockExclamation, IconX } from "@tabler/icons-react";
import { vendorFileUrl } from "../api/client";
import type { ProcessedVendor, RfxQuestion } from "../types/bid";

interface QuestionnairePanelProps {
  questions: RfxQuestion[];
  vendors: ProcessedVendor[];
}

function statusBadge(status: "Pass" | "Fail" | "Partial" | "Missing") {
  if (status === "Pass") {
    return (
      <Badge color="teal" variant="light" size="xs" leftSection={<IconCheck size={11} />}>
        Pass
      </Badge>
    );
  }
  if (status === "Fail") {
    return (
      <Badge color="red" variant="filled" size="xs" leftSection={<IconX size={11} />}>
        Fail
      </Badge>
    );
  }
  if (status === "Partial") {
    return (
      <Badge color="orange" variant="light" size="xs">
        Partial
      </Badge>
    );
  }
  return (
    <Badge color="gray" variant="light" size="xs">
      Missing
    </Badge>
  );
}

export function QuestionnairePanel({ questions, vendors }: QuestionnairePanelProps) {
  return (
    <Stack gap="lg">
      {/* Commercial Terms Summary */}
      <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
        <Box px="md" py="sm" bg="var(--bl-surface-muted)" style={{ borderBottom: "1px solid var(--bl-border)" }}>
          <Text fw={700} size="sm">
            Commercial Terms & Validity
          </Text>
        </Box>
        <ScrollArea type="auto">
          <Table withColumnBorders verticalSpacing="xs" horizontalSpacing="sm" fz="xs" style={{ minWidth: 960 }}>
            <Table.Thead bg="var(--bl-surface-muted)">
              <Table.Tr>
                <Table.Th w={180}>Term</Table.Th>
                {vendors.map((v) => (
                  <Table.Th key={v.vendor_id}>{v.vendor_name}</Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              <Table.Tr>
                <Table.Td fw={600}>Quote Currency</Table.Td>
                {vendors.map((v) => (
                  <Table.Td key={v.vendor_id}>{v.extraction.commercial_terms.currency}</Table.Td>
                ))}
              </Table.Tr>
              <Table.Tr>
                <Table.Td fw={600}>Valid Until</Table.Td>
                {vendors.map((v) => {
                  const t = v.extraction.commercial_terms;
                  return (
                    <Table.Td key={v.vendor_id}>
                      <GroupCellExpired validUntil={t.valid_until} expired={t.expired} />
                    </Table.Td>
                  );
                })}
              </Table.Tr>
              <Table.Tr>
                <Table.Td fw={600}>GST Treatment</Table.Td>
                {vendors.map((v) => {
                  const t = v.extraction.commercial_terms;
                  return (
                    <Table.Td key={v.vendor_id}>
                      {t.gst_included === true
                        ? "Inclusive"
                        : t.gst_included === false
                          ? "Exclusive (extra)"
                          : "Line-level / Unspecified"}
                    </Table.Td>
                  );
                })}
              </Table.Tr>
              <Table.Tr>
                <Table.Td fw={600}>Freight</Table.Td>
                {vendors.map((v) => {
                  const t = v.extraction.commercial_terms;
                  const fPct = Number(t.freight_pct || 0);
                  const fDisplay = fPct > 0 ? Number((fPct <= 1 ? fPct * 100 : fPct).toFixed(2)) : 0;
                  return (
                    <Table.Td key={v.vendor_id}>
                      {fDisplay > 0
                        ? `${fDisplay}% extra`
                        : t.freight_flat_inr
                          ? `INR ${t.freight_flat_inr} flat`
                          : "Included / Unspecified"}
                    </Table.Td>
                  );
                })}
              </Table.Tr>
              <Table.Tr>
                <Table.Td fw={600}>Volume Discount</Table.Td>
                {vendors.map((v) => {
                  const t = v.extraction.commercial_terms;
                  const rawPct = Number(t.volume_discount_pct || 0);
                  const pct = rawPct > 0 ? Number((rawPct <= 1 ? rawPct * 100 : rawPct).toFixed(2)) : 0;
                  return (
                    <Table.Td key={v.vendor_id}>
                      {pct > 0 ? (
                        <Text size="xs" fw={500} c="teal.8">
                          {pct}%{t.volume_discount_excludes.length > 0 ? ` (excl. ${t.volume_discount_excludes.join(", ")})` : ""}
                        </Text>
                      ) : (
                        "None stated"
                      )}
                    </Table.Td>
                  );
                })}
              </Table.Tr>
              <Table.Tr>
                <Table.Td fw={600}>Payment Terms</Table.Td>
                {vendors.map((v) => (
                  <Table.Td key={v.vendor_id}>
                    {v.extraction.commercial_terms.payment_terms || "Unspecified"}
                  </Table.Td>
                ))}
              </Table.Tr>
              <Table.Tr>
                <Table.Td fw={600}>Delivery Lead Time</Table.Td>
                {vendors.map((v) => (
                  <Table.Td key={v.vendor_id}>
                    {v.extraction.commercial_terms.delivery_lead_time || "Unspecified"}
                  </Table.Td>
                ))}
              </Table.Tr>
              <Table.Tr>
                <Table.Td fw={600} style={{ verticalAlign: "top" }}>
                  Attached Documents
                </Table.Td>
                {vendors.map((v) => {
                  const files = v.source_files ?? [];
                  return (
                    <Table.Td key={v.vendor_id} style={{ verticalAlign: "top" }}>
                      {files.length === 0 ? (
                        <Text size="xs" c="dimmed">
                          None listed
                        </Text>
                      ) : (
                        <Stack gap={4}>
                          {files.map((f) => (
                            <Box
                              key={f.filename}
                              style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}
                            >
                              <Badge size="xs" variant="outline" color="gray">
                                {f.kind}
                              </Badge>
                              <Anchor
                                href={vendorFileUrl(v.vendor_id, f.filename)}
                                target="_blank"
                                rel="noopener noreferrer"
                                size="xs"
                                className="mono-ref"
                                style={{ wordBreak: "break-all" }}
                              >
                                {f.filename}
                              </Anchor>
                            </Box>
                          ))}
                        </Stack>
                      )}
                    </Table.Td>
                  );
                })}
              </Table.Tr>
            </Table.Tbody>
          </Table>
        </ScrollArea>
      </Paper>

      {/* Compliance Questionnaire */}
      <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
        <Box px="md" py="sm" bg="var(--bl-surface-muted)" style={{ borderBottom: "1px solid var(--bl-border)" }}>
          <Text fw={700} size="sm">
            Vendor Compliance Questionnaire
          </Text>
        </Box>
        <ScrollArea type="auto">
          <Table withColumnBorders verticalSpacing="xs" horizontalSpacing="xs" fz="xs" style={{ tableLayout: "fixed", width: "100%", overflowWrap: "anywhere" }}>
            <Table.Thead bg="var(--bl-surface-muted)">
              <Table.Tr>
                <Table.Th w="22%">Question</Table.Th>
                {vendors.map((v) => (
                  <Table.Th key={v.vendor_id}>{v.vendor_name}</Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {questions.map((q) => (
                <Table.Tr key={q.q_id}>
                  <Table.Td style={{ verticalAlign: "top" }}>
                    <Stack gap={2}>
                      <Text fw={600} size="xs" className="mono-ref" c="blue.8">
                        {q.q_id} {q.mandatory ? "· Mandatory" : "· Optional"}
                      </Text>
                      <Text size="xs">{q.question}</Text>
                      <Text size="xs" c="dimmed">
                        Expected: {q.expected}
                      </Text>
                    </Stack>
                  </Table.Td>
                  {vendors.map((v) => {
                    const ans = v.extraction.questionnaire.find((a) => a.question_id === q.q_id);
                    if (!ans) {
                      return (
                        <Table.Td key={v.vendor_id} style={{ verticalAlign: "top" }}>
                          {statusBadge("Missing")}
                        </Table.Td>
                      );
                    }
                    return (
                      <Table.Td key={v.vendor_id} style={{ verticalAlign: "top" }}>
                        <Stack gap={4}>
                          {statusBadge(ans.status)}
                          {ans.evidence && (
                            <Text size="xs" lh={1.35}>
                              {ans.evidence}
                            </Text>
                          )}
                          {ans.source && (
                            <Tooltip label={ans.source.excerpt || ans.source.location} multiline w={260}>
                              <Text size="xs" c="dimmed" className="mono-ref" lineClamp={1}>
                                {ans.source.file} ({ans.source.location})
                              </Text>
                            </Tooltip>
                          )}
                        </Stack>
                      </Table.Td>
                    );
                  })}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      </Paper>
    </Stack>
  );
}

function GroupCellExpired({ validUntil, expired }: { validUntil: string | null; expired: boolean }) {
  if (!validUntil) return <Text size="xs" c="dimmed">Unspecified</Text>;
  return (
    <Box style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
      <Text size="xs" className="tabular-nums" c={expired ? "red.7" : undefined} fw={expired ? 600 : 400}>
        {validUntil}
      </Text>
      {expired && (
        <Badge color="red" variant="filled" size="xs" leftSection={<IconClockExclamation size={10} />}>
          Expired
        </Badge>
      )}
    </Box>
  );
}
