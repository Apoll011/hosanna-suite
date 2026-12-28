// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

import { gotoApp } from "../helpers/saas";

test.describe("SaaS contact form", () => {
  test.beforeEach(async ({ page }) => {
    await gotoApp(page, "/contact");
  });

  test("shows form fields and submit", async ({ page }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: "Let's talk about your church" }),
    ).toBeVisible();
    await expect(page.getByLabel(/^Name$/i)).toBeVisible();
    await expect(page.getByLabel(/^Church$/i)).toBeVisible();
    await expect(page.getByLabel(/^Email$/i)).toBeVisible();
    await expect(page.getByLabel(/^Subject$/i)).toBeVisible();
    await expect(page.getByLabel(/^Message$/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Send message" })).toBeVisible();
  });

  test("subject options include support categories", async ({ page }) => {
    const subject = page.getByLabel(/^Subject$/i);
    await expect(subject.locator("option")).toHaveText([
      "Technical support",
      "Feature suggestion",
      "Pricing question",
      "Partnership",
      "Other",
    ]);
  });

  test("email and message are required", async ({ page }) => {
    const email = page.getByLabel(/^Email$/i);
    const message = page.getByLabel(/^Message$/i);
    await expect(email).toHaveAttribute("required", "");
    await expect(message).toHaveAttribute("required", "");
  });

  test("privacy policy consent link is present", async ({ page }) => {
    await expect(
      page
        .getByRole("main")
        .getByRole("link", { name: "Privacy Policy", exact: true })
        .first(),
    ).toBeVisible();
  });

  test("support email mailto link is exposed", async ({ page }) => {
    const emailLink = page.getByRole("main").getByRole("link", {
      name: /hosanna\.songbook@gmail\.com/i,
    });
    await expect(emailLink).toBeVisible();
    await expect(emailLink).toHaveAttribute("href", "mailto:hosanna.songbook@gmail.com");
  });

  test("filled form submits to Web3Forms and shows confirmation", async ({ page }) => {
    await page.route("https://api.web3forms.com/submit", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true }),
      });
    });

    await page.getByLabel(/^Name$/i).fill("Test User");
    await page.getByLabel(/^Church$/i).fill("Test Church");
    await page.getByLabel(/^Email$/i).fill("test@example.com");
    await page.getByLabel(/^Subject$/i).selectOption({ label: "Feature suggestion" });
    await page.getByLabel(/^Message$/i).fill("Hello from Playwright e2e.");

    const [request] = await Promise.all([
      page.waitForRequest("https://api.web3forms.com/submit"),
      page.getByRole("button", { name: "Send message" }).click(),
    ]);
    expect(request.method()).toBe("POST");

    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByRole("status")).toContainText("Thanks for reaching out");
    await expect(page.getByLabel(/^Email$/i)).toHaveValue("");
    await expect(page.getByLabel(/^Message$/i)).toHaveValue("");
  });

  test("shows an error when Web3Forms rejects the message", async ({ page }) => {
    await page.route("https://api.web3forms.com/submit", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: false }),
      });
    });

    await page.getByLabel(/^Name$/i).fill("Test User");
    await page.getByLabel(/^Email$/i).fill("test@example.com");
    await page.getByLabel(/^Message$/i).fill("Hello from Playwright e2e.");
    await page.getByRole("button", { name: "Send message" }).click();

    await expect(page.getByRole("alert")).toContainText("could not send your message");
    await expect(page.getByLabel(/^Email$/i)).toHaveValue("test@example.com");
  });
});
