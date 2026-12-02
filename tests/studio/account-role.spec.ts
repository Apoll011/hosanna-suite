import { expect, test } from "@playwright/test";

test("Studio sidebar shows the localized current organization role", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 60_000 });

  await expect(
    page.getByTestId("nav-user-menu").getByText(/owner|propriet.rio/i),
  ).toBeVisible();
});
