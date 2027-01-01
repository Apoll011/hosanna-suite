// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { DEMO_ORG_SLUG } from "../helpers/urls";

const SONG_URL = new RegExp(`/${DEMO_ORG_SLUG}/songs/[^/?]+`);
const VIEW_RADIO = /^(View|Leitura|Lectura)\b/i;
const EDIT_RADIO = /^(Edit|Edição|Edición)\b/i;

async function openDemo(page: import("@playwright/test").Page) {
  await page.goto("/demo");
  await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/folders`), { timeout: 60_000 });
  await expect(page.locator('[data-tour="sidebar"]')).toBeVisible({ timeout: 30_000 });
}

async function chooseOpenMode(page: import("@playwright/test").Page, mode: "view" | "edit") {
  await page.goto(`/${DEMO_ORG_SLUG}/settings`);
  const radio = page.getByRole("radio", { name: mode === "view" ? VIEW_RADIO : EDIT_RADIO });
  await expect(radio).toBeVisible({ timeout: 30_000 });
  await radio.click();
  await expect(radio).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(radio).toHaveAttribute("aria-checked", "true", { timeout: 30_000 });
}

test.describe("Studio song open mode", () => {
  test.describe.configure({ timeout: 120_000 });

  test("view preference persists and opens songs read-only while explicit edit actions override it", async ({
    page,
  }) => {
    await openDemo(page);
    await chooseOpenMode(page, "view");

    await page.locator('[data-tour="nav-library"]').click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/songs$`));

    const firstSong = page.locator('[data-item-type="song"]').first();
    await expect(firstSong).toBeVisible({ timeout: 30_000 });
    await firstSong.click();
    await expect(page).toHaveURL(SONG_URL);

    const songUrl = page.url();
    await expect(page.locator('[data-layout-mode="preview"]')).toBeVisible();
    await expect(page.locator('[data-tour="song-editor"]')).toBeHidden();
    await expect(page.locator('[data-tour="song-preview"]')).toBeVisible();
    await expect(page.locator('[data-tour="song-preview"]')).toHaveAttribute("data-mode", "view");
    await expect(page.getByText(/^(Viewing|A ver|Viendo)$/i)).toBeVisible();

    await page.goto(`${songUrl}?mode=edit`);
    await expect(page.locator('[data-layout-mode="split"]')).toBeVisible();
    await expect(page.locator('[data-tour="song-editor"]')).toBeVisible();
    await expect(page.locator('[data-tour="song-preview"]')).toBeVisible();

    await page.goto(songUrl);
    await expect(page.locator('[data-layout-mode="preview"]')).toBeVisible();

    await page.locator('[data-tour="nav-library"]').click();
    await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/songs$`));
    const openEditor = page
      .locator('[data-item-type="song"]')
      .first()
      .getByRole("button", {
        name: /open editor|abrir editor/i,
      });
    await expect(openEditor).toBeVisible({ timeout: 30_000 });
    await openEditor.click();
    await page.waitForURL((url) => url.searchParams.get("mode") === "edit");
    await expect(page.locator('[data-layout-mode="split"]')).toBeVisible();
    await expect(page.locator('[data-tour="song-editor"]')).toBeVisible();
  });

  test("view query override works even when edit is the saved preference", async ({ page }) => {
    await openDemo(page);
    await chooseOpenMode(page, "edit");

    await page.goto(`/${DEMO_ORG_SLUG}/songs/demo-song-1?mode=view`);
    await expect(page.locator('[data-layout-mode="preview"]')).toBeVisible();
    await expect(page.locator('[data-tour="song-editor"]')).toBeHidden();
    await expect(page.getByTestId("song-mode-editor")).toBeVisible();
    await expect(page.getByTestId("song-mode-editor")).toHaveAttribute("aria-pressed", "false");

    await page.goto(`/${DEMO_ORG_SLUG}/songs/demo-song-1`);
    await expect(page.locator('[data-layout-mode="split"]')).toBeVisible();
    await expect(page.locator('[data-tour="song-editor"]')).toBeVisible();

    await page.goto(`/${DEMO_ORG_SLUG}/songs/demo-song-1?mode=view`);
    await page.getByTestId("song-mode-editor").click();
    await expect(page.locator('[data-layout-mode="editor"]')).toBeVisible();
    await expect(page.locator('[data-tour="song-editor"]')).toBeVisible();
  });

  test("long songs get section navigation and responsive reading columns without overflow", async ({
    page,
  }) => {
    await openDemo(page);
    await chooseOpenMode(page, "view");

    await page.setViewportSize({ width: 1440, height: 720 });
    await page.goto(`/${DEMO_ORG_SLUG}/songs/demo-song-1`);

    const sectionNav = page.getByTestId("chordpro-section-nav");
    const content = page.getByTestId("chordpro-content");
    const scrollArea = page.getByTestId("chordpro-scroll");
    await expect(sectionNav).toBeVisible({ timeout: 30_000 });
    expect(await sectionNav.getByRole("button").count()).toBeGreaterThanOrEqual(4);
    await expect(content).toHaveCSS("column-count", "2");

    const chorusNav = sectionNav.locator('[data-section-type="chorus"]').first();
    await chorusNav.click();
    await expect(chorusNav).toHaveAttribute("aria-current", "true");
    expect(await scrollArea.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);

    const desktopWidth = await page
      .locator(".print-song-card")
      .evaluate((element) => element.getBoundingClientRect().width);
    expect(desktopWidth).toBeLessThanOrEqual(1120);

    await page.setViewportSize({ width: 900, height: 800 });
    await expect(content).toHaveCSS("column-count", "1");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      ),
    ).toBe(false);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(content).toHaveCSS("column-count", "1");
    await expect(page.locator('[data-tour="song-editor"]')).toBeHidden();
    await expect(page.locator('[data-tour="song-preview"]')).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      ),
    ).toBe(false);
    expect(await scrollArea.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(
      false,
    );
  });
});
