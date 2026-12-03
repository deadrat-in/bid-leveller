import { useState } from "react";
import {
  Alert,
  Badge,
  Box,
  Button,
  Group,
  Modal,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconArrowRight,
  IconFileText,
  IconFolder,
  IconFolderPlus,
  IconPlus,
  IconWand,
} from "@tabler/icons-react";
import type { ProjectSummary } from "../types/bid";

interface ProjectsHubProps {
  buyerName: string;
  projects: ProjectSummary[];
  loading: boolean;
  error: string | null;
  busy: boolean;
  onOpenRfx: (projectId: string, rfxId: string) => void;
  onCreateProject: (name: string, description: string) => Promise<void>;
  onNewRfxInProject: (projectId: string) => void;
}

export function ProjectsHub({
  buyerName,
  projects,
  loading,
  error,
  busy,
  onOpenRfx,
  onCreateProject,
  onNewRfxInProject,
}: ProjectsHubProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setFormError("Please enter a project name.");
      return;
    }
    setCreating(true);
    setFormError(null);
    try {
      await onCreateProject(name.trim(), description.trim());
      setName("");
      setDescription("");
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to create project");
    } finally {
      setCreating(false);
    }
  }

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="sm">
        <Box>
          <Text size="xs" c="dimmed">
            Signed in as {buyerName}
          </Text>
          <Title order={3} fw={700}>
            Procurement Projects
          </Title>
          <Text size="sm" c="dimmed">
            Select an RFx inside a project to inspect or upload vendor bids, or start a new project.
          </Text>
        </Box>
        <Button leftSection={<IconFolderPlus size={15} />} onClick={() => setModalOpen(true)}>
          New Project
        </Button>
      </Group>

      {error && (
        <Alert color="red" icon={<IconAlertCircle size={16} />}>
          <Text size="xs">{error}</Text>
        </Alert>
      )}

      {loading ? (
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
          <Skeleton height={210} radius="md" />
          <Skeleton height={210} radius="md" />
        </SimpleGrid>
      ) : (
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
          {projects.map((project) => (
            <Paper
              key={project.project_id}
              withBorder
              p="md"
              radius="md"
              bg="var(--bl-surface)"
              style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}
            >
              <Stack gap="sm">
                <Group justify="space-between" align="flex-start" wrap="nowrap">
                  <Group gap="xs" align="center">
                    <IconFolder size={18} color="var(--mantine-color-indigo-6)" />
                    <Box>
                      <Group gap="xs">
                        <Title order={5}>{project.name}</Title>
                        <Badge variant="outline" color="gray" size="xs" className="mono-ref">
                          {project.project_id}
                        </Badge>
                      </Group>
                    </Box>
                  </Group>
                  {project.is_sample && (
                    <Badge variant="light" color="gray" size="xs">
                      Sample Project
                    </Badge>
                  )}
                </Group>

                {project.description && (
                  <Text size="xs" c="dimmed">
                    {project.description}
                  </Text>
                )}

                <Stack gap="xs" mt="xs">
                  {project.rfxs.length === 0 ? (
                    <Paper withBorder p="sm" radius="sm" bg="var(--bl-bg)">
                      <Group justify="space-between" align="center">
                        <Text size="xs" c="dimmed">
                          No RFx events in this project yet.
                        </Text>
                        <Button
                          size="xs"
                          variant="light"
                          leftSection={<IconWand size={13} />}
                          onClick={() => onNewRfxInProject(project.project_id)}
                        >
                          Draft First RFx
                        </Button>
                      </Group>
                    </Paper>
                  ) : (
                    project.rfxs.map((rfx) => (
                      <Paper key={rfx.rfx_id} withBorder p="sm" radius="sm" bg="var(--bl-bg)">
                        <Group justify="space-between" align="center" wrap="wrap" gap="xs">
                          <Box style={{ flex: 1, minWidth: 200 }}>
                            <Group gap="xs" mb={2}>
                              <IconFileText size={14} />
                              <Text size="xs" fw={600} className="mono-ref">
                                {rfx.rfx_id}
                              </Text>
                              <Badge size="xs" variant="light" color="indigo">
                                {rfx.line_count} lines
                              </Badge>
                              <Badge
                                size="xs"
                                variant="light"
                                color={rfx.vendor_count > 0 ? "teal" : "gray"}
                              >
                                {rfx.vendor_count} {rfx.vendor_count === 1 ? "vendor" : "vendors"}
                              </Badge>
                            </Group>
                            <Text size="sm" fw={500} lineClamp={1}>
                              {rfx.title}
                            </Text>
                            {rfx.delivery_location && (
                              <Text size="xs" c="dimmed" lineClamp={1}>
                                Delivery: {rfx.delivery_location}
                              </Text>
                            )}
                          </Box>

                          <Button
                            size="xs"
                            rightSection={<IconArrowRight size={13} />}
                            loading={busy}
                            onClick={() => onOpenRfx(project.project_id, rfx.rfx_id)}
                          >
                            Open RFx
                          </Button>
                        </Group>
                      </Paper>
                    ))
                  )}
                </Stack>
              </Stack>

              <Group justify="flex-end" mt="md">
                <Button
                  size="xs"
                  variant="subtle"
                  leftSection={<IconPlus size={13} />}
                  onClick={() => onNewRfxInProject(project.project_id)}
                >
                  New RFx in Project
                </Button>
              </Group>
            </Paper>
          ))}
        </SimpleGrid>
      )}

      <Modal
        opened={modalOpen}
        onClose={() => !creating && setModalOpen(false)}
        title="Create Procurement Project"
        size="md"
      >
        <form onSubmit={handleCreate}>
          <Stack gap="sm">
            {formError && (
              <Alert color="red" icon={<IconAlertCircle size={16} />}>
                <Text size="xs">{formError}</Text>
              </Alert>
            )}
            <TextInput
              label="Project Name"
              placeholder="e.g. 2026 Hyderabad Office Fit-Out"
              required
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
            />
            <Textarea
              label="Description (optional)"
              placeholder="Scope, campuses, or budget context"
              minRows={2}
              value={description}
              onChange={(e) => setDescription(e.currentTarget.value)}
            />
            <Group justify="flex-end" mt="xs">
              <Button variant="default" onClick={() => setModalOpen(false)} disabled={creating}>
                Cancel
              </Button>
              <Button type="submit" loading={creating} leftSection={<IconFolderPlus size={14} />}>
                Create Project
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
