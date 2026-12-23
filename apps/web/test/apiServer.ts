import { afterEach } from "vitest";
import type { AppOptions } from "../../api/src/app";
import { startServer, type TestServer } from "../../api/test/support/server";
import { client } from "../src/api/generated/client.gen";

let running: TestServer[] = [];

afterEach(async () => {
  await Promise.all(running.map((server) => server.close()));
  running = [];
  client.setConfig({ baseUrl: "" });
});

/** Starts the real API and points the generated SDK client at it. */
export async function useRealApi(options: AppOptions = {}): Promise<TestServer> {
  const server = await startServer(options);
  running.push(server);
  client.setConfig({ baseUrl: server.baseUrl });
  return server;
}

/** Points the SDK at a port where nothing listens, to exercise the network error state. */
export function useUnreachableApi(): void {
  client.setConfig({ baseUrl: "http://127.0.0.1:9" });
}
