/** "30 мин", "1 ч", "1 ч 30 мин". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} мин`;
  if (rest === 0) return `${hours} ч`;
  return `${hours} ч ${rest} мин`;
}

/** "чт, 24 дек." for a calendar date "YYYY-MM-DD" (no time zone shift). */
export function formatDayShort(date: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${date}T12:00:00Z`));
}

/** "четверг, 24 декабря 2026 г." */
export function formatDayLong(date: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00Z`));
}

/** "24 декабря 2026 г." — without the weekday, for phrases like "с … по …". */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00Z`));
}

/** "09:00" of an RFC 3339 instant in the given time zone. */
export function formatTime(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(instant));
}

/**
 * "пятница, 25 декабря 2026 г., 10:00–11:00": the date and times of an interval in the
 * given time zone, whatever offset the instants are written with.
 */
export function formatMeeting(startAt: string, endAt: string, timeZone: string): string {
  const day = new Intl.DateTimeFormat("ru-RU", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(startAt));
  return `${day}, ${formatTime(startAt, timeZone)}–${formatTime(endAt, timeZone)}`;
}

/** All calendar dates from first to last inclusive. */
export function datesBetween(first: string, last: string): string[] {
  const dates: string[] = [];
  for (
    let time = Date.parse(`${first}T00:00:00Z`);
    time <= Date.parse(`${last}T00:00:00Z`);
    time += 24 * 60 * 60 * 1000
  ) {
    dates.push(new Date(time).toISOString().slice(0, 10));
  }
  return dates;
}

const TIME_ZONE_NAMES: Record<string, string> = { "Europe/Moscow": "московскому времени" };

/** "по московскому времени (Europe/Moscow)". */
export function describeTimeZone(timeZone: string): string {
  const name = TIME_ZONE_NAMES[timeZone];
  return name === undefined ? `в часовом поясе ${timeZone}` : `по ${name} (${timeZone})`;
}
