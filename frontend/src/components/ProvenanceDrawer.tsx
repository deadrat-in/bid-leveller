import { useState } from "react";
import {
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  CopyButton,
  Divider,
  Drawer,
  Group,
  Paper,
  ScrollArea,
  Stack,
  Table,
  Text,
  Textarea,
} from "@mantine/core";
import {
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconFileText,
  IconInfoCircle,
  IconMessageQuestion,
  IconShieldCheck,
  IconX,
} from "@tabler/icons-react";
import { formatInr, formatRawMoney, vendorFileUrl } from "../api/client";
import type { FxRatesInfo, NormalisedLine, ProcessedVendor, RfxLine } from "../types/bid";

interface ProvenanceDrawerProps {
  opened: boolean;
  onClose: () => void;
  vendor: ProcessedVendor | null;
  line: NormalisedLine | null;
  rfxLine: RfxLine | null;
  fxRates: FxRatesInfo;
  onConfirmEquivalent: (vendorId: string, rfxLineId: string, confirmed: boolean) => Promise<void>;
}

function confidenceBadge(confidence: NormalisedLine["confidence"]) {
  if (confidence === "verified") {
    return (
      <Badge color="teal" variant="light" leftSection={<IconShieldCheck size={12} />}>
        Verified
      </Badge>
    );
  }
  if (confidence === "assumed") {
    return (
      <Badge color="orange" variant="light" leftSection={<IconAlertTriangle size={12} />}>
        Assumed
      </Badge>
    );
  }
  return (
    <Badge color="red" variant="light" leftSection={<IconAlertTriangle size={12} />}>
      Needs review
    </Badge>
  );
}

function matchBadge(line: NormalisedLine) {
  if (line.match_type === "exact") {
    return (
      <Badge color="teal" variant="outline">
        Exact match ({Math.round(line.match_confidence * 100)}%)
      </Badge>
    );
  }
  if (line.match_type === "equivalent") {
    return (
      <Badge color={line.buyer_confirmed_equivalent ? "teal" : "orange"} variant="filled">
        {line.buyer_confirmed_equivalent ? "Equivalent (Confirmed)" : "Equivalent (Unconfirmed)"}
      </Badge>
    );
  }
  if (line.match_type === "not_comparable") {
    return (
      <Badge color="red" variant="filled">
        Not comparable
      </Badge>
    );
  }
  return (
    <Badge color="gray" variant="light">
      Missing
    </Badge>
  );
}

