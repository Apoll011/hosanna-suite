// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { DEMO_ORG_SLUG } from "../helpers/urls";

async function openDemo(page: import("@playwright/test").Page) {
  await page.goto("/demo");
  await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/folders`), { timeout: 60_000 });
  await expect(page.locator('[data-tour="sidebar"]')).toBeVisible({ timeout: 30_000 });
}

function folderCard(page: import("@playwright/test").Page, name: string) {
  return page.locator('[data-item-type="folder"]').filter({ hasText: name }).first();
}

async function songTitle(card: import("@playwright/test").Locator): Promise<string> {
  return (
    await card.locator("button:not([role='checkbox']):not([aria-label]) span").first().innerText()
  ).trim();
}

test.describe("Studio folder drag and drop", () => {
  test("moves multiple selected songs onto a sidebar folder", async ({ page }) => {
    await openDemo(page);

    const songCards = page.locator('[data-item-type="song"]');
    await expect(songCards).toHaveCount(2, { timeout: 30_000 });
    const movedTitles = [await songTitle(songCards.nth(0)), await songTitle(songCards.nth(1))];
    for (let index = 0; index < 2; index++) {
      await songCards.nth(index).getByRole("checkbox").click();
    }

    const sidebarFolder = page
      .locator('[data-testid="sidebar"] [role="treeitem"]')
      .filter({ hasText: "Classic Hymns" })
      .first();
    await expect(sidebarFolder).toBeVisible({ timeout: 30_000 });

    await songCards.first().dragTo(sidebarFolder);
    await expect(page.getByText("2 songs moved successfully.")).toBeVisible();

    await sidebarFolder.click();
    for (const title of movedTitles) {
      await expect(
        page.locator('[data-item-type="song"]').filter({ hasText: title }).first(),
      ).toBeVisible({ timeout: 30_000 });
    }
  });

  test("moves songs onto parent and root breadcrumbs", async ({ page }) => {
    await openDemo(page);

    await folderCard(page, "Contemporary Worship").click();
    await folderCard(page, "Deep Worship").click();

    const deepSongs = page.locator('[data-item-type="song"]');
    await expect(deepSongs).toHaveCount(3, { timeout: 30_000 });

    const main = page.getByRole("main");
    const parentCrumb = main.getByRole("button", { name: "Contemporary Worship", exact: true });
    const homeCrumb = main.getByRole("button", { name: "Home", exact: true });

    const parentSongTitle = await songTitle(deepSongs.first());
    await deepSongs.first().dragTo(parentCrumb);
    await expect(page.getByText("Song moved successfully.")).toBeVisible();
    await expect(deepSongs).toHaveCount(2, { timeout: 30_000 });

    const rootSongTitle = await songTitle(deepSongs.first());
    await deepSongs.first().dragTo(homeCrumb);
    await expect(deepSongs).toHaveCount(1, { timeout: 30_000 });

    await homeCrumb.click();
    for (const title of [parentSongTitle, rootSongTitle]) {
      await expect(
        page.locator('[data-item-type="song"]').filter({ hasText: title }).first(),
      ).toBeVisible({ timeout: 30_000 });
    }
  });
});
