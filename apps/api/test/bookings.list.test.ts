import { afterEach, describe, expect, it } from "vitest";
import { at, storeWithTypes } from "./support/fixtures.js";
import { postJson } from "./support/http.js";
import { expectMatchesContract } from "./support/openapi.js";
import { startServer, type TestServer } from "./support/server.js";

const PATH = "/api/bookings";

describe("GET /api/bookings (owner's upcoming meetings)", () => {
  let server: TestServer | undefined;
  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it("returns an empty list that matches the contract", async () => {
    server = await startServer({ now: () => at("2026-12-23T12:00:00+03:00") });

    const response = await fetch(`${server.baseUrl}${PATH}`);

    expect(await expectMatchesContract(response, "get", PATH)).toEqual({ items: [] });
  });

  it("joins every type, sorts by start and hides meetings that have started", async () => {
    let current = at("2026-12-23T12:00:00+03:00");
    server = await startServer({ store: storeWithTypes(), now: () => current });
    const book = (eventTypeId: string, startAt: string, guestName: string) =>
      postJson(`${server!.baseUrl}${PATH}`, {
        eventTypeId,
        startAt,
        guestName,
        guestEmail: `${guestName.toLowerCase()}@example.test`,
      });
    const created = await Promise.all(
      (
        [
          ["short", "2026-12-25T09:00:00+03:00", "Carol"],
          ["long", "2026-12-24T10:00:00+03:00", "Alice"],
          ["short", "2026-12-24T11:00:00+03:00", "Bob"],
        ] as const
      ).map(([type, start, name]) => book(type, start, name)),
    );
    expect(created.map((response) => response.status)).toEqual([201, 201, 201]);

    const all = await expectMatchesContract(await fetch(`${server.baseUrl}${PATH}`), "get", PATH);
    expect(all).toEqual({
      items: [
        expect.objectContaining({
          eventTypeTitle: "Час",
          guestName: "Alice",
          guestEmail: "alice@example.test",
          startAt: "2026-12-24T10:00:00+03:00",
          endAt: "2026-12-24T11:00:00+03:00",
        }),
        expect.objectContaining({ eventTypeTitle: "Полчаса", guestName: "Bob" }),
        expect.objectContaining({ eventTypeTitle: "Полчаса", guestName: "Carol" }),
      ],
    });

    // Alice's meeting is in progress and Bob's starts exactly now: both are no longer upcoming.
    current = at("2026-12-24T11:00:00+03:00");
    const later = (await (await fetch(`${server.baseUrl}${PATH}`)).json()) as {
      items: { guestName: string }[];
    };
    expect(later.items.map((item) => item.guestName)).toEqual(["Carol"]);
  });
});