export function ProvenanceDrawer({
  opened,
  onClose,
  vendor,
  line,
  rfxLine,
  fxRates,
  onConfirmEquivalent,
}: ProvenanceDrawerProps) {
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [editedClarification, setEditedClarification] = useState<string | null>(null);

  if (!vendor || !line || !rfxLine) {
    return (
      <Drawer opened={opened} onClose={onClose} position="right" size="lg" title="Provenance">
        <Text size="sm" c="dimmed">
          Select any vendor cell to inspect its source provenance and normalisation.
        </Text>
      </Drawer>
    );
  }

  const claim = line.raw_claim;
  const specs = claim?.specs;
  const specRows: Array<[string, string]> = [];
  if (specs) {
    if (specs.brand) specRows.push(["Brand", specs.brand]);
    if (specs.model) specRows.push(["Model", specs.model]);
    if (specs.cpu) specRows.push(["CPU", specs.cpu]);
    if (specs.ram_gb !== null) specRows.push(["RAM", `${specs.ram_gb} GB`]);
    if (specs.storage_gb !== null) specRows.push(["Storage", `${specs.storage_gb} GB`]);
    if (specs.screen_inches !== null) specRows.push(["Screen", `${specs.screen_inches}"`]);
    if (specs.poe_watts !== null) specRows.push(["PoE Budget", `${specs.poe_watts} W`]);
    if (specs.warranty_years !== null) specRows.push(["Warranty", `${specs.warranty_years} yr`]);
    if (specs.support_sla) specRows.push(["Support SLA", specs.support_sla]);
    for (const [k, v] of Object.entries(specs.other || {})) {
      specRows.push([k, v]);
    }
  }

  const clarificationText = editedClarification ?? line.clarification_draft ?? "";

  async function handleToggleEquivalent() {
    if (!vendor || !line) return;
    setConfirming(true);
    setConfirmError(null);
    try {
      await onConfirmEquivalent(vendor.vendor_id, line.rfx_line_id, !line.buyer_confirmed_equivalent);
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : "Failed to update confirmation");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <Drawer
      opened={opened}
      onClose={() => {
        setEditedClarification(null);
        setConfirmError(null);
        onClose();
      }}
      position="right"
      size="lg"
      title={
        <Group gap="xs">
          <Text fw={600} size="sm" className="mono-ref">
            {rfxLine.line_id}
          </Text>
          <Text fw={600} size="sm">
            {vendor.vendor_name}
          </Text>
        </Group>
      }
      scrollAreaComponent={ScrollArea.Autosize}
    >
      <Stack gap="md" pb="xl">
        {/* RFx Requirement vs Status */}
        <Paper withBorder p="sm" radius="md" bg="var(--bl-surface-muted)">
          <Text fw={600} size="sm">
            {rfxLine.item}
          </Text>
          <Text size="xs" c="dimmed" mt={2}>
            {rfxLine.spec}
          </Text>
          <Group gap="xs" mt="xs">
            <Badge variant="default" size="sm">
              Qty: {rfxLine.qty} {rfxLine.uom}
            </Badge>
            {rfxLine.target_inr ? (
              <Badge variant="default" size="sm" className="tabular-nums">
                Target: {formatInr(rfxLine.target_inr)} / {rfxLine.uom}
              </Badge>
            ) : null}
            {confidenceBadge(line.confidence)}
            {matchBadge(line)}
          </Group>
        </Paper>

        {/* Spec Equivalence Action */}
        {line.match_type === "equivalent" && (
          <Alert
            color={line.buyer_confirmed_equivalent ? "teal" : "orange"}
            icon={<IconInfoCircle size={16} />}
            title={
              line.buyer_confirmed_equivalent
                ? "Equivalent specification confirmed by buyer"
                : "Buyer confirmation required for like-for-like comparison"
            }
          >
            <Stack gap="xs">
              <Text size="xs">
                {line.match_reason || "Vendor offered an alternative specification."}
              </Text>
              {confirmError && (
                <Text size="xs" c="red">
                  {confirmError}
                </Text>
              )}
              <Group>
                <Button
                  size="xs"
                  loading={confirming}
                  color={line.buyer_confirmed_equivalent ? "gray" : "teal"}
                  variant={line.buyer_confirmed_equivalent ? "outline" : "filled"}
                  leftSection={
                    line.buyer_confirmed_equivalent ? <IconX size={14} /> : <IconCheck size={14} />
                  }
                  onClick={handleToggleEquivalent}
                >
                  {line.buyer_confirmed_equivalent
                    ? "Revoke Equivalence"
                    : "Confirm Equivalent for Like-for-Like"}
                </Button>
              </Group>
            </Stack>
          </Alert>
        )}

        {line.match_type === "not_comparable" && line.match_reason && (
          <Alert color="red" icon={<IconAlertTriangle size={16} />} title="Not comparable">
            <Text size="xs">{line.match_reason}</Text>
          </Alert>
        )}

        {/* Source Provenance */}
        {claim ? (
          <Paper withBorder p="sm" radius="md">
            <Group gap="xs" mb="xs">
              <IconFileText size={16} />
              <Text fw={600} size="sm">
                Source Provenance
              </Text>
            </Group>
            <Stack gap={4}>
              <Group justify="space-between" align="flex-start">
                <Text size="xs" c="dimmed">
                  File
                </Text>
                <Anchor
                  href={vendorFileUrl(vendor.vendor_id, claim.source.file)}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="xs"
                  fw={500}
                  className="mono-ref"
                >
                  {claim.source.file}
                </Anchor>
              </Group>
              <Group justify="space-between" align="flex-start">
                <Text size="xs" c="dimmed">
                  Location
                </Text>
                <Text size="xs" fw={500} className="mono-ref">
                  {claim.source.location}
                </Text>
              </Group>
              {claim.source.excerpt && (
                <Box mt="xs" p="xs" bg="var(--bl-surface-muted)" style={{ borderRadius: 6, border: "1px solid var(--bl-border)" }}>
                  <Text size="xs" c="dimmed" mb={2}>
                    Verbatim excerpt
                  </Text>
                  <Text size="xs" className="mono-ref" style={{ whiteSpace: "pre-wrap" }}>
                    {claim.source.excerpt}
                  </Text>
                </Box>
              )}
            </Stack>
          </Paper>
        ) : (
          <Alert color="gray" icon={<IconInfoCircle size={16} />} title="No vendor quote found">
            <Text size="xs">
              This vendor did not quote {rfxLine.line_id} ({rfxLine.item}).
            </Text>
          </Alert>
        )}

        {/* Normalisation Breakdown */}
        {claim && (
          <Paper withBorder p="sm" radius="md">
            <Text fw={600} size="sm" mb="xs">
              Normalisation Breakdown
            </Text>
            <Table withRowBorders verticalSpacing={4} fz="xs">
              <Table.Tbody>
                <Table.Tr>
                  <Table.Td c="dimmed">Vendor Description</Table.Td>
                  <Table.Td fw={500}>{claim.raw_description}</Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td c="dimmed">Raw Quoted Rate</Table.Td>
                  <Table.Td className="tabular-nums" fw={500}>
                    {claim.is_bundled_foc
                      ? "Bundled / FOC (₹0)"
                      : `${formatRawMoney(claim.raw_quoted_rate, claim.raw_currency)} (${claim.raw_billing_basis})`}
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td c="dimmed">Pack / Term</Table.Td>
                  <Table.Td className="tabular-nums">
                    Pack of {claim.pack_size}
                    {claim.term_years ? ` · ${claim.term_years} yr term` : ""}
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td c="dimmed">GST Treatment</Table.Td>
                  <Table.Td>
                    {claim.gst_included === true
                      ? "Inclusive of GST"
                      : claim.gst_included === false
                        ? "Exclusive of GST"
                        : "Inherited from commercial terms"}
                  </Table.Td>
                </Table.Tr>
                {claim.raw_currency !== "INR" && (
                  <Table.Tr>
                    <Table.Td c="dimmed">FX Basis</Table.Td>
                    <Table.Td className="tabular-nums">
                      1 {claim.raw_currency} ={" "}
                      {claim.raw_currency === "USD"
                        ? fxRates.USD
                        : claim.raw_currency === "EUR"
                          ? fxRates.EUR
                          : "--"}{" "}
                      INR ({fxRates.rate_date})
                    </Table.Td>
                  </Table.Tr>
                )}
                <Table.Tr>
                  <Table.Td fw={600}>Normalised Unit (Ex-GST)</Table.Td>
                  <Table.Td fw={700} className="tabular-nums">
                    {formatInr(line.normalized_unit_inr_ex_gst, true)}
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td fw={600}>Line Total (Ex-GST, ×{line.rfx_qty})</Table.Td>
                  <Table.Td fw={700} className="tabular-nums">
                    {formatInr(line.normalized_line_total_inr_ex_gst)}
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td fw={600}>Line Total (Incl-GST)</Table.Td>
                  <Table.Td fw={700} className="tabular-nums">
                    {formatInr(line.normalized_line_total_inr_incl_gst)}
                  </Table.Td>
                </Table.Tr>
              </Table.Tbody>
            </Table>
          </Paper>
        )}

        {/* Extracted Spec Attributes */}
        {specRows.length > 0 && (
          <Paper withBorder p="sm" radius="md">
            <Text fw={600} size="sm" mb="xs">
              Extracted Specifications
            </Text>
            <Table withRowBorders verticalSpacing={4} fz="xs">
              <Table.Tbody>
                {specRows.map(([label, value]) => (
                  <Table.Tr key={label}>
                    <Table.Td c="dimmed" w={120}>
                      {label}
                    </Table.Td>
                    <Table.Td fw={500}>{value}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Paper>
        )}

        {/* Assumptions */}
        {line.assumptions.length > 0 && (
          <Paper withBorder p="sm" radius="md">
            <Text fw={600} size="sm" mb="xs">
              Stated Assumptions
            </Text>
            <Stack gap={4}>
              {line.assumptions.map((a, idx) => (
                <Text key={idx} size="xs">
                  • {a}
                </Text>
              ))}
            </Stack>
          </Paper>
        )}

        {/* Clarification Draft */}
        {(line.needs_clarification || line.clarification_draft) && (
          <>
            <Divider />
            <Paper withBorder p="sm" radius="md">
              <Group justify="space-between" mb="xs">
                <Group gap="xs">
                  <IconMessageQuestion size={16} />
                  <Text fw={600} size="sm">
                    Clarification Draft
                  </Text>
                </Group>
                <CopyButton value={clarificationText}>
                  {({ copied, copy }) => (
                    <Button
                      size="xs"
                      variant="light"
                      color={copied ? "teal" : "blue"}
                      leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                      onClick={copy}
                    >
                      {copied ? "Copied" : "Copy"}
                    </Button>
                  )}
                </CopyButton>
              </Group>
              <Textarea
                autosize
                minRows={2}
                maxRows={6}
                size="xs"
                value={clarificationText}
                onChange={(e) => setEditedClarification(e.currentTarget.value)}
              />
            </Paper>
          </>
        )}
      </Stack>
    </Drawer>
  );
}
