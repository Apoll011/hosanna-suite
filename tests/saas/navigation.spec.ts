// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

test.describe("SaaS navigation", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("desktop nav exposes primary links", async ({ page }) => {
    const nav = page.getByRole("navigation").first();
    await expect(nav.getByRole("link", { name: "Features" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Pricing" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "About" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Contact" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "ChordPro" })).toHaveCount(0);
  });

  test("footer docs link opens the documentation hub", async ({ page }) => {
    await page
      .getByRole("link", { name: /^docs$/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/docs$/);
    await expect(page).toHaveTitle(/Documentation/i);
  });

  test("About nav goes to about page", async ({ page }) => {
    await page.getByRole("navigation").getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page).toHaveTitle(/About.*Hosanna/i);
  });

  test("Contact nav goes to contact page", async ({ page }) => {
    await page.getByRole("navigation").getByRole("link", { name: "Contact" }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page).toHaveTitle(/Contact.*Hosanna/i);
  });

  test("Features hash link stays on home", async ({ page }) => {
    await page.getByRole("navigation").getByRole("link", { name: "Features" }).click();
    await expect(page).toHaveURL(/\/#features$/);
  });

  test("Pricing hash link stays on home", async ({ page }) => {
    await page.getByRole("navigation").getByRole("link", { name: "Pricing" }).click();
    await expect(page).toHaveURL(/\/#pricing$/);
  });

  test("logo returns to home from about", async ({ page }) => {
    await page.goto("/about");
    await page.getByRole("img", { name: "Hosanna Studio" }).first().click();
    await expect(page).toHaveURL(/\/(#top)?$/);
  });
});
