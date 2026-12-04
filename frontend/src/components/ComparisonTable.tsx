import {
  Anchor,
  Badge,
  Box,
  Group,
  Paper,
  Progress,
  ScrollArea,
  Stack,
  Table,
  Text,
  Tooltip,
} from "@mantine/core";
import {
  IconAlertTriangle,
  IconCheck,
  IconClockExclamation,
  IconMessageQuestion,
  IconShieldCheck,
  IconShieldX,
} from "@tabler/icons-react";
import { formatInr, toNumber, vendorFileUrl } from "../api/client";
import type { NormalisedLine, ProcessedVendor, RfxLine } from "../types/bid";

interface ComparisonTableProps {
  rfxLines: RfxLine[];
  vendors: ProcessedVendor[];
  inclGst: boolean;
  showUnitRate: boolean;
  likeForLike: boolean;
  selectedCell: { vendorId: string; rfxLineId: string } | null;
  onSelectCell: (vendor: ProcessedVendor, line: NormalisedLine, rfxLine: RfxLine) => void;
}

export function isLineComparableForVendor(line: NormalisedLine | undefined): boolean {
  if (!line || !line.quoted) return false;
  if (line.match_type === "not_comparable" || line.match_type === "missing") return false;
  if (line.match_type === "equivalent" && !line.buyer_confirmed_equivalent) return false;
  return toNumber(line.normalized_line_total_inr_ex_gst) !== null;
}

function getCellAmount(
  line: NormalisedLine,
  inclGst: boolean,
  showUnitRate: boolean,
  gstRateFallback = 0.18
): number | null {
  if (showUnitRate) {
    const unitEx = toNumber(line.normalized_unit_inr_ex_gst);
    if (unitEx === null) return null;
    if (!inclGst) return unitEx;
    const fallback = gstRateFallback > 1 ? gstRateFallback / 100 : gstRateFallback;
    const rawRate = toNumber(line.raw_claim?.gst_rate);
    const rate = rawRate !== null ? (rawRate > 1 ? rawRate / 100 : rawRate) : fallback;
    return unitEx * (1 + rate);
  }
  return toNumber(
    inclGst ? line.normalized_line_total_inr_incl_gst : line.normalized_line_total_inr_ex_gst
  );
}

