import { Anchor, Badge, Card, Group, Stack, Text, Title } from "@mantine/core";
import { getBookingWindow, listBookings } from "../api/generated";
import { unwrap } from "../api/request";
import { useApiQuery } from "../api/useApiQuery";
import { QueryStatus } from "../components/QueryStatus";
import { describeTimeZone, formatMeeting } from "../format";

const loadBookings = () =>
  Promise.all([unwrap(listBookings()), unwrap(getBookingWindow())]).then(([list, window]) => ({
    items: list.items,
    timeZone: window.timeZone,
  }));

export function OwnerBookingsPage() {
  const query = useApiQuery(loadBookings);

  return (
    <Stack gap="lg">
      <Title order={1}>Предстоящие встречи</Title>
      <QueryStatus query={query} loadingLabel="Загружаем встречи…">
        {({ items, timeZone }) =>
          items.length === 0 ? (
            <Text c="gray.7">Предстоящих встреч пока нет.</Text>
          ) : (
            <Stack gap="md">
              <Text size="sm" c="gray.7">
                Все типы встреч по времени начала. Время указано {describeTimeZone(timeZone)}.
              </Text>
              <Stack
                component="ul"
                aria-label="Предстоящие встречи"
                gap="sm"
                style={{ listStyle: "none", padding: 0, margin: 0 }}
              >
                {items.map((booking) => (
                  <Card component="li" key={booking.id} withBorder padding="md">
                    <Group justify="space-between" align="flex-start" gap="sm">
                      <Stack gap={2}>
                        <Text fw={600}>
                          {formatMeeting(booking.startAt, booking.endAt, timeZone)}
                        </Text>
                        <Text>
                          {booking.guestName} ·{" "}
                          <Anchor href={`mailto:${booking.guestEmail}`}>
                            {booking.guestEmail}
                          </Anchor>
                        </Text>
                        {booking.topic !== undefined && (
                          <Text style={{ overflowWrap: "anywhere" }}>
                            Тема разговора: {booking.topic}
                          </Text>
                        )}
                      </Stack>
                      <Badge variant="light">{booking.eventTypeTitle}</Badge>
                    </Group>
                  </Card>
                ))}
              </Stack>
            </Stack>
          )
        }
      </QueryStatus>
    </Stack>
  );
}
