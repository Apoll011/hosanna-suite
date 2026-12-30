// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { gotoApp } from "../helpers/saas";
import { AUTH_URL } from "../helpers/urls";

test.describe("SaaS home", () => {
  test("loads with marketing title and brand logo", async ({ page }) => {
    await gotoApp(page, "/");
    await expect(page).toHaveTitle(/Hosanna \| Every part of church life, connected/);
    await expect(page.getByRole("link", { name: "Hosanna", exact: true })).toBeVisible();
  });

  test("hero shows primary CTAs", async ({ page }) => {
    await gotoApp(page, "/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Every part of church life, connected." }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Get started", exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Explore the apps", exact: true }).first(),
    ).toBeVisible();
  });

  test("Get started points at auth new-organization signup", async ({ page }) => {
    await gotoApp(page, "/");
    const cta = page.getByRole("link", { name: "Get started", exact: true }).first();
    await expect(cta).toHaveAttribute("href", new URL("/new", AUTH_URL).href);
  });

  test("Sign in points at auth login", async ({ page }) => {
    await gotoApp(page, "/");
    const cta = page.getByRole("link", { name: "Sign in", exact: true }).first();
    await expect(cta).toHaveAttribute("href", new URL("/login", AUTH_URL).href);
  });

  test("Explore the apps jumps to the app showcase", async ({ page }) => {
    await gotoApp(page, "/");
    const cta = page.getByRole("link", { name: "Explore the apps", exact: true }).first();
    await expect(cta).toHaveAttribute("href", /\/#apps$/);
  });

  test("hero describes the connected church suite", async ({ page }) => {
    await gotoApp(page, "/");
    await expect(page.getByText(/Account, Music and Planning are available now/i)).toBeVisible();
  });
});
