/**
 * Booking time rules (decisions 01–03). Pure functions: the current instant is passed in.
 * Instants are epoch milliseconds; calendar dates are "YYYY-MM-DD" in the owner's time zone.
 */

export const OWNER_TIME_ZONE = "Europe/Moscow";
const WORKDAY_START_MINUTES = 9 * 60;
const WORKDAY_END_MINUTES = 18 * 60;
const SLOT_STEP_MINUTES = 30;
const WINDOW_DAYS = 14;

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Half-open interval [start, end) in epoch milliseconds. */
export interface Interval {
  start: number;
  end: number;
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function zonedParts(instant: number, timeZone: string): ZonedParts {
  let formatter = formatters.get(timeZone);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(new Date(instant));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** Offset of the zone from UTC at the instant, in minutes (e.g. +180 for Moscow). */
function offsetMinutes(instant: number, timeZone: string): number {
  const p = zonedParts(instant, timeZone);
  const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const wholeSeconds = instant - (((instant % 1000) + 1000) % 1000);
  return Math.round((wallAsUtc - wholeSeconds) / MINUTE_MS);
}

const pad = (value: number, length = 2) => String(Math.abs(value)).padStart(length, "0");

/** Calendar date of the instant in the zone. */
function calendarDate(instant: number, timeZone = OWNER_TIME_ZONE): string {
  const p = zonedParts(instant, timeZone);
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`;
}

/** Minutes since local midnight of the instant in the zone. */
function minutesOfDay(instant: number, timeZone = OWNER_TIME_ZONE): number {
  const p = zonedParts(instant, timeZone);
  return p.hour * 60 + p.minute;
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Instant of a wall-clock time (minutes since midnight) on a date in the zone. */
function zonedInstant(date: string, minutes: number, timeZone = OWNER_TIME_ZONE): number {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const wallAsUtc = Date.UTC(year, month - 1, day) + minutes * MINUTE_MS;
  const firstGuess = wallAsUtc - offsetMinutes(wallAsUtc, timeZone) * MINUTE_MS;
  return wallAsUtc - offsetMinutes(firstGuess, timeZone) * MINUTE_MS;
}

/** RFC 3339 with the zone's offset, e.g. 2026-12-24T09:00:00+03:00. */
export function formatInZone(instant: number, timeZone = OWNER_TIME_ZONE): string {
  const offset = offsetMinutes(instant, timeZone);
  const wall = new Date(instant + offset * MINUTE_MS).toISOString().slice(0, 19);
  const sign = offset >= 0 ? "+" : "-";
  return `${wall}${sign}${pad(Math.trunc(offset / 60))}:${pad(offset % 60)}`;
}

export interface BookingWindow {
  timeZone: string;
  firstDate: string;
  lastDate: string;
}

/** Tomorrow and the following 13 days in the owner's zone (decision 02). */
export function bookingWindow(now: number): BookingWindow {
  const today = calendarDate(now);
  return {
    timeZone: OWNER_TIME_ZONE,
    firstDate: addDays(today, 1),
    lastDate: addDays(today, WINDOW_DAYS),
  };
}

export function isInWindow(date: string, now: number): boolean {
  const { firstDate, lastDate } = bookingWindow(now);
  return date >= firstDate && date <= lastDate;
}

/** a.start < b.end && b.start < a.end — touching intervals do not overlap. */
export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Grid starts every 30 minutes from 09:00 whose meeting ends by 18:00 (decision 03). */
export function gridSlots(date: string, durationMinutes: number): Interval[] {
  const slots: Interval[] = [];
  for (
    let minutes = WORKDAY_START_MINUTES;
    minutes + durationMinutes <= WORKDAY_END_MINUTES;
    minutes += SLOT_STEP_MINUTES
  ) {
    const start = zonedInstant(date, minutes);
    slots.push({ start, end: start + durationMinutes * MINUTE_MS });
  }
  return slots;
}

/** Free future grid slots of the given duration on a date, excluding every busy interval. */
export function availableSlots(
  date: string,
  durationMinutes: number,
  busy: readonly Interval[],
  now: number,
): Interval[] {
  return gridSlots(date, durationMinutes).filter(
    (slot) => slot.start > now && !busy.some((interval) => overlaps(slot, interval)),
  );
}

/**
 * Why a requested start cannot be booked, or null if it is a valid grid start
 * inside the window and working hours. Busy intervals are checked separately.
 */
export function startProblem(start: number, durationMinutes: number, now: number): string | null {
  const window = bookingWindow(now);
  const date = calendarDate(start);
  if (date < window.firstDate || date > window.lastDate) {
    return `Запись возможна только с ${window.firstDate} по ${window.lastDate}.`;
  }
  if (start <= now) {
    return "Это время уже прошло.";
  }
  const minutes = minutesOfDay(start);
  const onGrid =
    start % MINUTE_MS === 0 &&
    minutes >= WORKDAY_START_MINUTES &&
    (minutes - WORKDAY_START_MINUTES) % SLOT_STEP_MINUTES === 0;
  if (!onGrid) {
    return "Начало встречи должно совпадать с доступным слотом (каждые 30 минут с 09:00).";
  }
  if (minutes + durationMinutes > WORKDAY_END_MINUTES) {
    return "Встреча должна закончиться не позже 18:00.";
  }
  return null;
}

export const minutesToMs = (minutes: number): number => minutes * MINUTE_MS;
