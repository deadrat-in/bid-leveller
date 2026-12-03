import { useState } from "react";
import {
  Badge,
  Box,
  Button,
  Center,
  Group,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { IconArrowRight, IconShieldCheck } from "@tabler/icons-react";

interface WelcomeScreenProps {
  defaultName?: string;
  onEnter: (buyerName: string) => void;
}

export function WelcomeScreen({ defaultName = "Procurement Lead", onEnter }: WelcomeScreenProps) {
  const [name, setName] = useState(defaultName);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onEnter(name.trim() || "Procurement Lead");
  }

  return (
    <Center mih="calc(100vh - 80px)" px="md">
      <Paper withBorder radius="lg" p="xl" maw={480} w="100%" bg="var(--bl-surface)" shadow="sm">
        <form onSubmit={handleSubmit}>
          <Stack gap="md">
            <Group gap="xs">
              <Badge variant="light" color="indigo" leftSection={<IconShieldCheck size={13} />}>
                Bid Leveller · AI Procurement Workspace
              </Badge>
            </Group>

            <Box>
              <Title order={2} fw={700} style={{ letterSpacing: "-0.02em" }}>
                Welcome to Bid Leveller
              </Title>
              <Text size="sm" c="dimmed" mt={6}>
                Turn messy vendor quotes across PDF, Word, Excel, email, and photos into one
                trustworthy, like-for-like comparison with source provenance on every value.
              </Text>
            </Box>

            <TextInput
              label="Workspace Profile"
              placeholder="e.g. Procurement Lead"
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
            />

            <Button
              type="submit"
              size="md"
              rightSection={<IconArrowRight size={16} />}
              fullWidth
            >
              Enter Workspace
            </Button>

            <Text size="xs" c="dimmed" ta="center">
              Synthetic sample data included · Upload unseen vendor files anytime
            </Text>
          </Stack>
        </form>
      </Paper>
    </Center>
  );
}
