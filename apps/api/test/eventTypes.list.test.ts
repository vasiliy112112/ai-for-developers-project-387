import { afterEach, describe, expect, it } from "vitest";
import { createStore } from "../src/store.js";
import { expectMatchesContract } from "./support/openapi.js";
import { startServer, type TestServer } from "./support/server.js";

describe("GET /api/event-types", () => {
  let server: TestServer | undefined;

  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it("returns an empty catalog that matches the contract", async () => {
    server = await startServer();

    const response = await fetch(`${server.baseUrl}/api/event-types`);

    expect(response.status).toBe(200);
    expect(await expectMatchesContract(response, "get", "/api/event-types")).toEqual({ items: [] });
  });

  it("returns stored event types that match the contract", async () => {
    const store = createStore();
    store.addEventType({
      id: "intro",
      title: "Знакомство",
      description: "Короткий звонок",
      durationMinutes: 30,
    });
    server = await startServer({ store });

    const response = await fetch(`${server.baseUrl}/api/event-types`);

    expect(await expectMatchesContract(response, "get", "/api/event-types")).toEqual({
      items: [
        { id: "intro", title: "Знакомство", description: "Короткий звонок", durationMinutes: 30 },
      ],
    });
  });

  it("answers unknown API paths with the unified JSON error", async () => {
    server = await startServer();

    const response = await fetch(`${server.baseUrl}/api/unknown`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ code: "NOT_FOUND", message: "Ресурс не найден." });
  });
});
