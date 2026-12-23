import { describe, expect, it } from "vitest";
import {
  availableSlots,
  bookingWindow,
  formatInZone,
  gridSlots,
  overlaps,
  startProblem,
} from "../src/domain/schedule.js";

const at = (iso: string) => Date.parse(iso);
const NOW = at("2026-12-23T12:00:00+03:00");
const times = (slots: { start: number }[]) =>
  slots.map((slot) => formatInZone(slot.start).slice(11, 16));

describe("booking window (tomorrow + 13 days, Europe/Moscow)", () => {
  it("starts tomorrow and spans 14 calendar days", () => {
    expect(bookingWindow(NOW)).toEqual({
      timeZone: "Europe/Moscow",
      firstDate: "2026-12-24",
      lastDate: "2027-01-06",
    });
  });

  it("uses the owner's calendar day, not UTC, around midnight", () => {
    // 00:30 in Moscow on Dec 24 is still Dec 23 in UTC.
    expect(bookingWindow(at("2026-12-23T21:30:00Z")).firstDate).toBe("2026-12-25");
    expect(bookingWindow(at("2026-12-23T20:59:00Z")).firstDate).toBe("2026-12-24");
  });
});

describe("grid slots (09:00–18:00, step 30 minutes)", () => {
  it.each([
    [30, 18, "09:00", "17:30"],
    [45, 17, "09:00", "17:00"],
    [60, 17, "09:00", "17:00"],
    [480, 3, "09:00", "10:00"],
  ])("duration %i min gives %i starts from %s to %s", (duration, count, first, last) => {
    const result = times(gridSlots("2026-12-24", duration));
    expect(result).toHaveLength(count);
    expect(result[0]).toBe(first);
    expect(result.at(-1)).toBe(last);
  });

  it("formats instants as RFC 3339 with the Moscow offset", () => {
    expect(formatInZone(gridSlots("2026-12-24", 30)[0]!.start)).toBe("2026-12-24T09:00:00+03:00");
  });
});

describe("overlap of half-open intervals", () => {
  const ten = { start: at("2026-12-24T10:00:00+03:00"), end: at("2026-12-24T11:00:00+03:00") };
  const interval = (from: string, to: string) => ({
    start: at(`2026-12-24T${from}:00+03:00`),
    end: at(`2026-12-24T${to}:00+03:00`),
  });

  it.each([
    ["partial overlap at the end", interval("10:30", "11:00"), true],
    ["partial overlap at the start (reverse order)", interval("09:30", "10:30"), true],
    ["nested", interval("10:15", "10:45"), true],
    ["containing", interval("09:00", "12:00"), true],
    ["identical", interval("10:00", "11:00"), true],
    ["adjacent after", interval("11:00", "11:30"), false],
    ["adjacent before", interval("09:30", "10:00"), false],
  ])("%s → %s", (_name, other, expected) => {
    expect(overlaps(ten, other)).toBe(expected);
    expect(overlaps(other, ten)).toBe(expected);
  });
});

describe("available slots exclude busy time of any type", () => {
  const busy = [{ start: at("2026-12-24T10:00:00+03:00"), end: at("2026-12-24T11:00:00+03:00") }];

  it("removes overlapping 30-minute starts and keeps adjacent ones", () => {
    const result = times(availableSlots("2026-12-24", 30, busy, NOW));
    expect(result).toContain("09:30");
    expect(result).not.toContain("10:00");
    expect(result).not.toContain("10:30");
    expect(result).toContain("11:00");
  });

  it("removes 60-minute starts that would run into the busy interval", () => {
    const result = times(availableSlots("2026-12-24", 60, busy, NOW));
    expect(result).toContain("09:00");
    expect(result).not.toContain("09:30");
    expect(result).not.toContain("10:30");
    expect(result).toContain("11:00");
  });
});

describe("start validation", () => {
  it.each([
    ["first day 09:00", "2026-12-24T09:00:00+03:00", 30],
    ["last day 17:00 for 60 min", "2027-01-06T17:00:00+03:00", 60],
    ["the same instant written in UTC", "2026-12-24T06:00:00Z", 30],
  ])("accepts %s", (_name, iso, duration) => {
    expect(startProblem(at(iso), duration, NOW)).toBeNull();
  });

  it.each([
    ["today", "2026-12-23T15:00:00+03:00", 30, "Запись возможна только"],
    ["the day after the window", "2027-01-07T09:00:00+03:00", 30, "Запись возможна только"],
    ["a start off the grid", "2026-12-24T09:15:00+03:00", 30, "совпадать с доступным слотом"],
    ["a start with seconds", "2026-12-24T09:00:30+03:00", 30, "совпадать с доступным слотом"],
    [
      "a start before working hours",
      "2026-12-24T08:30:00+03:00",
      30,
      "совпадать с доступным слотом",
    ],
    ["a meeting ending after 18:00", "2026-12-24T17:30:00+03:00", 60, "не позже 18:00"],
  ])("rejects %s", (_name, iso, duration, expected) => {
    expect(startProblem(at(iso), duration, NOW)).toContain(expected);
  });
});
