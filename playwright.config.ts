import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 12000 },
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3276",
    channel: process.env.PW_CHANNEL || "chrome",
    actionTimeout: 12000,
    headless: true,
    viewport: { width: 1440, height: 1040 },
    locale: "es-ES",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3276",
    url: "http://127.0.0.1:3276",
    timeout: 120000,
    reuseExistingServer: true,
  },
});
