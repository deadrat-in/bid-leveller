import {
  Badge,
  Button,
  CopyButton,
  Drawer,
  Group,
  Paper,
  ScrollArea,
  Stack,
  Text,
} from "@mantine/core";
import { IconCheck, IconCopy, IconMessageQuestion } from "@tabler/icons-react";
import type { NormalisedLine, ProcessedVendor, RfxLine } from "../types/bid";

interface ClarificationsDrawerProps {
  opened: boolean;
  onClose: () => void;
  vendors: ProcessedVendor[];
  rfxLines: RfxLine[];
  onInspectLine: (vendor: ProcessedVendor, line: NormalisedLine, rfxLine: RfxLine) => void;
}

export function ClarificationsDrawer({
  opened,
  onClose,
  vendors,
  rfxLines,
  onInspectLine,
}: ClarificationsDrawerProps) {
  const rfxMap = new Map(rfxLines.map((l) => [l.line_id, l]));

  const vendorClarifications = vendors
    .map((v) => ({
      vendor: v,
      items: v.lines.filter((ln) => ln.needs_clarification || Boolean(ln.clarification_draft)),
    }))
    .filter((entry) => entry.items.length > 0);

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position="right"
      size="lg"
      title={
        <Group gap="xs">
          <IconMessageQuestion size={18} />
          <Text fw={600} size="sm">
            Vendor Clarification Drafts
          </Text>
        </Group>
      }
      scrollAreaComponent={ScrollArea.Autosize}
    >
      <Stack gap="md" pb="xl">
        {vendorClarifications.length === 0 ? (
          <Text size="sm" c="dimmed">
            No open clarification items across the current vendor quotes.
          </Text>
        ) : (
          vendorClarifications.map(({ vendor, items }) => {
            const combinedEmail = [
              `Subject: Clarification Request - ${vendor.vendor_name}`,
              "",
              ...items.map(
                (ln, i) =>
                  `${i + 1}. [${ln.rfx_line_id}] ${ln.clarification_draft || "Please confirm pricing and specification."}`
              ),
            ].join("\n");

            return (
              <Paper key={vendor.vendor_id} withBorder p="sm" radius="md">
                <Group justify="space-between" mb="xs">
                  <BoxWithTitle name={vendor.vendor_name} count={items.length} />
                  <CopyButton value={combinedEmail}>
                    {({ copied, copy }) => (
                      <Button
                        size="xs"
                        variant="light"
                        color={copied ? "teal" : "blue"}
                        leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                        onClick={copy}
                      >
                        {copied ? "Copied Email" : "Copy All"}
                      </Button>
                    )}
                  </CopyButton>
                </Group>

                <Stack gap="xs">
                  {items.map((ln) => {
                    const rfxLine = rfxMap.get(ln.rfx_line_id);
                    return (
                      <Paper key={ln.rfx_line_id} p="xs" bg="var(--bl-surface-muted)" radius="sm" withBorder>
                        <Group justify="space-between" mb={4}>
                          <Group gap={6}>
                            <Badge size="xs" variant="outline" className="mono-ref">
                              {ln.rfx_line_id}
                            </Badge>
                            <Badge size="xs" color={ln.confidence === "needs_review" ? "red" : "orange"} variant="light">
                              {ln.confidence.replace("_", " ")}
                            </Badge>
                          </Group>
                          {rfxLine && (
                            <Button
                              size="compact-xs"
                              variant="subtle"
                              onClick={() => {
                                onClose();
                                onInspectLine(vendor, ln, rfxLine);
                              }}
                            >
                              Inspect source
                            </Button>
                          )}
                        </Group>
                        <Text size="xs" lh={1.4}>
                          {ln.clarification_draft || "Please clarify unit basis, specification, or missing quote."}
                        </Text>
                      </Paper>
                    );
                  })}
                </Stack>
              </Paper>
            );
          })
        )}
      </Stack>
    </Drawer>
  );
}

function BoxWithTitle({ name, count }: { name: string; count: number }) {
  return (
    <Group gap="xs">
      <Text fw={600} size="sm">
        {name}
      </Text>
      <Badge size="xs" color="orange" variant="filled">
        {count}
      </Badge>
    </Group>
  );
}
