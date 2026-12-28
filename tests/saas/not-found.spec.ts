// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { gotoApp } from "../helpers/saas";

test.describe("SaaS 404", () => {
  test("unknown path shows not found and home link", async ({ page }) => {
    await gotoApp(page, "/this-route-does-not-exist");
    await expect(page.getByRole("heading", { level: 1, name: "404" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Page not found" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to home" })).toBeVisible();
  });

  test("Back to home returns to landing", async ({ page }) => {
    await gotoApp(page, "/missing-page");
    await page.getByRole("link", { name: "Back to home" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page).toHaveTitle(/Every part of church life, connected/);
  });
});
