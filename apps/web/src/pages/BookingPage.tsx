import {
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Card,
  Chip,
  Group,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import {
  createBooking,
  getBookingWindow,
  listEventTypes,
  listSlots,
  type Booking,
  type BookingWindow,
  type EventType,
  type Slot,
} from "../api/generated";
import { ApiRequestError, unwrap } from "../api/request";
import { useApiQuery } from "../api/useApiQuery";
import { QueryStatus } from "../components/QueryStatus";
import {
  datesBetween,
  describeTimeZone,
  formatDate,
  formatDayLong,
  formatDayShort,
  formatDuration,
  formatMeeting,
  formatTime,
} from "../format";

interface PageData {
  eventType: EventType | undefined;
  window: BookingWindow;
}

export function BookingPage() {
  const { eventTypeId = "" } = useParams();
  const load = useCallback(
    () =>
      Promise.all([unwrap(listEventTypes()), unwrap(getBookingWindow())]).then(
        ([list, window]): PageData => ({
          eventType: list.items.find((item) => item.id === eventTypeId),
          window,
        }),
      ),
    [eventTypeId],
  );
  const query = useApiQuery(load);

  return (
    <QueryStatus query={query} loadingLabel="Загружаем календарь…">
      {({ eventType, window }) =>
        eventType === undefined ? (
          <Stack gap="md">
            <Title order={1}>Тип встречи не найден</Title>
            <Text>Возможно, ссылка устарела.</Text>
            <Anchor component={Link} to="/book">
              Вернуться к выбору типа встречи
            </Anchor>
          </Stack>
        ) : (
          <BookingCalendar eventType={eventType} window={window} />
        )
      }
    </QueryStatus>
  );
}

function BookingCalendar({ eventType, window }: { eventType: EventType; window: BookingWindow }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const dates = useMemo(() => datesBetween(window.firstDate, window.lastDate), [window]);
  const requested = searchParams.get("date");
  const date = requested !== null && dates.includes(requested) ? requested : null;

  const [confirmed, setConfirmed] = useState<Booking | null>(null);

  const selectDate = (value: string) => setSearchParams({ date: value }, { replace: true });

  if (confirmed !== null) {
    return <Confirmation booking={confirmed} timeZone={window.timeZone} />;
  }

  return (
    <Stack gap="xl">
      <Stack gap="xs">
        <Anchor component={Link} to="/book" size="sm">
          ← Все типы встреч
        </Anchor>
        <Group gap="sm" align="center">
          <Title order={1}>{eventType.title}</Title>
          <Badge variant="light" size="lg">
            {formatDuration(eventType.durationMinutes)}
          </Badge>
        </Group>
        {eventType.description !== "" && <Text c="gray.7">{eventType.description}</Text>}
      </Stack>

      <Stack gap="sm" component="section" aria-labelledby="day-title">
        <Title order={2} size="h3" id="day-title">
          Выберите день
        </Title>
        <Text c="gray.7" size="sm">
          Запись открыта с {formatDate(window.firstDate)} по {formatDate(window.lastDate)}
        </Text>
        <Chip.Group multiple={false} value={date} onChange={selectDate}>
          <Group gap="xs" role="radiogroup" aria-labelledby="day-title">
            {dates.map((value) => (
              <Chip key={value} value={value} aria-label={formatDayLong(value)}>
                {formatDayShort(value)}
              </Chip>
            ))}
          </Group>
        </Chip.Group>
      </Stack>

      {date !== null && (
        <DaySlots
          key={date}
          eventTypeId={eventType.id}
          date={date}
          timeZone={window.timeZone}
          onBooked={setConfirmed}
        />
      )}
    </Stack>
  );
}

interface GuestForm {
  guestName: string;
  guestEmail: string;
  topic: string;
}

type GuestErrors = Partial<Record<keyof GuestForm, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Like the server: NEL (U+0085) is a line break, so it is trimmed around the topic. */
const trimTopic = (topic: string) => topic.replaceAll("\u0085", "\n").trim();

function validateGuest(form: GuestForm): GuestErrors {
  const errors: GuestErrors = {};
  const name = form.guestName.trim();
  if (name === "") errors.guestName = "Укажите имя.";
  else if (name.length > 120) errors.guestName = "Не длиннее 120 символов.";
  const email = form.guestEmail.trim();
  if (email === "") errors.guestEmail = "Укажите email.";
  else if (email.length > 254 || !EMAIL_PATTERN.test(email))
    errors.guestEmail = "Укажите email в формате name@example.com.";
  // Code points, not UTF-16 units: the server schema counts the topic this way.
  if ([...trimTopic(form.topic)].length > 120) errors.topic = "Не длиннее 120 символов.";
  return errors;
}

function DaySlots({
  eventTypeId,
  date,
  timeZone,
  onBooked,
}: {
  eventTypeId: string;
  date: string;
  timeZone: string;
  onBooked: (booking: Booking) => void;
}) {
  const load = useCallback(
    () => unwrap(listSlots({ path: { id: eventTypeId }, query: { date } })),
    [eventTypeId, date],
  );
  const query = useApiQuery(load);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [form, setForm] = useState<GuestForm>({ guestName: "", guestEmail: "", topic: "" });
  const [errors, setErrors] = useState<GuestErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (key: keyof GuestForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selected === null) return;
    setSubmitError(null);
    const fieldErrors = validateGuest(form);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setSubmitting(true);
    const topic = trimTopic(form.topic);
    try {
      const booking = await unwrap(
        createBooking({
          body: {
            eventTypeId,
            startAt: selected.startAt,
            guestName: form.guestName.trim(),
            guestEmail: form.guestEmail.trim(),
            ...(topic === "" ? {} : { topic }),
          },
        }),
      );
      onBooked(booking);
    } catch (error) {
      const message =
        error instanceof ApiRequestError ? error.message : "Не удалось записаться. Повторите.";
      if (error instanceof ApiRequestError && error.code === "SLOT_CONFLICT") {
        setSubmitError(`${message} Список свободного времени обновлён.`);
        setSelected(null);
        query.retry();
      } else {
        setSubmitError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Stack gap="sm" component="section" aria-labelledby="slot-title">
      <Title order={2} size="h3" id="slot-title">
        Свободное время, {formatDayLong(date)}
      </Title>
      <Text size="sm" c="gray.7">
        Время указано {describeTimeZone(timeZone)}.
      </Text>
      {submitError !== null && (
        <Alert color="red" title="Не получилось записаться" role="alert">
          {submitError}
        </Alert>
      )}
      <QueryStatus query={query} loadingLabel="Загружаем свободное время…">
        {(day) =>
          day.slots.length === 0 ? (
            <Text>В этот день свободного времени нет. Выберите другой день.</Text>
          ) : (
            <Stack gap="md">
              <Chip.Group
                multiple={false}
                value={selected?.startAt ?? null}
                onChange={(value) =>
                  setSelected(day.slots.find((slot) => slot.startAt === value) ?? null)
                }
              >
                <Group gap="xs" role="radiogroup" aria-labelledby="slot-title">
                  {day.slots.map((slot) => (
                    <Chip key={slot.startAt} value={slot.startAt}>
                      {formatTime(slot.startAt, day.timeZone)}
                    </Chip>
                  ))}
                </Group>
              </Chip.Group>
              <Text component="output" fw={500}>
                {selected === null
                  ? "Время не выбрано."
                  : `Выбрано: ${formatMeeting(selected.startAt, selected.endAt, day.timeZone)}.`}
              </Text>
              {selected !== null && (
                <Card withBorder padding="lg" component="section" aria-labelledby="guest-title">
                  <Title order={3} size="h4" id="guest-title" mb="sm">
                    Ваши данные
                  </Title>
                  <form onSubmit={submit} noValidate>
                    <Stack gap="md">
                      <TextInput
                        label="Имя"
                        required
                        autoComplete="name"
                        value={form.guestName}
                        onChange={(event) => update("guestName", event.currentTarget.value)}
                        error={errors.guestName}
                      />
                      <TextInput
                        label="Email"
                        type="email"
                        required
                        autoComplete="email"
                        value={form.guestEmail}
                        onChange={(event) => update("guestEmail", event.currentTarget.value)}
                        error={errors.guestEmail}
                      />
                      <TextInput
                        label="Тема разговора"
                        description="Необязательно, до 120 символов"
                        value={form.topic}
                        onChange={(event) => update("topic", event.currentTarget.value)}
                        error={errors.topic}
                      />
                      <Group>
                        <Button type="submit" loading={submitting}>
                          Записаться
                        </Button>
                      </Group>
                    </Stack>
                  </form>
                </Card>
              )}
            </Stack>
          )
        }
      </QueryStatus>
    </Stack>
  );
}

function Confirmation({ booking, timeZone }: { booking: Booking; timeZone: string }) {
  return (
    <Stack gap="lg">
      <Box component="output" display="block">
        <Alert color="green" title="Запись подтверждена" variant="light">
          Ждём вас на звонке.
        </Alert>
      </Box>
      <Title order={1}>{booking.eventTypeTitle}</Title>
      <Stack gap={4} component="dl" m={0}>
        <Text component="dt" fw={600}>
          Когда
        </Text>
        <Text component="dd" m={0}>
          {formatMeeting(booking.startAt, booking.endAt, timeZone)} {describeTimeZone(timeZone)}
        </Text>
        <Text component="dt" fw={600} mt="xs">
          Гость
        </Text>
        <Text component="dd" m={0}>
          {booking.guestName}, {booking.guestEmail}
        </Text>
        {booking.topic !== undefined && (
          <>
            <Text component="dt" fw={600} mt="xs">
              Тема разговора
            </Text>
            <Text component="dd" m={0}>
              {booking.topic}
            </Text>
          </>
        )}
      </Stack>
      <Group>
        <Anchor component={Link} to="/book">
          Записаться ещё
        </Anchor>
        <Anchor component={Link} to="/">
          На главную
        </Anchor>
      </Group>
    </Stack>
  );
}
