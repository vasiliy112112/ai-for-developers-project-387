import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { postJson } from "./support/http.js";
import { expectMatchesContract } from "./support/openapi.js";
import { startServer, type TestServer } from "./support/server.js";

const valid = {
  id: "intro-call",
  title: "Знакомство",
  description: "Короткий звонок",
  durationMinutes: 30,
};

describe("POST /api/event-types", () => {
  let server: TestServer;
  const create = (body: unknown) => postJson(`${server.baseUrl}/api/event-types`, body);

  beforeEach(async () => {
    server = await startServer();
  });

  afterEach(async () => {
    await server.close();
  });

  it("creates an event type (201) that immediately appears in the catalog", async () => {
    const response = await create(valid);

    expect(response.status).toBe(201);
    expect(await expectMatchesContract(response, "post", "/api/event-types")).toEqual(valid);
    const list = await fetch(`${server.baseUrl}/api/event-types`);
    expect(await expectMatchesContract(list, "get", "/api/event-types")).toEqual({
      items: [valid],
    });
  });

  it("trims the title and description", async () => {
    const response = await create({ ...valid, title: "  Знакомство  ", description: "  текст " });

    expect(await response.json()).toMatchObject({ title: "Знакомство", description: "текст" });
  });

  it("applies the 120-character title limit after trimming", async () => {
    const title = "Т".repeat(120);
    const accepted = await create({ ...valid, title: `   ${title}   ` });
    const rejected = await create({ ...valid, id: "other", title: `${title}Т` });

    expect(accepted.status).toBe(201);
    expect(rejected.status).toBe(400);
  });

  it("rejects a duplicate id with 409 EVENT_TYPE_EXISTS", async () => {
    await create(valid);

    const response = await create({ ...valid, title: "Другое" });

    expect(response.status).toBe(409);
    expect(await expectMatchesContract(response, "post", "/api/event-types")).toMatchObject({
      code: "EVENT_TYPE_EXISTS",
    });
  });

  it.each([
    ["missing title", { ...valid, title: undefined }, "Название"],
    ["blank title", { ...valid, title: "   " }, "Название"],
    ["title longer than 120", { ...valid, title: "a".repeat(121) }, "Название"],
    ["description longer than 2000", { ...valid, description: "a".repeat(2001) }, "Описание"],
    ["id with spaces and capitals", { ...valid, id: "Intro Call" }, "Идентификатор"],
    ["empty id", { ...valid, id: "" }, "Идентификатор"],
    ["duration below 15", { ...valid, durationMinutes: 10 }, "Длительность"],
    ["duration above 480", { ...valid, durationMinutes: 481 }, "Длительность"],
    ["fractional duration", { ...valid, durationMinutes: 30.5 }, "Длительность"],
    ["duration as string", { ...valid, durationMinutes: "30" }, "Длительность"],
  ])("rejects %s with 400 VALIDATION_ERROR naming the field", async (_case, body, field) => {
    const response = await create(body);

    expect(response.status).toBe(400);
    const error = await expectMatchesContract(response, "post", "/api/event-types");
    expect(error).toMatchObject({ code: "VALIDATION_ERROR" });
    expect((error as { message: string }).message).toContain(field);
  });

  it("accepts the boundary durations 15 and 480", async () => {
    expect((await create({ ...valid, id: "short", durationMinutes: 15 })).status).toBe(201);
    expect((await create({ ...valid, id: "long", durationMinutes: 480 })).status).toBe(201);
  });

  it("rejects malformed JSON with 400 VALIDATION_ERROR", async () => {
    const response = await fetch(`${server.baseUrl}/api/event-types`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });

    expect(response.status).toBe(400);
    expect(await expectMatchesContract(response, "post", "/api/event-types")).toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });
});
