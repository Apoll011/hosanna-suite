// SPDX-License-Identifier: AGPL-3.0-only
import { defineConfig, devices } from "@playwright/test";

import { AUTH_URL, SAAS_URL } from "./tests/helpers/urls";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    locale: "en-US",
    channel: "chrome",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [
    {
      name: "saas",
      testMatch: /saas\/.*\.spec\.ts/,
      testIgnore: /saas\/mobile\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: SAAS_URL },
    },
    {
      name: "saas-mobile",
      testMatch: /saas\/mobile\.spec\.ts/,
      use: { ...devices["Pixel 7"], baseURL: SAAS_URL },
    },
  ],
  webServer: [
    {
      command: "pnpm --filter @hosanna/saas exec vite --host 127.0.0.1 --port 8080",
      url: SAAS_URL,
      reuseExistingServer: true,
      timeout: 120_000,
      env: {
        ...process.env,
        VITE_DASHBOARD_URL: AUTH_URL,
      },
    },
  ],
});
