import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Store } from "../src/store.js";
import { fixedClock, storeWithTypes } from "./support/fixtures.js";
import { postJson } from "./support/http.js";
import { expectMatchesContract } from "./support/openapi.js";
import { startServer, type TestServer } from "./support/server.js";

const PATH = "/api/bookings";
const day = (time: string) => `2026-12-24T${time}:00+03:00`;
const guest = { guestName: "Анна", guestEmail: "anna@example.test" };

describe("POST /api/bookings", () => {
  let server: TestServer;
  let store: Store;
  const book = (eventTypeId: string, time: string, extra: Record<string, unknown> = {}) =>
    postJson(`${server.baseUrl}${PATH}`, { eventTypeId, startAt: day(time), ...guest, ...extra });
  const listItems = async () => {
    const response = await fetch(`${server.baseUrl}${PATH}`);
    return ((await expectMatchesContract(response, "get", PATH)) as { items: object[] }).items;
  };

  beforeEach(async () => {
    store = storeWithTypes();
    server = await startServer({ store, now: fixedClock });
  });

  afterEach(async () => {
    await server.close();
  });

  it("creates a booking (201) with the end computed by the server", async () => {
    const response = await book("long", "10:00", { endAt: day("17:00") });

    expect(response.status).toBe(201);
    expect(await expectMatchesContract(response, "post", PATH)).toEqual({
      id: expect.any(String),
      eventTypeId: "long",
      eventTypeTitle: "Час",
      guestName: "Анна",
      guestEmail: "anna@example.test",
      startAt: day("10:00"),
      endAt: day("11:00"),
    });
  });

  it("accepts the same instant written in UTC", async () => {
    const response = await postJson(`${server.baseUrl}${PATH}`, {
      eventTypeId: "short",
      startAt: "2026-12-24T06:00:00Z",
      ...guest,
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ startAt: day("09:00"), endAt: day("09:30") });
  });

  it("accepts a meeting that ends exactly at 18:00 (17:30 + 30 minutes)", async () => {
    const response = await book("short", "17:30");

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ startAt: day("17:30"), endAt: day("18:00") });
  });

  it("trims the guest name and email before checking length and format", async () => {
    const name = "Я".repeat(120);
    const response = await book("short", "09:00", {
      guestName: `  ${name}  `,
      guestEmail: "  anna@example.test ",
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      guestName: name,
      guestEmail: "anna@example.test",
    });
  });

  describe("conversation topic", () => {
    it("trims the topic and returns it on creation and in the upcoming list", async () => {
      const response = await book("short", "10:00", { topic: "  Обсудить проект  " });

      expect(response.status).toBe(201);
      expect(await expectMatchesContract(response, "post", PATH)).toMatchObject({
        topic: "Обсудить проект",
      });
      expect(await listItems()).toEqual([expect.objectContaining({ topic: "Обсудить проект" })]);
    });

    it("accepts a topic of 120 characters after trimming", async () => {
      const topic = "т".repeat(120);

      const response = await book("short", "10:00", { topic: `  ${topic}  ` });

      expect(response.status).toBe(201);
      expect(await expectMatchesContract(response, "post", PATH)).toMatchObject({ topic });
    });

    it.each([
      ["no topic field", {}],
      ["an empty topic", { topic: "" }],
      ["a blank topic", { topic: "   " }],
      ["a topic of a single next line", { topic: "\u0085" }],
    ])("books with %s and omits the topic from responses", async (_name, extra) => {
      const response = await book("short", "10:00", extra);

      expect(response.status).toBe(201);
      expect(await expectMatchesContract(response, "post", PATH)).not.toHaveProperty("topic");
      const items = await listItems();
      expect(items).toHaveLength(1);
      expect(items[0]).not.toHaveProperty("topic");
    });

    it("rejects a topic longer than 120 characters with 400 naming the field", async () => {
      const response = await book("short", "10:00", { topic: ` ${"т".repeat(121)} ` });

      expect(response.status).toBe(400);
      expect(await expectMatchesContract(response, "post", PATH)).toEqual({
        code: "VALIDATION_ERROR",
        message: "Поле «Тема разговора»: не длиннее 120 символов.",
      });
      expect(await listItems()).toEqual([]);
    });

    const lineBreaks: [string, string][] = [
      ["a line feed", "\n"],
      ["a carriage return", "\r"],
      ["a CRLF pair", "\r\n"],
      ["a vertical tab", "\u000B"],
      ["a form feed", "\u000C"],
      ["a next line", "\u0085"],
      ["a line separator", "\u2028"],
      ["a paragraph separator", "\u2029"],
    ];

    it.each(lineBreaks)(
      "rejects a topic with %s inside with 400 naming the field",
      async (_name, lineBreak) => {
        const response = await book("short", "10:00", { topic: `Обсудить${lineBreak}проект` });

        expect(response.status).toBe(400);
        expect(await expectMatchesContract(response, "post", PATH)).toEqual({
          code: "VALIDATION_ERROR",
          message: "Поле «Тема разговора»: должна быть одной строкой, без переводов строки.",
        });
        expect(await listItems()).toEqual([]);
      },
    );

    it.each(lineBreaks)("trims %s on both sides of the topic", async (_name, lineBreak) => {
      const response = await book("short", "10:00", {
        topic: `${lineBreak}Обсудить проект${lineBreak}`,
      });

      expect(response.status).toBe(201);
      expect(await expectMatchesContract(response, "post", PATH)).toMatchObject({
        topic: "Обсудить проект",
      });
    });

    it("trims line breaks around the topic like spaces", async () => {
      const response = await book("short", "10:00", { topic: "\r\n Обсудить проект \n" });

      expect(response.status).toBe(201);
      expect(await expectMatchesContract(response, "post", PATH)).toMatchObject({
        topic: "Обсудить проект",
      });
    });

    it("trims next lines around the topic like other line breaks", async () => {
      const response = await book("short", "10:00", { topic: "\u0085 Обсудить проект \u0085" });

      expect(response.status).toBe(201);
      expect(await expectMatchesContract(response, "post", PATH)).toMatchObject({
        topic: "Обсудить проект",
      });
    });

    it("rejects a conflicting time with a topic and does not keep the rejected topic", async () => {
      expect((await book("long", "10:00", { topic: "Первая тема" })).status).toBe(201);

      const response = await book("short", "10:30", { topic: "Вторая тема" });

      expect(response.status).toBe(409);
      expect(await expectMatchesContract(response, "post", PATH)).toMatchObject({
        code: "SLOT_CONFLICT",
      });
      expect(await listItems()).toEqual([expect.objectContaining({ topic: "Первая тема" })]);
    });
  });

  describe("conflicts with bookings of any type → 409 SLOT_CONFLICT", () => {
    it.each([
      ["repeated booking of the same slot", ["long", "10:00"], ["long", "10:00"]],
      [
        "partial overlap 60/30: 10:00–11:00 then 10:30–11:00",
        ["long", "10:00"],
        ["short", "10:30"],
      ],
      ["nested at the start: 10:00–11:00 then 10:00–10:30", ["long", "10:00"], ["short", "10:00"]],
      ["reverse order: 10:30–11:00 then 10:00–11:00", ["short", "10:30"], ["long", "10:00"]],
      ["containing: 10:00–10:30 then 09:30–10:30 around it", ["short", "10:00"], ["long", "09:30"]],
      ["overlap at the start: 10:00–11:00 then 09:30–10:30", ["long", "10:00"], ["long", "09:30"]],
    ])("%s", async (_name, first, second) => {
      expect((await book(first[0]!, first[1]!)).status).toBe(201);

      const response = await book(second[0]!, second[1]!, { guestName: "Борис" });

      expect(response.status).toBe(409);
      expect(await expectMatchesContract(response, "post", PATH)).toMatchObject({
        code: "SLOT_CONFLICT",
      });
      expect(store.listBookings()).toHaveLength(1);
    });
  });

  it("allows adjacent meetings on both sides: 09:30–10:00, 10:00–11:00, 11:00–11:30", async () => {
    expect((await book("long", "10:00")).status).toBe(201);
    expect((await book("short", "11:00")).status).toBe(201);
    expect((await book("short", "09:30")).status).toBe(201);
    expect(store.listBookings()).toHaveLength(3);
  });

  it("lets exactly one of many concurrent conflicting requests succeed", async () => {
    // Every pair overlaps (all cover 10:00–10:30), so whatever order the server sees them in,
    // exactly one can win: 10:00–11:00, 10:00–10:30 and 09:30–10:30 of both types.
    const attempts = await Promise.all([
      book("long", "10:00", { guestName: "Гость 1" }),
      book("short", "10:00", { guestName: "Гость 2" }),
      book("long", "09:30", { guestName: "Гость 3" }),
      book("long", "10:00", { guestName: "Гость 4" }),
      book("short", "10:00", { guestName: "Гость 5" }),
      book("long", "09:30", { guestName: "Гость 6" }),
    ]);

    const statuses = attempts.map((response) => response.status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(5);
    expect(store.listBookings()).toHaveLength(1);
  });

  it("lets two concurrent requests for the same slot produce one 201 and one 409", async () => {
    const [a, b] = await Promise.all([book("short", "12:00"), book("long", "12:00")]);

    expect([a.status, b.status].toSorted()).toEqual([201, 409]);
  });

  it.each([
    ["invalid email", { guestEmail: "not-an-email" }, "Email"],
    ["email longer than 254", { guestEmail: `${"a".repeat(250)}@x.ru` }, "Email"],
    ["blank name", { guestName: "   " }, "Имя"],
    ["name longer than 120", { guestName: "a".repeat(121) }, "Имя"],
    ["start without offset", { startAt: "2026-12-24T10:00:00" }, "Начало встречи"],
    ["missing start", { startAt: undefined }, "Начало встречи"],
  ])("rejects %s with 400 VALIDATION_ERROR", async (_name, extra, field) => {
    const response = await book("short", "10:00", extra);

    expect(response.status).toBe(400);
    const error = await expectMatchesContract(response, "post", PATH);
    expect(error).toMatchObject({ code: "VALIDATION_ERROR" });
    expect((error as { message: string }).message).toContain(field);
  });

  it.each([
    ["a start off the grid", "2026-12-24T10:15:00+03:00", "доступным слотом"],
    ["a start before 09:00", "2026-12-24T08:30:00+03:00", "доступным слотом"],
    ["a meeting ending after 18:00", "2026-12-24T17:30:00+03:00", "не позже 18:00"],
    ["today", "2026-12-23T15:00:00+03:00", "Запись возможна только"],
    ["after the window", "2027-01-07T10:00:00+03:00", "Запись возможна только"],
  ])("rejects %s with 400 VALIDATION_ERROR", async (_name, startAt, message) => {
    const response = await book("long", "10:00", { startAt });

    expect(response.status).toBe(400);
    expect(await expectMatchesContract(response, "post", PATH)).toMatchObject({
      code: "VALIDATION_ERROR",
      message: expect.stringContaining(message),
    });
    expect(store.listBookings()).toHaveLength(0);
  });

  it("returns 404 NOT_FOUND for an unknown event type", async () => {
    const response = await book("missing", "10:00");

    expect(response.status).toBe(404);
    expect(await expectMatchesContract(response, "post", PATH)).toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("removes a booked slot from the free slots of every type", async () => {
    await book("long", "10:00");

    const response = await fetch(`${server.baseUrl}/api/event-types/short/slots?date=2026-12-24`);
    const starts = ((await response.json()) as { slots: { startAt: string }[] }).slots.map(
      (slot) => slot.startAt,
    );
    expect(starts).not.toContain(day("10:00"));
    expect(starts).not.toContain(day("10:30"));
    expect(starts).toContain(day("11:00"));
  });
});
