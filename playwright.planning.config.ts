import { defineConfig, devices } from "@playwright/test";
import { PLANNING_AUTH_URL, PLANNING_URL } from "./tests/helpers/urls";

export default defineConfig({
  testDir: "./tests/planning",
  fullyParallel: true,
  reporter: "list",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    ...devices["Desktop Chrome"],
    baseURL: PLANNING_URL,
    locale: "en-US",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  webServer: {
    command: "pnpm --filter @hosanna/planning exec vite --host 127.0.0.1 --port 5175",
    url: PLANNING_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...process.env,
      VITE_AUTH_URL: PLANNING_AUTH_URL,
    },
  },
});
