import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildApp } from "./app.js";

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";

// Built UI next to the API (repository layout and Docker image); override with WEB_DIST.
const defaultWebDist = fileURLToPath(new URL("../../web/dist", import.meta.url));
const webDist = process.env.WEB_DIST ?? (existsSync(defaultWebDist) ? defaultWebDist : undefined);

// Test-only: APP_NOW freezes the server clock (RFC 3339), so browser tests do not depend on
// the real date (decision 07). Never set it in normal runs.
const fixedNow = process.env.APP_NOW === undefined ? undefined : Date.parse(process.env.APP_NOW);
if (fixedNow !== undefined && Number.isNaN(fixedNow)) {
  throw new Error(`APP_NOW is not a valid date-time: ${String(process.env.APP_NOW)}`);
}

const app = buildApp({
  fastify: { logger: true },
  ...(webDist === undefined ? {} : { webDist }),
  ...(fixedNow === undefined ? {} : { now: () => fixedNow }),
});

try {
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
