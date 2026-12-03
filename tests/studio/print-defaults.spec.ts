import { expect, test } from "@playwright/test";

test("Studio opens the shared print preview for a song", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/folders", { timeout: 60_000 });
  await page.locator('[data-tour="nav-library"]').click();
  await page.waitForURL("**/hosanna-demo/songs");

  const songCards = page.locator('[data-item-type="song"]');
  await expect(songCards.first()).toBeVisible({ timeout: 30_000 });
  await songCards.first().dblclick();
  await page.waitForURL(/\/hosanna-demo\/songs\/[^/]+$/);

  await page
    .getByRole("button", { name: /print|imprimir/i })
    .first()
    .click();
  const printDialog = page.getByRole("dialog");
  await expect(printDialog).toBeVisible();
  await expect(
    printDialog.getByRole("button", { name: /print \/ pdf|imprimir \/ pdf/i }),
  ).toBeVisible();
});
