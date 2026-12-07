import { useState } from "react";
import {
  Accordion,
  Alert,
  Badge,
  Box,
  Button,
  Code,
  Group,
  List,
  Loader,
  Paper,
  Progress,
  ScrollArea,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconChartBar,
  IconDatabase,
  IconDownload,
  IconSend,
  IconSparkles,
} from "@tabler/icons-react";
import { IS_STATIC_DEMO, askAnalyst, exportAnalystCsv, formatInr } from "../api/client";
import type { AnalystChartSpec, AnalystResponse } from "../types/bid";

const STARTER_QUESTIONS = IS_STATIC_DEMO
  ? [
      "Compare total ex-GST spend and coverage across all 5 vendors, highlighting which vendors failed mandatory compliance.",
      "What if we split the award by cheapest compliant exact-match per line among eligible vendors only?",
      "If we accept V3 NexWave's AMD workstation equivalent (equivalent), how much would that single line save compared to V1 and V5_HOLDOUT?",
    ]
  : [
      "Compare total ex-GST spend and coverage across all 5 vendors, highlighting which vendors failed mandatory compliance.",
      "What if we split the award by cheapest compliant exact-match per line among eligible vendors only?",
      "Which lines have spec downgrades (not_comparable) or assumed values that need buyer review?",
      "Break down spend by hardware category for the eligible vendors.",
    ];

const SERIES_COLORS = ["indigo", "teal", "orange", "grape", "cyan"];

function ChartCard({ chart }: { chart: AnalystChartSpec }) {
  const maxVal = Math.max(
    1,
    ...chart.series.flatMap((s) => s.values.map((v) => (Number.isFinite(v) ? v : 0)))
  );

  return (
    <Paper withBorder p="sm" radius="md" bg="var(--bl-surface-muted)">
      <Group justify="space-between" mb="xs">
        <Group gap={6}>
          <IconChartBar size={16} color="var(--mantine-color-indigo-6)" />
          <Text fw={600} size="sm">
            {chart.title}
          </Text>
        </Group>
        <Badge size="xs" variant="light">
          {chart.unit}
        </Badge>
      </Group>

      <Stack gap="xs">
        {chart.labels.map((label, idx) => (
          <Box key={`${label}-${idx}`}>
            <Text size="xs" fw={500} mb={3}>
              {label}
            </Text>
            <Stack gap={4}>
              {chart.series.map((s, sIdx) => {
                const raw = s.values[idx] ?? 0;
                const pct = Math.max(2, Math.min(100, (raw / maxVal) * 100));
                const formatted =
                  chart.unit.toUpperCase() === "INR"
                    ? formatInr(raw)
                    : `${raw.toLocaleString("en-IN")} ${chart.unit}`;
                return (
                  <Group key={s.name} gap="xs" wrap="nowrap">
                    {chart.series.length > 1 && (
                      <Text size="xs" c="dimmed" w={120} truncate>
                        {s.name}
                      </Text>
                    )}
                    <Box style={{ flex: 1 }}>
                      <Progress
                        value={pct}
                        size="lg"
                        radius="sm"
                        color={SERIES_COLORS[sIdx % SERIES_COLORS.length]}
                      />
                    </Box>
                    <Text size="xs" fw={600} w={110} ta="right">
                      {formatted}
                    </Text>
                  </Group>
                );
              })}
            </Stack>
          </Box>
        ))}
      </Stack>
    </Paper>
  );
}

