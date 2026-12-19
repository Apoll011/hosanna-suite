// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { DEMO_ORG_SLUG } from "../helpers/urls";

test.describe("Studio address bar breadcrumbs", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/demo");
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/folders`), { timeout: 60_000 });
    await expect(page.locator('[data-tour="sidebar"]')).toBeVisible({ timeout: 30_000 });
  });

  test("folder breadcrumb from a song returns to that folder", async ({ page }) => {
    const folderCard = page.locator('[data-item-type="folder"]').first();
    await expect(folderCard).toBeVisible({ timeout: 30_000 });
    const folderButton = folderCard
      .locator("button:not([role='checkbox']):not([aria-label])")
      .first();
    const folderName = (await folderButton.locator("span").first().innerText()).trim();

    await folderButton.click();

    const songCard = page.locator('[data-item-type="song"]').first();
    await expect(songCard).toBeVisible({ timeout: 30_000 });
    const songButton = songCard.locator("button:not([role='checkbox']):not([aria-label])").first();
    const songTitle = (await songButton.locator("span").first().innerText()).trim();

    await songCard.click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/songs/[^/]+$`));

    const main = page.getByRole("main");
    await main.getByRole("button", { name: folderName, exact: true }).click();

    await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/folders$`));
    await expect(page.locator('[data-item-type="song"]').first()).toBeVisible({ timeout: 30_000 });
    await expect(main.getByText(folderName, { exact: true }).first()).toBeVisible();
    await expect(main.getByText(songTitle, { exact: true }).first()).toBeVisible();
  });
});
