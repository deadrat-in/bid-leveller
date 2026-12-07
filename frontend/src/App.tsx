import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Container,
  Group,
  Paper,
  SegmentedControl,
  Select,
  Skeleton,
  Stack,
  Switch,
  Tabs,
  Text,
  TextInput,
  Title,
  Tooltip,
  UnstyledButton,
  useComputedColorScheme,
  useMantineColorScheme,
} from "@mantine/core";
import logoUrl from "./assets/bidleveller-logo.png";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconCheck,
  IconChecklist,
  IconCurrencyRupee,
  IconMessageQuestion,
  IconMoon,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconSparkles,
  IconSun,
  IconTable,
  IconTrash,
  IconUpload,
  IconWand,
} from "@tabler/icons-react";
import {
  IS_STATIC_DEMO,
  activateRfx,
  clearVendors,
  confirmEquivalent,
  createProject,
  fetchComparison,
  fetchProjects,
  resetSampleWorkspace,
  selectProjectRfx,
} from "./api/client";
import { AnalystPanel } from "./components/AnalystPanel";
import { RfxCopilotPanel } from "./components/RfxCopilotPanel";
import { ClarificationsDrawer } from "./components/ClarificationsDrawer";
import { ComparisonTable, isLineComparableForVendor } from "./components/ComparisonTable";
import { ProjectsHub } from "./components/ProjectsHub";
import { ProvenanceDrawer } from "./components/ProvenanceDrawer";
import { QuestionnairePanel } from "./components/QuestionnairePanel";
import { UploadVendorModal } from "./components/UploadVendorModal";
import { WelcomeScreen } from "./components/WelcomeScreen";
import type {
  ComparisonResponse,
  NormalisedLine,
  ProcessedVendor,
  ProjectSummary,
  RfxDraft,
  RfxLine,
} from "./types/bid";

const VALID_TABS = new Set(["matrix", "questionnaire", "analyst", "copilot"]);

type ParsedRoute =
  | { view: "welcome" }
  | { view: "hub" }
  | { view: "workspace"; projectId: string; draftingOnly: true; tab: "copilot" }
  | { view: "workspace"; projectId: string; rfxId: string; draftingOnly: false; tab: string };

