import { expect, test } from "@playwright/test";

test("Planning demo opens its shared seeded calendar", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await expect(page.getByTestId("planning-sidebar")).toBeVisible();
  await expect(page.getByRole("button", { name: /calend.rio|calendar/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /eventos|events/i })).toBeVisible();
});
