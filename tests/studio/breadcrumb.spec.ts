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
    const folderName = (await folderCard.locator("span").first().innerText()).trim();

    await folderCard
      .locator("button:not([role='checkbox']):not([aria-label])")
      .first()
      .click();

    const songCard = page.locator('[data-item-type="song"]').first();
    await expect(songCard).toBeVisible({ timeout: 30_000 });
    const songTitle = (await songCard.locator("span").first().innerText()).trim();

    await songCard.click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/songs/[^/]+$`));

    const crumb = page.getByRole("button", { name: folderName, exact: true }).first();
    console.log("crumb count", await page.getByRole("button", { name: folderName, exact: true }).count());
    console.log("crumb html", await crumb.evaluate((el) => el.outerHTML));
    await crumb.click();
    await page.waitForTimeout(2000);
    console.log("url after crumb", page.url());

    await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/folders$`));
    await expect(page.locator('[data-item-type="song"]').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: folderName, exact: true }).first()).toBeVisible();
    await expect(page.getByText(songTitle, { exact: true }).first()).toBeVisible();
  });
});
