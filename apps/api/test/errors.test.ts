import { afterEach, describe, expect, it } from "vitest";
import { createStore } from "../src/store.js";
import { expectMatchesContract } from "./support/openapi.js";
import { startServer, type TestServer } from "./support/server.js";

describe("unexpected server errors", () => {
  let server: TestServer | undefined;

  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it("answers 500 INTERNAL_ERROR per the contract without leaking details", async () => {
    const store = {
      ...createStore(),
      listEventTypes: () => {
        throw new Error("secret internal detail");
      },
    };
    server = await startServer({ store });

    const response = await fetch(`${server.baseUrl}/api/event-types`);

    expect(response.status).toBe(500);
    const body = await expectMatchesContract(response, "get", "/api/event-types");
    expect(body).toEqual({ code: "INTERNAL_ERROR", message: expect.any(String) });
    expect(JSON.stringify(body)).not.toContain("secret internal detail");
  });
});
