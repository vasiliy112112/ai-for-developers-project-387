import { afterEach, describe, expect, it } from "vitest";
import { expectMatchesContract } from "./support/openapi.js";
import { at, FIRST_DAY, fixedClock, LAST_DAY, storeWithTypes } from "./support/fixtures.js";
import { startServer, type TestServer } from "./support/server.js";

const SLOTS_PATH = "/api/event-types/{id}/slots";
// 21:30 UTC on Dec 23 is 00:30 on Dec 24 in Moscow, so Dec 24 is no longer bookable.
const justAfterMoscowMidnight = () => Date.parse("2026-12-23T21:30:00Z");

describe("GET /api/booking-window", () => {
  let server: TestServer | undefined;
  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it("returns tomorrow + 13 days in Europe/Moscow for the injected clock", async () => {
    server = await startServer({ now: fixedClock });

    const response = await fetch(`${server.baseUrl}/api/booking-window`);

    expect(await expectMatchesContract(response, "get", "/api/booking-window")).toEqual({
      timeZone: "Europe/Moscow",
      firstDate: FIRST_DAY,
      lastDate: LAST_DAY,
    });
  });
});

describe("GET /api/event-types/{id}/slots", () => {
  let server: TestServer | undefined;
  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  async function slots(id: string, date: string, store = storeWithTypes(), now = fixedClock) {
    server ??= await startServer({ store, now });
    return fetch(`${server.baseUrl}/api/event-types/${id}/slots?date=${date}`);
  }

  it("lists 30-minute grid starts on the first day of the window", async () => {
    const body = (await expectMatchesContract(
      await slots("long", FIRST_DAY),
      "get",
      SLOTS_PATH,
    )) as {
      date: string;
      timeZone: string;
      slots: { startAt: string; endAt: string }[];
    };

    expect(body.date).toBe(FIRST_DAY);
    expect(body.timeZone).toBe("Europe/Moscow");
    expect(body.slots[0]).toEqual({
      startAt: "2026-12-24T09:00:00+03:00",
      endAt: "2026-12-24T10:00:00+03:00",
    });
    expect(body.slots.at(-1)).toEqual({
      startAt: "2026-12-24T17:00:00+03:00",
      endAt: "2026-12-24T18:00:00+03:00",
    });
    expect(body.slots).toHaveLength(17);
  });

  it("serves the last day of the window", async () => {
    const response = await slots("short", LAST_DAY);

    expect(response.status).toBe(200);
    const body = (await response.json()) as { slots: unknown[] };
    expect(body.slots).toHaveLength(18);
  });

  it("excludes time booked by another event type and keeps adjacent starts", async () => {
    const store = storeWithTypes();
    store.tryAddBooking({
      eventTypeId: "long",
      guestName: "Гость",
      guestEmail: "guest@example.test",
      start: at("2026-12-24T10:00:00+03:00"),
      end: at("2026-12-24T11:00:00+03:00"),
    });

    const body = (await (await slots("short", FIRST_DAY, store)).json()) as {
      slots: { startAt: string }[];
    };
    const starts = body.slots.map((slot) => slot.startAt.slice(11, 16));

    expect(starts).toContain("09:30");
    expect(starts).not.toContain("10:00");
    expect(starts).not.toContain("10:30");
    expect(starts).toContain("11:00");
  });

  it("returns 200 with an empty list for a valid day without free time", async () => {
    const store = storeWithTypes();
    store.tryAddBooking({
      eventTypeId: "long",
      guestName: "Гость",
      guestEmail: "guest@example.test",
      start: at("2026-12-24T09:00:00+03:00"),
      end: at("2026-12-24T18:00:00+03:00"),
    });

    const response = await slots("short", FIRST_DAY, store);

    expect(await expectMatchesContract(response, "get", SLOTS_PATH)).toMatchObject({ slots: [] });
  });

  it.each([
    ["today (before the window)", "2026-12-23"],
    ["the day after the window", "2027-01-07"],
    ["an impossible date", "2026-02-30"],
    ["a malformed date", "24.12.2026"],
  ])("rejects %s with 400 VALIDATION_ERROR", async (_name, date) => {
    const response = await slots("short", date);

    expect(response.status).toBe(400);
    expect(await expectMatchesContract(response, "get", SLOTS_PATH)).toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("rejects a missing date with 400", async () => {
    server = await startServer({ store: storeWithTypes(), now: fixedClock });
    const response = await fetch(`${server.baseUrl}/api/event-types/short/slots`);

    expect(response.status).toBe(400);
  });

  it("returns 404 NOT_FOUND for an unknown event type", async () => {
    const response = await slots("missing", FIRST_DAY);

    expect(response.status).toBe(404);
    expect(await expectMatchesContract(response, "get", SLOTS_PATH)).toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("follows the injected clock in Moscow time: after Moscow midnight Dec 24 is today", async () => {
    const response = await slots("short", FIRST_DAY, storeWithTypes(), justAfterMoscowMidnight);

    expect(response.status).toBe(400);
  });
});
