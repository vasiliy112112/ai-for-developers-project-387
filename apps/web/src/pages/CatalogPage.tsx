import { Badge, Button, Card, Group, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { Link } from "react-router";
import { listEventTypes } from "../api/generated";
import { unwrap } from "../api/request";
import { useApiQuery } from "../api/useApiQuery";
import { QueryStatus } from "../components/QueryStatus";
import { formatDuration } from "../format";

const loadEventTypes = () => unwrap(listEventTypes()).then((list) => list.items);

export function CatalogPage() {
  const query = useApiQuery(loadEventTypes);

  return (
    <Stack gap="lg">
      <Title order={1}>Выберите тип встречи</Title>
      <QueryStatus query={query} loadingLabel="Загружаем типы встреч…">
        {(eventTypes) =>
          eventTypes.length === 0 ? (
            <Text c="gray.7">Владелец ещё не создал ни одного типа встречи. Загляните позже.</Text>
          ) : (
            <SimpleGrid
              component="ul"
              aria-label="Типы встреч"
              cols={{ base: 1, sm: 2 }}
              spacing="lg"
              style={{ listStyle: "none", padding: 0, margin: 0 }}
            >
              {eventTypes.map((eventType) => (
                <Card component="li" key={eventType.id} withBorder padding="lg">
                  <Stack gap="xs">
                    <Group justify="space-between" align="flex-start" wrap="nowrap">
                      <Title order={2} size="h3">
                        {eventType.title}
                      </Title>
                      <Badge variant="light" style={{ flexShrink: 0 }}>
                        {formatDuration(eventType.durationMinutes)}
                      </Badge>
                    </Group>
                    {eventType.description !== "" && (
                      <Text c="gray.7">{eventType.description}</Text>
                    )}
                    <Group>
                      <Button
                        component={Link}
                        to={`/book/${eventType.id}`}
                        variant="light"
                        aria-label={`Выбрать время: ${eventType.title}`}
                      >
                        Выбрать время
                      </Button>
                    </Group>
                  </Stack>
                </Card>
              ))}
            </SimpleGrid>
          )
        }
      </QueryStatus>
    </Stack>
  );
}