function currentRoutePath(): string {
  if (IS_STATIC_DEMO) {
    const h = window.location.hash.replace(/^#/, "");
    return h || "/projects";
  }
  return window.location.pathname;
}

function parseRoute(pathname: string): ParsedRoute {
  const parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  if (parts[0] === "projects") {
    if (parts.length === 1) return { view: "hub" };
    const projectId = parts[1];
    if (parts[2] === "new-rfx") {
      return { view: "workspace", projectId, draftingOnly: true, tab: "copilot" };
    }
    if (parts[2] === "rfx" && parts[3]) {
      const tab = parts[4] && VALID_TABS.has(parts[4]) ? parts[4] : "matrix";
      return { view: "workspace", projectId, rfxId: parts[3], draftingOnly: false, tab };
    }
    return { view: "hub" };
  }
  return { view: "welcome" };
}

function pushRoute(path: string, replace = false) {
  if (IS_STATIC_DEMO) {
    const targetHash = `#${path}`;
    if (window.location.hash === targetHash) return;
    if (replace) {
      window.history.replaceState(null, "", targetHash);
    } else {
      window.history.pushState(null, "", targetHash);
    }
    return;
  }
  if (window.location.pathname === path) return;
  if (replace) {
    window.history.replaceState(null, "", path);
  } else {
    window.history.pushState(null, "", path);
  }
}

export function App() {
  const { setColorScheme } = useMantineColorScheme();
  const computedColorScheme = useComputedColorScheme("light", { getInitialValueInEffect: true });
  const [view, setView] = useState<"welcome" | "hub" | "workspace">("welcome");
  const [buyerName, setBuyerName] = useState("Procurement Lead");
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [draftingOnly, setDraftingOnly] = useState(false);
  const [data, setData] = useState<ComparisonResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // View controls
  const [activeTab, setActiveTab] = useState<string>("matrix");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [minWarranty, setMinWarranty] = useState<string>("0");
  const [likeForLike, setLikeForLike] = useState(false);
  const [needsAttentionOnly, setNeedsAttentionOnly] = useState(false);
  const [taxMode, setTaxMode] = useState<string>("ex_gst");
  const [rateMode, setRateMode] = useState<string>("line_total");

  // Drawers & Modals
  const [selectedCell, setSelectedCell] = useState<{
    vendorId: string;
    rfxLineId: string;
  } | null>(null);
  const [clarificationsOpen, setClarificationsOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [uploadBanner, setUploadBanner] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    setProjectsError(null);
    try {
      const res = await fetchProjects();
      setProjects(res.projects);
      setActiveProjectId((prev) => prev ?? res.active_project_id);
    } catch (err) {
      setProjectsError(err instanceof Error ? err.message : "Failed to load projects");
    } finally {
      setProjectsLoading(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchComparison();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load comparison data");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleOpenRfx = useCallback(async (projectId: string, rfxId: string, tab = "matrix") => {
    setWorkspaceBusy(true);
    setError(null);
    setUploadBanner(null);
    setSelectedCell(null);
    setDraftingOnly(false);
    try {
      const res = await selectProjectRfx(projectId, rfxId);
      setActiveProjectId(projectId);
      setData(res);
      setActiveTab(tab);
      setView("workspace");
      pushRoute(
        `/projects/${encodeURIComponent(projectId)}/rfx/${encodeURIComponent(rfxId)}/${tab}`
      );
    } catch (err) {
      setProjectsError(err instanceof Error ? err.message : "Failed to open RFx");
    } finally {
      setWorkspaceBusy(false);
    }
  }, []);

  const handleCreateProject = useCallback(async (name: string, description: string) => {
    const created = await createProject(name, description);
    setProjects((prev) => [...prev, created]);
  }, []);

  const handleNewRfxInProject = useCallback(
    async (projectId: string) => {
      setActiveProjectId(projectId);
      setDraftingOnly(true);
      if (!data) {
        await loadData();
      }
      setActiveTab("copilot");
      setView("workspace");
      pushRoute(`/projects/${encodeURIComponent(projectId)}/new-rfx`);
    },
    [data, loadData]
  );

  const syncFromLocation = useCallback(async () => {
    const route = parseRoute(currentRoutePath());
    if (route.view === "welcome") {
      setView("welcome");
      return;
    }
    if (route.view === "hub") {
      setView("hub");
      void loadProjects();
      return;
    }
    if (route.draftingOnly) {
      setActiveProjectId(route.projectId);
      setDraftingOnly(true);
      setActiveTab("copilot");
      setView("workspace");
      await loadData();
      return;
    }
    setLoading(true);
    try {
      const res = await selectProjectRfx(route.projectId, route.rfxId);
      setActiveProjectId(route.projectId);
      setDraftingOnly(false);
      setData(res);
      setActiveTab(route.tab);
      setView("workspace");
    } catch {
      pushRoute("/projects", true);
      setView("hub");
      void loadProjects();
    } finally {
      setLoading(false);
    }
  }, [loadData, loadProjects]);

  useEffect(() => {
    if (IS_STATIC_DEMO || window.location.pathname !== "/") {
      void syncFromLocation();
    }
    const onPopState = () => {
      void syncFromLocation();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [syncFromLocation]);

  const handleConfirmEquivalent = useCallback(
    async (vendorId: string, rfxLineId: string, confirmed: boolean) => {
      await confirmEquivalent(vendorId, rfxLineId, confirmed);
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          vendors: prev.vendors.map((v) =>
            v.vendor_id !== vendorId
              ? v
              : {
                  ...v,
                  lines: v.lines.map((ln) =>
                    ln.rfx_line_id !== rfxLineId
                      ? ln
                      : { ...ln, buyer_confirmed_equivalent: confirmed }
                  ),
                }
          ),
        };
      });
    },
    []
  );

  const handleUploadedVendor = useCallback((vendor: ProcessedVendor) => {
    setData((prev) => {
      if (!prev) return prev;
      const others = prev.vendors.filter((v) => v.vendor_id !== vendor.vendor_id);
      return { ...prev, vendors: [...others, vendor] };
    });
    const needsReview = vendor.lines.filter((l) => l.confidence === "needs_review").length;
    setUploadBanner(
      `Ingested ${vendor.vendor_name} (${vendor.vendor_id}): ${vendor.quoted_count}/${vendor.total_rfx_lines} lines quoted, ${needsReview} marked needs review.`
    );
    setActiveTab("matrix");
  }, []);

  const handleClearVendors = useCallback(async () => {
    setWorkspaceBusy(true);
    setError(null);
    setUploadBanner(null);
    setSelectedCell(null);
    try {
      const next = await clearVendors();
      setData(next);
      setActiveTab("matrix");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear vendors");
    } finally {
      setWorkspaceBusy(false);
    }
  }, []);

  const handleResetSample = useCallback(async () => {
    setWorkspaceBusy(true);
    setError(null);
    setUploadBanner(null);
    setSelectedCell(null);
    setDraftingOnly(false);
    try {
      const next = await resetSampleWorkspace();
      setActiveProjectId("PRJ-2026-IT");
      setData(next);
      setActiveTab("matrix");
      pushRoute(`/projects/PRJ-2026-IT/rfx/${encodeURIComponent(next.rfx.rfx_id)}/matrix`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sample tender");
    } finally {
      setWorkspaceBusy(false);
    }
  }, []);

  const handleActivateRfx = useCallback(
    async (draft: RfxDraft) => {
      setWorkspaceBusy(true);
      setError(null);
      setUploadBanner(null);
      setSelectedCell(null);
      try {
        const pid = activeProjectId ?? "PRJ-2026-IT";
        const next = await activateRfx(draft, activeProjectId ?? undefined);
        setDraftingOnly(false);
        setData(next);
        setActiveTab("matrix");
        pushRoute(
          `/projects/${encodeURIComponent(pid)}/rfx/${encodeURIComponent(next.rfx.rfx_id)}/matrix`
        );
        void loadProjects();
      } finally {
        setWorkspaceBusy(false);
      }
    },
    [activeProjectId, loadProjects]
  );

  const categories = useMemo(() => {
    if (!data) return [];
    const set = new Set(data.rfx.lines.map((l) => l.category));
    return Array.from(set).sort();
  }, [data]);

  const totalClarifications = useMemo(() => {
    if (!data) return 0;
    return data.vendors.reduce(
      (acc, v) => acc + v.lines.filter((ln) => ln.needs_clarification || ln.clarification_draft).length,
      0
    );
  }, [data]);

  const filteredLines = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    const minW = Number(minWarranty) || 0;

    return data.rfx.lines.filter((rfxLine) => {
      if (categoryFilter !== "all" && rfxLine.category !== categoryFilter) return false;
      if (
        q &&
        !rfxLine.line_id.toLowerCase().includes(q) &&
        !rfxLine.item.toLowerCase().includes(q) &&
        !rfxLine.spec.toLowerCase().includes(q)
      ) {
        return false;
      }

      const vendorLines = data.vendors.map((v) =>
        v.lines.find((ln) => ln.rfx_line_id === rfxLine.line_id)
      );

      if (likeForLike) {
        const allComparable = vendorLines.every((ln) => isLineComparableForVendor(ln));
        if (!allComparable) return false;
      }

      if (minW > 0) {
        const anyMeetsWarranty = vendorLines.some(
          (ln) => (ln?.raw_claim?.specs.warranty_years ?? 0) >= minW
        );
        if (!anyMeetsWarranty) return false;
      }

      if (needsAttentionOnly) {
        const anyNeedsAttention = vendorLines.some(
          (ln) =>
            ln &&
            (ln.confidence === "needs_review" ||
              ln.confidence === "assumed" ||
              ln.needs_clarification ||
              (ln.match_type === "equivalent" && !ln.buyer_confirmed_equivalent) ||
              ln.match_type === "not_comparable" ||
              !ln.quoted)
        );
        if (!anyNeedsAttention) return false;
      }

      return true;
    });
  }, [data, search, categoryFilter, minWarranty, likeForLike, needsAttentionOnly]);

  const activeSelection = useMemo(() => {
    if (!data || !selectedCell) return { vendor: null, line: null, rfxLine: null };
    const vendor = data.vendors.find((v) => v.vendor_id === selectedCell.vendorId) ?? null;
    const rfxLine = data.rfx.lines.find((l) => l.line_id === selectedCell.rfxLineId) ?? null;
    const line =
      vendor?.lines.find((ln) => ln.rfx_line_id === selectedCell.rfxLineId) ??
      (rfxLine
        ? {
            rfx_line_id: rfxLine.line_id,
            rfx_description: `${rfxLine.item} (${rfxLine.spec})`,
            rfx_qty: rfxLine.qty,
            quoted: false,
            match_type: "missing" as const,
            match_confidence: 0,
            match_reason: null,
            buyer_confirmed_equivalent: false,
            normalized_unit_inr_ex_gst: null,
            normalized_line_total_inr_ex_gst: null,
            normalized_line_total_inr_incl_gst: null,
            confidence: "needs_review" as const,
            assumptions: [],
            needs_clarification: false,
            clarification_draft: null,
            raw_claim: null,
          }
        : null);
    return { vendor, line, rfxLine };
  }, [data, selectedCell]);

  const handleSelectCell = useCallback(
    (vendor: ProcessedVendor, line: NormalisedLine, rfxLine: RfxLine) => {
      setSelectedCell({ vendorId: vendor.vendor_id, rfxLineId: rfxLine.line_id });
      void line;
    },
    []
  );

  return (
    <Box mih="100vh" bg="var(--bl-bg)">
      {/* Top Application Bar */}
      <Box
        bg="var(--bl-surface)"
        style={{ borderBottom: "1px solid var(--bl-border)" }}
        py="sm"
        px="md"
      >
        <Container size={1440} px={0}>
          <Group justify="space-between" align="center" wrap="wrap" gap="sm">
            <UnstyledButton
              onClick={() => {
                setDraftingOnly(false);
                setSelectedCell(null);
                setView("hub");
                pushRoute("/projects");
                void loadProjects();
              }}
              aria-label="Go to Procurement Projects"
              style={{ cursor: "pointer" }}
            >
              <Group gap="sm" align="center">
                <Box
                  style={
                    computedColorScheme === "dark"
                      ? { backgroundColor: "#ffffff", padding: "4px 10px", borderRadius: 6 }
                      : undefined
                  }
                >
                  <img
                    src={logoUrl}
                    alt="BidLeveller — From Quotes to Clarity"
                    style={{ height: 36, width: "auto", display: "block" }}
                  />
                </Box>
                <Badge variant="light" color="indigo" size="sm">
                  AI Bid Comparison Workspace
                </Badge>
                {IS_STATIC_DEMO && (
                  <Badge variant="light" color="teal" size="sm">
                    Static Archive (Cached Demo)
                  </Badge>
                )}
              </Group>
            </UnstyledButton>

            <Group gap="xs" wrap="wrap">
              {view === "workspace" && (
                <Button
                  size="xs"
                  variant="subtle"
                  color="gray"
                  leftSection={<IconArrowLeft size={14} />}
                  onClick={() => {
                    setView("hub");
                    pushRoute("/projects");
                    void loadProjects();
                  }}
                >
                  Projects
                </Button>
              )}
              {view === "workspace" && data && (
                <Badge
                  variant="light"
                  color="gray"
                  size="md"
                  leftSection={<IconCurrencyRupee size={13} />}
                  className="tabular-nums"
                >
                  1 USD = ₹{data.fx_rates.USD} · 1 EUR = ₹{data.fx_rates.EUR} ({data.fx_rates.rate_date})
                </Badge>
              )}
              {view === "workspace" && !draftingOnly && data && data.vendors.length > 0 && (
                <Tooltip label="Clear all vendors to run a live upload demo from a blank table">
                  <Button
                    size="xs"
                    variant="subtle"
                    color="gray"
                    leftSection={<IconTrash size={14} />}
                    loading={workspaceBusy}
                    onClick={() => void handleClearVendors()}
                  >
                    Clear Vendors
                  </Button>
                </Tooltip>
              )}
              {view === "workspace" &&
                !draftingOnly &&
                data &&
                (data.vendors.length === 0 || data.rfx.rfx_id !== "RFX-2026-ITHW-042") && (
                  <Button
                    size="xs"
                    variant="light"
                    color="indigo"
                    leftSection={<IconRefresh size={14} />}
                    loading={workspaceBusy}
                    onClick={() => void handleResetSample()}
                  >
                    Load 5-Vendor Sample
                  </Button>
                )}
              {view === "workspace" && !draftingOnly && (
                <>
                  <Button
                    size="xs"
                    variant="default"
                    leftSection={<IconMessageQuestion size={14} />}
                    onClick={() => setClarificationsOpen(true)}
                    disabled={!data || data.vendors.length === 0}
                  >
                    Clarifications ({totalClarifications})
                  </Button>
                  <Button
                    size="xs"
                    leftSection={<IconUpload size={14} />}
                    onClick={() => setUploadOpen(true)}
                    disabled={!data}
                  >
                    Upload Quote
                  </Button>
                </>
              )}
              <Tooltip label={computedColorScheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
                <ActionIcon
                  variant="default"
                  size="md"
                  aria-label="Toggle colour scheme"
                  onClick={() => setColorScheme(computedColorScheme === "dark" ? "light" : "dark")}
                >
                  {computedColorScheme === "dark" ? <IconSun size={15} /> : <IconMoon size={15} />}
                </ActionIcon>
              </Tooltip>
            </Group>
          </Group>
        </Container>
      </Box>

      {/* Main Content */}
      <Container size={1440} py="md" px="md">
        {view === "welcome" ? (
          <WelcomeScreen
            defaultName={buyerName}
            onEnter={(name) => {
              setBuyerName(name);
              setView("hub");
              pushRoute("/projects");
              void loadProjects();
            }}
          />
        ) : view === "hub" ? (
          <ProjectsHub
            buyerName={buyerName}
            projects={projects}
            loading={projectsLoading}
            error={projectsError}
            busy={workspaceBusy}
            onOpenRfx={(projectId, rfxId) => void handleOpenRfx(projectId, rfxId)}
            onCreateProject={handleCreateProject}
            onNewRfxInProject={(projectId) => void handleNewRfxInProject(projectId)}
          />
        ) : loading ? (
          <Stack gap="md">
            <Skeleton height={44} radius="md" />
            <Skeleton height={520} radius="md" />
          </Stack>
        ) : error ? (
          <Alert
            color="red"
            icon={<IconAlertCircle size={18} />}
            title="Could not load comparison matrix"
          >
            <Stack gap="xs">
              <Text size="sm">{error}</Text>
              <Group>
                <Button
                  size="xs"
                  variant="outline"
                  color="red"
                  leftSection={<IconRefresh size={14} />}
                  onClick={() => void loadData()}
                >
                  Retry
                </Button>
              </Group>
            </Stack>
          </Alert>
        ) : data ? (
          <Stack gap="sm">
            {/* Active Tender Context Strip */}
            <Paper withBorder px="sm" py="xs" radius="md" bg="var(--bl-surface)">
              <Group justify="space-between" align="center" wrap="wrap" gap="xs">
                {draftingOnly ? (
                  <Group gap="xs" wrap="wrap">
                    <Badge variant="light" color="indigo" size="sm" className="mono-ref">
                      {activeProjectId ?? "New Project"}
                    </Badge>
                    <Text size="sm" fw={600}>
                      Drafting New RFx
                    </Text>
                    <Text size="xs" c="dimmed">
                      · Generate or edit your RFx below, then click &quot;Use as Active RFx&quot; to
                      open its comparison matrix.
                    </Text>
                  </Group>
                ) : (
                  <>
                    <Group gap="xs" wrap="wrap">
                      <Badge variant="outline" color="gray" size="sm" className="mono-ref">
                        {data.rfx.rfx_id}
                      </Badge>
                      <Text size="sm" fw={600}>
                        {data.rfx.title}
                      </Text>
                      <Text size="xs" c="dimmed">
                        · Delivery: {data.rfx.delivery_location} · {data.rfx.lines.length} lines
                      </Text>
                      {data.rfx.rfx_id === "RFX-2026-ITHW-042" && (
                        <Badge variant="dot" color="gray" size="xs">
                          Synthetic Sample Tender
                        </Badge>
                      )}
                    </Group>
                    <Button
                      size="xs"
                      variant="subtle"
                      leftSection={<IconPlus size={13} />}
                      onClick={() => setActiveTab("copilot")}
                    >
                      New RFx in Co-pilot
                    </Button>
                  </>
                )}
              </Group>
            </Paper>

            {uploadBanner && (
              <Alert
                color="teal"
                icon={<IconCheck size={16} />}
                withCloseButton
                onClose={() => setUploadBanner(null)}
              >
                <Text size="xs">{uploadBanner}</Text>
              </Alert>
            )}

            <Tabs
              value={activeTab}
              onChange={(v) => {
                const nextTab = v || "matrix";
                setActiveTab(nextTab);
                if (!draftingOnly && activeProjectId && data) {
                  pushRoute(
                    `/projects/${encodeURIComponent(activeProjectId)}/rfx/${encodeURIComponent(data.rfx.rfx_id)}/${nextTab}`
                  );
                }
              }}
            >
            <Group justify="space-between" align="center" mb="sm" wrap="wrap" gap="sm">
              <Tabs.List>
                <Tabs.Tab value="matrix" leftSection={<IconTable size={15} />} disabled={draftingOnly}>
                  Comparison Matrix ({data.rfx.lines.length} lines · {data.vendors.length} vendors)
                </Tabs.Tab>
                <Tabs.Tab
                  value="questionnaire"
                  leftSection={<IconChecklist size={15} />}
                  disabled={draftingOnly}
                >
                  Questionnaire & Terms
                </Tabs.Tab>
                <Tabs.Tab value="analyst" leftSection={<IconSparkles size={15} />} disabled={draftingOnly}>
                  Analyst Agent
                </Tabs.Tab>
                <Tabs.Tab value="copilot" leftSection={<IconWand size={15} />}>
                  RFx Co-pilot
                </Tabs.Tab>
              </Tabs.List>

              {activeTab === "matrix" && (
                <Text size="xs" c="dimmed">
                  Click any cell to inspect source provenance, assumptions, and equivalence.
                </Text>
              )}
            </Group>

            <Tabs.Panel value="matrix">
              {data.vendors.length === 0 ? (
                <Paper withBorder p="xl" radius="md" bg="var(--bl-surface)">
                  <Stack align="center" gap="sm" py="md">
                    <Badge variant="light" color="indigo" size="md">
                      Ready for Vendor Quotes
                    </Badge>
                    <Title order={4} ta="center">
                      No vendor quotes loaded for {data.rfx.rfx_id}
                    </Title>
                    <Text size="sm" c="dimmed" ta="center" maw={560}>
                      Upload a vendor quote (PDF, Word, Excel, email, or photo) to run live extraction,
                      normalisation, and spec matching against the {data.rfx.lines.length} RFx line
                      items—or load the 5-vendor synthetic benchmark.
                    </Text>
                    <Group gap="sm" mt="xs">
                      <Button
                        leftSection={<IconUpload size={15} />}
                        onClick={() => setUploadOpen(true)}
                      >
                        Upload Vendor Quote
                      </Button>
                      <Button
                        variant="default"
                        leftSection={<IconRefresh size={15} />}
                        loading={workspaceBusy}
                        onClick={() => void handleResetSample()}
                      >
                        Load 5-Vendor Sample
                      </Button>
                      <Button
                        variant="subtle"
                        leftSection={<IconWand size={15} />}
                        onClick={() => setActiveTab("copilot")}
                      >
                        Edit RFx in Co-pilot
                      </Button>
                    </Group>
                  </Stack>
                </Paper>
              ) : (
                <Stack gap="sm">
                  {/* Filter & Comparison Controls */}
                  <Paper withBorder p="xs" radius="md" bg="var(--bl-surface)">
                    <Group justify="space-between" align="center" wrap="wrap" gap="sm">
                      <Group gap="xs" wrap="wrap">
                        <TextInput
                          size="xs"
                          placeholder="Search line ID, item, or spec..."
                          leftSection={<IconSearch size={14} />}
                          value={search}
                          onChange={(e) => setSearch(e.currentTarget.value)}
                          w={230}
                        />
                        <Select
                          size="xs"
                          w={160}
                          value={categoryFilter}
                          onChange={(val) => setCategoryFilter(val || "all")}
                          data={[
                            { value: "all", label: "All categories" },
                            ...categories.map((c) => ({ value: c, label: c })),
                          ]}
                        />
                        <Select
                          size="xs"
                          w={140}
                          value={minWarranty}
                          onChange={(val) => setMinWarranty(val || "0")}
                          data={[
                            { value: "0", label: "Any warranty" },
                            { value: "3", label: "Min 3-yr warranty" },
                            { value: "5", label: "Min 5-yr warranty" },
                          ]}
                        />
                        <Switch
                          size="xs"
                          label="Like-for-like only"
                          checked={likeForLike}
                          onChange={(e) => setLikeForLike(e.currentTarget.checked)}
                        />
                        <Switch
                          size="xs"
                          label="Needs attention"
                          checked={needsAttentionOnly}
                          onChange={(e) => setNeedsAttentionOnly(e.currentTarget.checked)}
                        />
                      </Group>

                      <Group gap="xs" wrap="wrap">
                        <SegmentedControl
                          size="xs"
                          value={taxMode}
                          onChange={setTaxMode}
                          data={[
                            { label: "Ex-GST", value: "ex_gst" },
                            { label: "Incl-GST", value: "incl_gst" },
                          ]}
                        />
                        <SegmentedControl
                          size="xs"
                          value={rateMode}
                          onChange={setRateMode}
                          data={[
                            { label: "Line Total", value: "line_total" },
                            { label: "Unit Rate", value: "unit_rate" },
                          ]}
                        />
                      </Group>
                    </Group>
                  </Paper>

                  <ComparisonTable
                    rfxLines={filteredLines}
                    vendors={data.vendors}
                    inclGst={taxMode === "incl_gst"}
                    showUnitRate={rateMode === "unit_rate"}
                    likeForLike={likeForLike}
                    selectedCell={selectedCell}
                    onSelectCell={handleSelectCell}
                  />
                </Stack>
              )}
            </Tabs.Panel>

            <Tabs.Panel value="questionnaire">
              <QuestionnairePanel
                questions={data.rfx.mandatory_questionnaire}
                vendors={data.vendors}
              />
            </Tabs.Panel>

            <Tabs.Panel value="analyst">
              <AnalystPanel />
            </Tabs.Panel>

            <Tabs.Panel value="copilot">
              <RfxCopilotPanel currentRfx={data.rfx} onActivateRfx={handleActivateRfx} />
            </Tabs.Panel>
          </Tabs>
          </Stack>
        ) : null}
      </Container>

      {/* Provenance & Inspection Drawer */}
      <ProvenanceDrawer
        opened={Boolean(selectedCell)}
        onClose={() => setSelectedCell(null)}
        vendor={activeSelection.vendor}
        line={activeSelection.line}
        rfxLine={activeSelection.rfxLine}
        fxRates={
          data?.fx_rates ?? {
            INR: 1,
            USD: 84.5,
            EUR: 91.2,
            rate_date: "2026-12-03",
          }
        }
        onConfirmEquivalent={handleConfirmEquivalent}
      />

      {/* Clarifications Aggregator Drawer */}
      {data && (
        <ClarificationsDrawer
          opened={clarificationsOpen}
          onClose={() => setClarificationsOpen(false)}
          vendors={data.vendors}
          rfxLines={data.rfx.lines}
          onInspectLine={handleSelectCell}
        />
      )}

      {/* Upload Vendor Quote Modal */}
      <UploadVendorModal
        opened={uploadOpen}
        suggestedVendorId={`V${(data?.vendors.length ?? 0) + 1}`}
        onClose={() => setUploadOpen(false)}
        onUploaded={handleUploadedVendor}
      />
    </Box>
  );
}
