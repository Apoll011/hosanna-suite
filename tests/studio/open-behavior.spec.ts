// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { DEMO_ORG_SLUG } from "../helpers/urls";

test.describe("Studio library item open behavior", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/demo");
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/folders`), { timeout: 60_000 });
    await expect(page.locator('[data-tour="sidebar"]')).toBeVisible({ timeout: 30_000 });
  });

  test("single-click mode opens songs and collections immediately while preserving multi-selection", async ({
    page,
  }) => {
    // Wait for seeded folders/songs on Drive.
    const songCards = page.locator('[data-item-type="song"]');
    await expect(songCards.first()).toBeVisible({ timeout: 30_000 });

    // Multi-select via checkboxes without opening.
    const checkboxes = page.locator('[data-item-type="song"] [role="checkbox"]');
    await checkboxes.nth(0).click();
    await expect(checkboxes.nth(0)).toHaveAttribute("aria-checked", "true");
    await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/folders$`));

    if ((await checkboxes.count()) > 1) {
      await checkboxes.nth(1).click();
      await expect(checkboxes.nth(1)).toHaveAttribute("aria-checked", "true");
      await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/folders$`));
    }

    // Ctrl+click also selects without opening.
    await songCards.first().click({ modifiers: ["ControlOrMeta"] });
    await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/folders$`));

    // Plain single-click opens the song immediately.
    await songCards.first().click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/songs/[^/]+$`));

    // Collections grid: single-click opens collection immediately.
    await page.locator('[data-tour="nav-collections"]').click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/collections$`));
    const collectionCards = page.locator("[data-item-id]");
    await expect(collectionCards.first()).toBeVisible({ timeout: 30_000 });

    // Checkbox selects collection without navigating.
    const collectionCheckbox = collectionCards.first().getByRole("checkbox");
    await collectionCheckbox.click();
    await expect(collectionCheckbox).toHaveAttribute("aria-checked", "true");
    await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/collections$`));

    // Plain single-click opens the collection.
    await collectionCards.first().click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/collections/[^/]+$`));

    // Collection song rows: single-click opens song immediately.
    const collectionSongs = page.locator('[data-item-type="song"]');
    await expect(collectionSongs.first()).toBeVisible({ timeout: 30_000 });

    const rowCheckbox = collectionSongs.first().getByRole("checkbox");
    await rowCheckbox.click();
    await expect(rowCheckbox).toHaveAttribute("aria-checked", "true");
    await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/collections/[^/]+$`));

    await collectionSongs.first().click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/songs/[^/]+$`));
  });

  test("double-click mode persists across reload and exposes discoverable Open actions", async ({
    page,
  }) => {
    // Open Studio settings and switch to Double click.
    await page.goto(`/${DEMO_ORG_SLUG}/settings`);
    const doubleClickRadio = page.getByRole("radio", {
      name: /Double click|Duplo clique|Doble clic/i,
    });
    await expect(doubleClickRadio).toBeVisible({ timeout: 30_000 });
    await doubleClickRadio.click();
    await expect(doubleClickRadio).toHaveAttribute("aria-checked", "true");

    // Verify persistence across reload.
    await page.reload();
    await expect(
      page.getByRole("radio", { name: /Double click|Duplo clique|Doble clic/i }),
    ).toHaveAttribute("aria-checked", "true", { timeout: 30_000 });

    // Folders: single-click selects, double-click or Open button opens.
    await page.locator('[data-tour="nav-drive"]').click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/folders$`));
    const songCards = page.locator('[data-item-type="song"]');
    await expect(songCards.first()).toBeVisible({ timeout: 30_000 });

    await songCards.first().click();
    await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/folders$`));
    await expect(songCards.first().getByRole("checkbox")).toHaveAttribute("aria-checked", "true");

    // Selected card exposes visible Open cue.
    const cardOpenButton = songCards.first().getByRole("button", { name: /^Open$|^Abrir$/i });
    await expect(cardOpenButton).toBeVisible();

    // Keyboard Enter on the focused song button opens it.
    await songCards
      .first()
      .locator("button:not([role='checkbox']):not([aria-label])")
      .first()
      .focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/songs/[^/]+$`));

    // Collections: single-click selects, Open cue is visible, double-click opens.
    await page.locator('[data-tour="nav-collections"]').click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/collections$`));
    const collectionCards = page.locator("[data-item-id]");
    await expect(collectionCards.first()).toBeVisible({ timeout: 30_000 });

    await collectionCards.first().click();
    await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/collections$`));
    await expect(
      collectionCards.first().getByRole("button", { name: /^Open$|^Abrir$/i }),
    ).toBeVisible();

    await collectionCards.first().dblclick();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/collections/[^/]+$`));

    // Collection detail song row: single-click selects, Open button opens.
    const collectionSongs = page.locator('[data-item-type="song"]');
    await expect(collectionSongs.first()).toBeVisible({ timeout: 30_000 });

    await collectionSongs.first().click();
    await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/collections/[^/]+$`));
    await expect(collectionSongs.first().getByRole("checkbox")).toHaveAttribute(
      "aria-checked",
      "true",
    );

    const rowOpenBtn = collectionSongs
      .first()
      .getByRole("button", { name: /View Song|Open|Abrir/i });
    await expect(rowOpenBtn).toBeVisible();
    await rowOpenBtn.click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/songs/[^/]+$`));
  });
});