export function ComparisonTable({
  rfxLines,
  vendors,
  inclGst,
  showUnitRate,
  likeForLike,
  selectedCell,
  onSelectCell,
}: ComparisonTableProps) {
  // Index vendor lines by rfx_line_id for O(1) lookup
  const vendorLineMap = new Map<string, Map<string, NormalisedLine>>();
  for (const v of vendors) {
    const m = new Map<string, NormalisedLine>();
    for (const ln of v.lines) {
      m.set(ln.rfx_line_id, ln);
    }
    vendorLineMap.set(v.vendor_id, m);
  }

  // Compute displayed totals per vendor (filtered set of rfxLines)
  const visibleTotals = new Map<string, { total: number; count: number; needsReviewCount: number }>();
  for (const v of vendors) {
    let total = 0;
    let count = 0;
    let needsReviewCount = 0;
    const m = vendorLineMap.get(v.vendor_id);
    for (const rfxLine of rfxLines) {
      const ln = m?.get(rfxLine.line_id);
      if (!ln || !ln.quoted) continue;
      if (ln.confidence === "needs_review") needsReviewCount += 1;
      const amt = toNumber(
        inclGst ? ln.normalized_line_total_inr_incl_gst : ln.normalized_line_total_inr_ex_gst
      );
      if (amt !== null) {
        total += amt;
        count += 1;
      }
    }
    visibleTotals.set(v.vendor_id, { total, count, needsReviewCount });
  }

  // Find lowest total among eligible vendors with full visible coverage (or all vendors in likeForLike)
  let lowestVendorId: string | null = null;
  let lowestVendorTotal = Infinity;
  for (const v of vendors) {
    const stats = visibleTotals.get(v.vendor_id);
    if (!stats || stats.count === 0) continue;
    if (likeForLike || stats.count === rfxLines.length) {
      if (v.extraction.overall_eligible && stats.total < lowestVendorTotal) {
        lowestVendorTotal = stats.total;
        lowestVendorId = v.vendor_id;
      }
    }
  }

  return (
    <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
      <ScrollArea type="auto" offsetScrollbars>
        <Table
          withColumnBorders
          highlightOnHover={false}
          verticalSpacing="xs"
          horizontalSpacing="sm"
          style={{ minWidth: 1080, borderCollapse: "separate", borderSpacing: 0 }}
        >
          <Table.Thead bg="var(--bl-surface-muted)">
            <Table.Tr>
              <Table.Th
                style={{
                  position: "sticky",
                  left: 0,
                  zIndex: 3,
                  backgroundColor: "var(--bl-surface-muted)",
                  minWidth: 230,
                  maxWidth: 260,
                  verticalAlign: "top",
                  borderBottom: "1px solid var(--bl-border)",
                }}
              >
                <Stack gap={4}>
                  <Text fw={700} size="sm">
                    RFx Line Item
                  </Text>
                  <Text size="xs" c="dimmed" fw={400}>
                    Showing {rfxLines.length} lines · Click any cell for provenance
                  </Text>
                </Stack>
              </Table.Th>

              {vendors.map((vendor) => {
                const stats = visibleTotals.get(vendor.vendor_id) ?? {
                  total: 0,
                  count: 0,
                  needsReviewCount: 0,
                };
                const isLowest = lowestVendorId === vendor.vendor_id;
                const terms = vendor.extraction.commercial_terms;
                const displayTotal = likeForLike
                  ? stats.total
                  : toNumber(inclGst ? vendor.total_incl_gst_inr : vendor.total_ex_gst_inr) ?? 0;

                return (
                  <Table.Th
                    key={vendor.vendor_id}
                    style={{
                      minWidth: 190,
                      verticalAlign: "top",
                      backgroundColor: isLowest ? "var(--bl-lowest-bg)" : "var(--bl-surface-muted)",
                      borderBottom: "1px solid var(--bl-border)",
                    }}
                  >
                    <Stack gap={6}>
                      <Group justify="space-between" align="flex-start" wrap="nowrap" gap={6}>
                        <Box>
                          <Text fw={700} size="sm" lh={1.25}>
                            {vendor.vendor_name}
                          </Text>
                          <Text size="xs" c="dimmed" className="mono-ref">
                            {vendor.vendor_id}
                          </Text>
                        </Box>
                        {isLowest && (
                          <Badge color="teal" variant="filled" size="xs" style={{ flexShrink: 0 }}>
                            Lowest
                          </Badge>
                        )}
                      </Group>

                      {/* Eligibility & Validity */}
                      {(() => {
                        const failedQa = vendor.extraction.questionnaire.filter(
                          (q) => q.status === "Fail"
                        );
                        const missingQa = vendor.extraction.questionnaire.filter(
                          (q) => q.status === "Missing"
                        );
                        const reasons = failedQa.length > 0 ? failedQa : missingQa;
                        const reasonSummary = reasons
                          .map((q) => `${q.question_id}: ${q.question}`)
                          .join(" · ");
                        const reasonTooltip = reasons
                          .map((q) => `${q.question_id} (${q.status}): ${q.evidence || q.question}`)
                          .join(" | ");

                        return (
                          <Stack gap={3}>
                            <Group gap={4} wrap="wrap">
                              {vendor.extraction.overall_eligible ? (
                                <Badge
                                  color="teal"
                                  variant="light"
                                  size="xs"
                                  leftSection={<IconShieldCheck size={11} />}
                                >
                                  Eligible
                                </Badge>
                              ) : (
                                <Tooltip
                                  label={reasonTooltip || "Failed mandatory compliance check"}
                                  multiline
                                  w={280}
                                >
                                  <Badge
                                    color="red"
                                    variant="light"
                                    size="xs"
                                    leftSection={<IconShieldX size={11} />}
                                    style={{ cursor: "help" }}
                                  >
                                    Ineligible
                                  </Badge>
                                </Tooltip>
                              )}
                              {terms.expired && (
                                <Badge
                                  color="red"
                                  variant="filled"
                                  size="xs"
                                  leftSection={<IconClockExclamation size={11} />}
                                >
                                  Expired
                                </Badge>
                              )}
                              {terms.currency !== "INR" && (
                                <Badge color="blue" variant="outline" size="xs">
                                  {terms.currency}
                                </Badge>
                              )}
                            </Group>
                            {!vendor.extraction.overall_eligible && reasonSummary && (
                              <Tooltip label={reasonTooltip} multiline w={280}>
                                <Text size="xs" c="red.7" lineClamp={1} style={{ cursor: "help" }}>
                                  Failed {reasonSummary}
                                </Text>
                              </Tooltip>
                            )}
                          </Stack>
                        );
                      })()}

                      {/* Total & Coverage */}
                      <Box>
                        <Text fw={700} size="md" className="tabular-nums" lh={1.2}>
                          {formatInr(displayTotal)}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {likeForLike
                            ? `Like-for-like (${rfxLines.length} lines)`
                            : `Quoted total (${inclGst ? "Incl-GST" : "Ex-GST"})`}
                        </Text>
                      </Box>

                      <Box>
                        <Group justify="space-between" mb={2}>
                          <Text size="xs" c="dimmed">
                            Coverage
                          </Text>
                          <Text
                            size="xs"
                            fw={600}
                            className="tabular-nums"
                            c={vendor.coverage_pct < 100 ? "orange.8" : "teal.8"}
                          >
                            {vendor.quoted_count}/{vendor.total_rfx_lines} ({vendor.coverage_pct}%)
                          </Text>
                        </Group>
                        <Progress
                          value={vendor.coverage_pct}
                          size="xs"
                          color={vendor.coverage_pct < 100 ? "orange" : "teal"}
                        />
                      </Box>

                      {stats.needsReviewCount > 0 && (
                        <Text size="xs" c="red.7" fw={500}>
                          {stats.needsReviewCount} line(s) need review
                        </Text>
                      )}

                      <Text size="xs" c="dimmed" lineClamp={1}>
                        {terms.payment_terms || "Terms unspecified"}
                        {terms.delivery_lead_time ? ` · ${terms.delivery_lead_time}` : ""}
                      </Text>

                      {(vendor.source_files?.length ?? 0) > 0 && (
                        <Group gap={4} wrap="wrap">
                          {vendor.source_files!.map((f) => (
                            <Tooltip key={f.filename} label={`Open ${f.filename} in new tab`}>
                              <Anchor
                                href={vendorFileUrl(vendor.vendor_id, f.filename)}
                                target="_blank"
                                rel="noopener noreferrer"
                                underline="never"
                              >
                                <Badge
                                  size="xs"
                                  variant="outline"
                                  color="indigo"
                                  style={{ cursor: "pointer", textTransform: "uppercase" }}
                                >
                                  {f.kind}
                                </Badge>
                              </Anchor>
                            </Tooltip>
                          ))}
                        </Group>
                      )}
                    </Stack>
                  </Table.Th>
                );
              })}
            </Table.Tr>
          </Table.Thead>

          <Table.Tbody>
            {rfxLines.length === 0 ? (
              <Table.Tr>
                <Table.Td colSpan={vendors.length + 1}>
                  <Box py="xl" ta="center">
                    <Text fw={600} size="sm">
                      No lines match the current filters
                    </Text>
                    <Text size="xs" c="dimmed" mt={4}>
                      Try disabling Like-for-like or clearing your search and warranty filters.
                    </Text>
                  </Box>
                </Table.Td>
              </Table.Tr>
            ) : (
              rfxLines.map((rfxLine) => {
                // Find lowest comparable cell amount in this row
                let rowMin = Infinity;
                const rowAmounts = new Map<string, number>();
                for (const v of vendors) {
                  const ln = vendorLineMap.get(v.vendor_id)?.get(rfxLine.line_id);
                  if (!ln || !ln.quoted) continue;
                  if (ln.match_type === "not_comparable") continue;
                  if (ln.match_type === "equivalent" && !ln.buyer_confirmed_equivalent) continue;
                  const amt = getCellAmount(
                    ln,
                    inclGst,
                    showUnitRate,
                    toNumber(v.extraction.commercial_terms.gst_rate) ?? 0.18
                  );
                  if (amt !== null) {
                    rowAmounts.set(v.vendor_id, amt);
                    if (amt < rowMin) rowMin = amt;
                  }
                }

                return (
                  <Table.Tr key={rfxLine.line_id}>
                    <Table.Td
                      style={{
                        position: "sticky",
                        left: 0,
                        zIndex: 2,
                        backgroundColor: "var(--bl-surface)",
                        verticalAlign: "top",
                      }}
                    >
                      <Stack gap={3}>
                        <Group justify="space-between" gap={6}>
                          <Text size="xs" fw={700} className="mono-ref" c="blue.8">
                            {rfxLine.line_id}
                          </Text>
                          <Badge size="xs" variant="light" color="gray">
                            {rfxLine.category}
                          </Badge>
                        </Group>
                        <Text size="xs" fw={600} lh={1.3}>
                          {rfxLine.item}
                        </Text>
                        <Text size="xs" c="dimmed" lh={1.3} lineClamp={2}>
                          {rfxLine.spec}
                        </Text>
                        <Group gap="xs" mt={2}>
                          <Text size="xs" fw={500} className="tabular-nums">
                            Qty: {rfxLine.qty} {rfxLine.uom}
                          </Text>
                          {rfxLine.target_inr ? (
                            <Text size="xs" c="dimmed" className="tabular-nums">
                              Target: {formatInr(rfxLine.target_inr)}
                            </Text>
                          ) : null}
                        </Group>
                      </Stack>
                    </Table.Td>

                    {vendors.map((vendor) => {
                      const ln = vendorLineMap.get(vendor.vendor_id)?.get(rfxLine.line_id);
                      const isSelected =
                        selectedCell?.vendorId === vendor.vendor_id &&
                        selectedCell?.rfxLineId === rfxLine.line_id;

                      if (!ln || !ln.quoted) {
                        return (
                          <Table.Td key={vendor.vendor_id} style={{ verticalAlign: "middle" }}>
                            <button
                              type="button"
                              className="comparison-cell-btn"
                              data-selected={isSelected}
                              onClick={() =>
                                onSelectCell(
                                  vendor,
                                  ln ?? {
                                    rfx_line_id: rfxLine.line_id,
                                    rfx_description: `${rfxLine.item} (${rfxLine.spec})`,
                                    rfx_qty: rfxLine.qty,
                                    quoted: false,
                                    match_type: "missing",
                                    match_confidence: 0,
                                    match_reason: null,
                                    buyer_confirmed_equivalent: false,
                                    normalized_unit_inr_ex_gst: null,
                                    normalized_line_total_inr_ex_gst: null,
                                    normalized_line_total_inr_incl_gst: null,
                                    confidence: "needs_review",
                                    assumptions: [],
                                    needs_clarification: false,
                                    clarification_draft: null,
                                    raw_claim: null,
                                  },
                                  rfxLine
                                )
                              }
                            >
                              <Text size="xs" c="dimmed">
                                -- Not quoted
                              </Text>
                            </button>
                          </Table.Td>
                        );
                      }

                      const primaryAmt = getCellAmount(
                        ln,
                        inclGst,
                        showUnitRate,
                        toNumber(vendor.extraction.commercial_terms.gst_rate) ?? 0.18
                      );
                      const secondaryAmt = getCellAmount(
                        ln,
                        inclGst,
                        !showUnitRate,
                        toNumber(vendor.extraction.commercial_terms.gst_rate) ?? 0.18
                      );
                      const isLowestCell =
                        primaryAmt !== null && rowMin < Infinity && Math.abs(primaryAmt - rowMin) < 0.01;

                      return (
                        <Table.Td key={vendor.vendor_id} style={{ verticalAlign: "top", padding: 4 }}>
                          <button
                            type="button"
                            className="comparison-cell-btn"
                            data-selected={isSelected}
                            data-lowest={isLowestCell}
                            onClick={() => onSelectCell(vendor, ln, rfxLine)}
                          >
                            <Stack gap={4}>
                              <Group justify="space-between" align="baseline" gap={4} wrap="nowrap">
                                <Text fw={700} size="sm" className="tabular-nums">
                                  {formatInr(primaryAmt, showUnitRate)}
                                </Text>
                                {ln.raw_claim?.raw_currency && ln.raw_claim.raw_currency !== "INR" && (
                                  <Badge size="xs" variant="outline" color="blue">
                                    {ln.raw_claim.raw_currency}
                                  </Badge>
                                )}
                              </Group>

                              <Text size="xs" c="dimmed" className="tabular-nums">
                                {showUnitRate ? "Total: " : "Unit: "}
                                {formatInr(secondaryAmt, !showUnitRate)}
                                {ln.raw_claim?.pack_size && ln.raw_claim.pack_size > 1
                                  ? ` · Pack ${ln.raw_claim.pack_size}`
                                  : ""}
                              </Text>

                              {/* Trust & Match badges */}
                              <Group gap={4} wrap="wrap">
                                {ln.confidence === "verified" && (
                                  <Badge
                                    size="xs"
                                    variant="light"
                                    color="teal"
                                    leftSection={<IconShieldCheck size={10} />}
                                  >
                                    Verified
                                  </Badge>
                                )}
                                {ln.confidence === "assumed" && (
                                  <Tooltip
                                    label={ln.assumptions[0] || "Normalised with stated assumption"}
                                    multiline
                                    w={240}
                                  >
                                    <Badge
                                      size="xs"
                                      variant="light"
                                      color="orange"
                                      leftSection={<IconAlertTriangle size={10} />}
                                    >
                                      Assumed
                                    </Badge>
                                  </Tooltip>
                                )}
                                {ln.confidence === "needs_review" && (
                                  <Badge
                                    size="xs"
                                    variant="light"
                                    color="red"
                                    leftSection={<IconAlertTriangle size={10} />}
                                  >
                                    Review
                                  </Badge>
                                )}

                                {ln.match_type === "equivalent" && (
                                  <Badge
                                    size="xs"
                                    variant={ln.buyer_confirmed_equivalent ? "light" : "filled"}
                                    color={ln.buyer_confirmed_equivalent ? "teal" : "orange"}
                                    leftSection={ln.buyer_confirmed_equivalent ? <IconCheck size={10} /> : undefined}
                                  >
                                    {ln.buyer_confirmed_equivalent ? "Equiv. OK" : "Equiv.?"}
                                  </Badge>
                                )}
                                {ln.match_type === "not_comparable" && (
                                  <Badge size="xs" variant="filled" color="red">
                                    Not comp.
                                  </Badge>
                                )}
                                {ln.needs_clarification && (
                                  <Tooltip label="Clarification question drafted">
                                    <Badge size="xs" variant="outline" color="orange" px={4}>
                                      <IconMessageQuestion size={11} />
                                    </Badge>
                                  </Tooltip>
                                )}
                              </Group>
                            </Stack>
                          </button>
                        </Table.Td>
                      );
                    })}
                  </Table.Tr>
                );
              })
            )}
          </Table.Tbody>
        </Table>
      </ScrollArea>
    </Paper>
  );
}
