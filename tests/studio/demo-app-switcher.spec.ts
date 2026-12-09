// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { DEMO_ORG_SLUG } from "../helpers/urls";

test.describe("Demo App Switcher", () => {
  test.describe.configure({ timeout: 180_000 });

  test("hands the demo off between Studio and Planning", async ({ page }) => {
    await page.goto("/demo");
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/folders`), { timeout: 60_000 });

    await page.getByTestId("app-switcher-trigger").click();
    // Auth compiles the catalog route on first request in dev.
    await expect(page.getByTestId("app-switcher-app-planning")).toBeVisible({ timeout: 60_000 });
    // Apps without a demo workspace are hidden so the handoff never leaves demo.
    await expect(page.getByTestId("app-switcher-app-auth")).toHaveCount(0);

    await page.getByTestId("app-switcher-app-planning").click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/calendar`), { timeout: 60_000 });

    await page.getByTestId("app-switcher-trigger").click();
    await page.getByTestId("app-switcher-app-music").click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/folders`), { timeout: 60_000 });
  });
});
