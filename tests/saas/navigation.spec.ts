// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { gotoApp } from "../helpers/saas";

test.describe("SaaS navigation", () => {
  test.beforeEach(async ({ page }) => {
    await gotoApp(page, "/");
  });

  test("desktop nav exposes primary links", async ({ page }) => {
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("button", { name: "Products" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Solutions" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Pricing" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "About" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Contact" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Features" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "ChordPro" })).toHaveCount(0);
  });

  test("products menu lists apps and opens a product page", async ({ page }) => {
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("button", { name: "Products" })
      .click();
    const menu = page.getByRole("dialog");
    const music = menu.getByRole("link", { name: /worship team's song workspace/i });
    await expect(music).toBeVisible();
    await expect(
      menu.getByRole("link", { name: /Live presentation for the service/i }),
    ).toBeVisible();
    await music.click();
    await expect(page).toHaveURL(/\/products\/music$/);
    await expect(page).toHaveTitle(/Hosanna Music \|/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Your church's songs, ready for every service.",
      }),
    ).toBeVisible();
  });

  test("footer documentation link opens the documentation hub", async ({ page }) => {
    await page.getByRole("link", { name: "Documentation", exact: true }).first().click();
    await expect(page).toHaveURL(/\/docs$/);
    await expect(page).toHaveTitle(/Documentation \| Hosanna/i);
  });

  test("About nav goes to about page", async ({ page }) => {
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "About" })
      .click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page).toHaveTitle(/About \| Hosanna/i);
  });

  test("Contact nav goes to contact page", async ({ page }) => {
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Contact" })
      .click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page).toHaveTitle(/Contact \| Hosanna/i);
  });

  test("Pricing nav goes to pricing page", async ({ page }) => {
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Pricing" })
      .click();
    await expect(page).toHaveURL(/\/pricing$/);
    await expect(page).toHaveTitle(/Pricing \| Hosanna/i);
  });

  test("Solutions nav goes to solutions page", async ({ page }) => {
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Solutions" })
      .click();
    await expect(page).toHaveURL(/\/solutions$/);
    await expect(page).toHaveTitle(/Solutions by role \| Hosanna/i);
  });

  test("logo returns to home from about", async ({ page }) => {
    await gotoApp(page, "/about");
    await page.getByRole("link", { name: "Hosanna", exact: true }).first().click();
    await expect(page).toHaveURL(/\/(#top)?$/);
    await expect(page).toHaveTitle(/Every part of church life, connected/);
  });

  test("language selector changes copy and persists the choice", async ({ page }) => {
    await page.getByRole("button", { name: "Language" }).click();
    await page
      .getByRole("banner")
      .getByRole("button", { name: /Português/i })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Toda a vida da igreja, ligada.",
    );
    await expect(page.locator("html")).toHaveAttribute("lang", "pt");

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Toda a vida da igreja, ligada.",
    );
  });
});
