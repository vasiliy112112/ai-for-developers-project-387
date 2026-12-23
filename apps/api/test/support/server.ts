import type { AddressInfo } from "node:net";
import { buildApp, type AppOptions } from "../../src/app.js";

export interface TestServer {
  baseUrl: string;
  close(): Promise<void>;
}

/** Starts the real API on a free port with a fresh store per call. */
export async function startServer(options: AppOptions = {}): Promise<TestServer> {
  const app = buildApp(options);
  await app.listen({ port: 0, host: "127.0.0.1" });
  const { port } = app.server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, close: () => app.close() };
}
