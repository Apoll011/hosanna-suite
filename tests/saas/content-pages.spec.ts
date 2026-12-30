// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { gotoApp } from "../helpers/saas";

test.describe("SaaS content pages", () => {
  test("about page renders", async ({ page }) => {
    await gotoApp(page, "/about");
    await expect(page).toHaveTitle(/About \| Hosanna/i);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Technology that supports the people behind every church.",
      }),
    ).toBeVisible();
  });

  test("docs hub lists the ChordPro topic", async ({ page }) => {
    await gotoApp(page, "/docs");
    await expect(page).toHaveTitle(/Documentation \| Hosanna/i);
    await expect(page.getByRole("heading", { level: 1, name: "Documentation" })).toBeVisible();
    await expect(page.getByRole("link", { name: /ChordPro/i }).first()).toBeVisible();
  });

  test("chordpro docs page renders the full reference", async ({ page }) => {
    await gotoApp(page, "/docs/chordpro");
    await expect(page).toHaveTitle(/ChordPro.*Documentation.*Hosanna/i);
    await expect(page.getByRole("heading", { level: 1, name: "ChordPro" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Directive reference/i })).toBeVisible();
  });

  test("legacy chordpro path redirects to docs", async ({ page }) => {
    await gotoApp(page, "/chordpro");
    await expect(page).toHaveURL(/\/docs\/chordpro$/);
  });

  test("privacy policy page renders", async ({ page }) => {
    await gotoApp(page, "/privacy");
    await expect(page).toHaveTitle(/Privacy Policy \| Hosanna/i);
    await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
  });

  test("terms of service page renders", async ({ page }) => {
    await gotoApp(page, "/terms");
    await expect(page).toHaveTitle(/Terms of Service \| Hosanna/i);
    await expect(page.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeVisible();
  });

  test("data processing agreement page renders", async ({ page }) => {
    await gotoApp(page, "/dpa");
    await expect(page).toHaveTitle(/Data Processing Agreement \| Hosanna/i);
    await expect(
      page.getByRole("heading", { level: 1, name: "Data Processing Agreement" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Authorized Sub-processors" })).toBeVisible();
  });

  test("footer legal links reach privacy, terms, and dpa", async ({ page }) => {
    await gotoApp(page, "/");
    const dpa = page.getByRole("link", { name: "Data Processing Agreement", exact: true }).first();
    await expect(dpa).toBeVisible();
    await dpa.click();
    await expect(page).toHaveURL(/\/dpa$/);

    await gotoApp(page, "/");
    const privacy = page.getByRole("link", { name: "Privacy Policy", exact: true }).first();
    await expect(privacy).toBeVisible();
    await privacy.click();
    await expect(page).toHaveURL(/\/privacy$/);

    await gotoApp(page, "/");
    const terms = page.getByRole("link", { name: "Terms of Service", exact: true }).first();
    await expect(terms).toBeVisible();
    await terms.click();
    await expect(page).toHaveURL(/\/terms$/);
  });

  test("client navigation updates document title", async ({ page }) => {
    await gotoApp(page, "/");
    await expect(page).toHaveTitle(/Every part of church life, connected/);
    const nav = page.getByRole("navigation", { name: "Main" });
    await nav.getByRole("link", { name: "Contact" }).click();
    await expect(page).toHaveTitle(/Contact \| Hosanna/i);
    await nav.getByRole("link", { name: "About" }).click();
    await expect(page).toHaveTitle(/About \| Hosanna/i);
  });
});