export function AnalystPanel() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AnalystResponse[]>([]);

  const submitQuestion = async (qText?: string) => {
    const prompt = (qText ?? question).trim();
    if (!prompt || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await askAnalyst(prompt);
      setHistory((prev) => [res, ...prev]);
      if (!qText) setQuestion("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analyst query failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Stack gap="md">
      <Paper withBorder p="md" radius="md" bg="var(--bl-surface)">
        <Stack gap="sm">
          <Group justify="space-between" wrap="wrap">
            <Group gap="xs">
              <IconSparkles size={18} color="var(--mantine-color-indigo-6)" />
              <Title order={5}>Procurement Analyst (Read-Only DuckDB SQL)</Title>
            </Group>
            <Badge variant="light" color="indigo">
              Every figure grounded in SQL tool results
            </Badge>
          </Group>

          <Group gap="xs" align="flex-end">
            <TextInput
              style={{ flex: 1 }}
              placeholder="Ask any question over the 5 vendor bids, specs, compliance, or split-award scenarios..."
              value={question}
              onChange={(e) => setQuestion(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void submitQuestion();
              }}
              disabled={loading}
            />
            <Button
              leftSection={loading ? <Loader size={14} color="white" /> : <IconSend size={14} />}
              onClick={() => void submitQuestion()}
              disabled={loading || !question.trim()}
            >
              Ask Analyst
            </Button>
          </Group>

          <Group gap={6} wrap="wrap">
            <Text size="xs" c="dimmed">
              Try:
            </Text>
            {STARTER_QUESTIONS.map((q) => (
              <Button
                key={q}
                size="compact-xs"
                variant="light"
                color="gray"
                disabled={loading}
                onClick={() => void submitQuestion(q)}
              >
                {q.length > 68 ? `${q.slice(0, 68)}...` : q}
              </Button>
            ))}
          </Group>

          {error && (
            <Alert color="red" icon={<IconAlertCircle size={16} />} title="Analyst error">
              {error}
            </Alert>
          )}
        </Stack>
      </Paper>

      {history.map((item, idx) => (
        <Paper key={`${item.question}-${idx}`} withBorder p="md" radius="md" bg="var(--bl-surface)">
          <Stack gap="sm">
            <Group justify="space-between" wrap="wrap">
              <Text fw={700} size="sm" c="indigo.8">
                Q: {item.question}
              </Text>
              <Badge size="xs" variant="outline" color="gray">
                {item.queries.length} SQL {item.queries.length === 1 ? "query" : "queries"}
              </Badge>
            </Group>

            <MarkdownAnswer text={item.answer} />

            {item.charts.map((chart, cIdx) => (
              <ChartCard key={`${chart.title}-${cIdx}`} chart={chart} />
            ))}

            {item.queries.length > 0 && (
              <Accordion variant="separated" radius="sm">
                {item.queries.map((q, qIdx) => (
                  <Accordion.Item key={qIdx} value={`q-${idx}-${qIdx}`}>
                    <Accordion.Control icon={<IconDatabase size={15} />}>
                      <Group justify="space-between" pr="sm" wrap="nowrap">
                        <Text size="xs" fw={600} truncate>
                          SQL #{qIdx + 1}: {q.sql.replace(/\s+/g, " ").slice(0, 90)}
                        </Text>
                        <Badge size="xs" color={q.error ? "red" : "teal"} variant="light">
                          {q.error ? "Error" : `${q.row_count} rows`}
                        </Badge>
                      </Group>
                    </Accordion.Control>
                    <Accordion.Panel>
                      <Stack gap="xs">
                        <Group justify="space-between" align="center">
                          <Text size="xs" fw={600} c="dimmed">
                            Executed DuckDB Query (read-only)
                          </Text>
                          {!q.error && (
                            <Button
                              size="compact-xs"
                              variant="light"
                              leftSection={<IconDownload size={12} />}
                              onClick={() => void exportAnalystCsv(q.sql)}
                            >
                              Export CSV
                            </Button>
                          )}
                        </Group>
                        <Code block>{q.sql}</Code>
                        {q.error ? (
                          <Alert color="red" variant="light">
                            {q.error}
                          </Alert>
                        ) : (
                          <ScrollArea mah={260}>
                            <Table striped withTableBorder withColumnBorders fz="xs">
                              <Table.Thead>
                                <Table.Tr>
                                  {q.columns.map((col) => (
                                    <Table.Th key={col}>{col}</Table.Th>
                                  ))}
                                </Table.Tr>
                              </Table.Thead>
                              <Table.Tbody>
                                {q.rows.slice(0, 50).map((row, rIdx) => (
                                  <Table.Tr key={rIdx}>
                                    {row.map((cell, cIdx) => (
                                      <Table.Td key={cIdx}>
                                        {cell === null ? "--" : String(cell)}
                                      </Table.Td>
                                    ))}
                                  </Table.Tr>
                                ))}
                              </Table.Tbody>
                            </Table>
                          </ScrollArea>
                        )}
                      </Stack>
                    </Accordion.Panel>
                  </Accordion.Item>
                ))}
              </Accordion>
            )}
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const cleaned = text.replace(/<br\s*\/?>/gi, " ");
  const parts = cleaned.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <Code key={i} fz="xs">
          {part.slice(1, -1)}
        </Code>
      );
    }
    return part;
  });
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

function MarkdownAnswer({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed || /^-{3,}$/.test(trimmed)) {
      i += 1;
      continue;
    }

    // Markdown table
    if (trimmed.startsWith("|") && i + 1 < lines.length && /^\|?[\s:-]+\|/.test(lines[i + 1].trim())) {
      const headers = parseTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <ScrollArea key={`tbl-${i}`} type="auto">
          <Table striped withTableBorder withColumnBorders fz="xs">
            <Table.Thead>
              <Table.Tr>
                {headers.map((h, idx) => (
                  <Table.Th key={idx}>{renderInlineMarkdown(h)}</Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((r, rIdx) => (
                <Table.Tr key={rIdx}>
                  {headers.map((_, cIdx) => (
                    <Table.Td key={cIdx}>{renderInlineMarkdown(r[cIdx] ?? "")}</Table.Td>
                  ))}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      );
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const order = level === 1 ? 4 : level === 2 ? 5 : 6;
      blocks.push(
        <Title key={`h-${i}`} order={order} mt={4}>
          {renderInlineMarkdown(headingMatch[2])}
        </Title>
      );
      i += 1;
      continue;
    }

    // Bullet list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <List key={`ul-${i}`} size="sm" spacing={4} withPadding>
          {items.map((it, idx) => (
            <List.Item key={idx}>{renderInlineMarkdown(it)}</List.Item>
          ))}
        </List>
      );
      continue;
    }

    blocks.push(
      <Text key={`p-${i}`} size="sm" style={{ lineHeight: 1.55 }}>
        {renderInlineMarkdown(trimmed)}
      </Text>
    );
    i += 1;
  }

  return <Stack gap={6}>{blocks}</Stack>;
}
