import { defineConfig } from "@hey-api/openapi-ts";

const input = "./generated/openapi.json";

export default defineConfig([
  {
    input,
    output: {
      path: "../../apps/web/src/api/generated",
      // Type-checked as its own project: apps/web/tsconfig.sdk.json (ADR 0001).
      clean: true,
    },
    plugins: ["@hey-api/typescript", "@hey-api/client-fetch", "@hey-api/sdk"],
  },
  {
    input,
    output: { path: "../../apps/api/src/generated", clean: true, importFileExtension: ".js" },
    // RFC 3339 date-times in the contract carry an offset (e.g. +03:00), so zod must accept it.
    plugins: ["@hey-api/typescript", { name: "zod", dates: { offset: true } }, "fastify"],
  },
]);
