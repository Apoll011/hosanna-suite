// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { gotoApp } from "../helpers/saas";
import { AUTH_URL } from "../helpers/urls";

test.describe("SaaS pricing page", () => {
  test("pricing page shows the plan, trial and FAQ", async ({ page }) => {
    await gotoApp(page, "/pricing");
    await expect(page).toHaveTitle(/Pricing \| Hosanna/i);
    await expect(
      page.getByRole("heading", { level: 1, name: "One plan for your whole church." }),
    ).toBeVisible();
    await expect(page.getByText("Hosanna Cloud").first()).toBeVisible();
    await expect(page.getByText("14-day free trial").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Questions" })).toBeVisible();
    await expect(page.getByText("Can I try Hosanna first?")).toBeVisible();
  });

  test("pricing CTA points to auth signup and follows the billing toggle", async ({ page }) => {
    await gotoApp(page, "/pricing");
    const group = page.getByRole("group", { name: "Pricing" });
    const yearly = group.getByRole("button", { name: "Yearly" });
    const monthly = group.getByRole("button", { name: "Monthly" });
    await expect(yearly).toHaveAttribute("aria-pressed", "true");

    const cta = page.getByRole("link", { name: /Start your free trial/i });
    await expect(cta).toHaveAttribute(
      "href",
      `${new URL("/new", AUTH_URL).href}?plan=base&payment=yearly`,
    );

    await monthly.click();
    await expect(monthly).toHaveAttribute("aria-pressed", "true");
    await expect(yearly).toHaveAttribute("aria-pressed", "false");
    await expect(cta).toHaveAttribute(
      "href",
      `${new URL("/new", AUTH_URL).href}?plan=base&payment=monthly`,
    );
  });

  test("pricing reads published amounts from Account", async ({ page }) => {
    await page.route(`${AUTH_URL}/api/billing/pricing`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          currency: "eur",
          monthly: { amountCents: 1500 },
          annual: { amountCents: 150000 },
        }),
      });
    });

    await gotoApp(page, "/pricing");
    const price = page.locator(".pricing-motion-price");
    await expect(price).toHaveAttribute("aria-label", "€1,500");
  });
});
