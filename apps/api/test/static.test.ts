import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startServer, type TestServer } from "./support/server.js";

describe("serving the built UI from the API process", () => {
  let webDist: string;
  let server: TestServer;

  beforeAll(async () => {
    webDist = mkdtempSync(join(tmpdir(), "web-dist-"));
    mkdirSync(join(webDist, "assets"));
    writeFileSync(join(webDist, "index.html"), "<!doctype html><title>SPA</title>");
    writeFileSync(join(webDist, "assets", "app.js"), "console.log('app');");
    server = await startServer({ webDist });
  });

  afterAll(async () => {
    await server.close();
    rmSync(webDist, { recursive: true, force: true });
  });

  it.each(["/", "/book", "/book/intro?date=2026-12-24", "/owner/bookings"])(
    "answers %s with the SPA index",
    async (path) => {
      const response = await fetch(`${server.baseUrl}${path}`);

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toMatch(/text\/html/);
      expect(await response.text()).toContain("<title>SPA</title>");
    },
  );

  it("serves static assets", async () => {
    const response = await fetch(`${server.baseUrl}/assets/app.js`);

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("console.log");
  });

  it.each(["/api", "/api?x=1", "/api/unknown", "/api/unknown?date=2026-12-24"])(
    "keeps %s as a JSON 404 instead of the SPA page",
    async (path) => {
      const response = await fetch(`${server.baseUrl}${path}`);

      expect(response.status).toBe(404);
      expect(response.headers.get("content-type")).toMatch(/application\/json/);
      expect(await response.json()).toEqual({ code: "NOT_FOUND", message: "Ресурс не найден." });
    },
  );

  it("still answers the API", async () => {
    const response = await fetch(`${server.baseUrl}/api/health`);

    expect(await response.json()).toEqual({ status: "ok" });
  });
});
