// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { gotoApp } from "../helpers/saas";
import { AUTH_URL } from "../helpers/urls";

test.describe("SaaS mobile", () => {
  test("opens mobile menu and navigates to contact", async ({ page }) => {
    await gotoApp(page, "/");
    await page.getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog");
    await expect(menu).toBeVisible();
    await menu.getByRole("link", { name: "Contact", exact: true }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByLabel(/^Email$/i)).toBeVisible();
  });

  test("mobile menu exposes auth links", async ({ page }) => {
    await gotoApp(page, "/");
    await page.getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog");
    const getStarted = menu.getByRole("link", { name: "Get started", exact: true });
    await expect(getStarted).toBeVisible();
    await expect(getStarted).toHaveAttribute("href", new URL("/new", AUTH_URL).href);

    const signIn = menu.getByRole("link", { name: "Sign in", exact: true });
    await expect(signIn).toBeVisible();
    await expect(signIn).toHaveAttribute("href", new URL("/login", AUTH_URL).href);
  });

  test("mobile menu language links switch locale", async ({ page }) => {
    await gotoApp(page, "/");
    await page.getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog");
    await menu.getByRole("button", { name: /Português/i }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Toda a vida da igreja, ligada.",
    );
  });
});
