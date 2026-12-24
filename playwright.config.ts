import { defineConfig, devices } from "@playwright/test";

const port = 4173;

// The browser-check workflow keeps traces, screenshots and reports of passed tests as well.
const evidence = Boolean(process.env.BROWSER_EVIDENCE);
const evidenceDir = "browser-evidence";

/**
 * Browser tests run the production build: one API process that also serves the UI.
 * APP_NOW freezes the server clock so the booking window does not depend on the real date.
 * PLAYWRIGHT_CHANNEL=chrome uses an installed Google Chrome instead of the bundled Chromium.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  outputDir: evidence ? `${evidenceDir}/tests` : "test-results",
  reporter: [
    ["list"],
    ...(process.env.CI ? [["github"] as const] : []),
    ...(evidence
      ? [
          ["html", { outputFolder: `${evidenceDir}/report`, open: "never" }] as const,
          ["json", { outputFile: `${evidenceDir}/results.json` }] as const,
        ]
      : []),
  ],
  use: {
    baseURL: `http://127.0.0.1:${String(port)}`,
    trace: evidence ? "on" : "retain-on-failure",
    screenshot: evidence ? "on" : "off",
    ...devices["Desktop Chrome"],
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
  },
  webServer: {
    command: "npm run build && node apps/api/dist/server.js",
    url: `http://127.0.0.1:${String(port)}/api/health`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      PORT: String(port),
      HOST: "127.0.0.1",
      APP_NOW: "2026-12-23T12:00:00+03:00",
    },
  },
});
