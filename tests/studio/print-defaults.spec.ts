import { expect, test } from "@playwright/test";

test("Studio opens the shared print preview for a service", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/folders", { timeout: 60_000 });
  await page.locator('[data-tour="nav-services"]').click();
  await page.waitForURL("**/hosanna-demo/services");

  const serviceCards = page.locator('[data-item-type="service"]');
  if ((await serviceCards.count()) === 0) {
    await page
      .getByRole("button", { name: /create your first service|criar o primeiro culto/i })
      .click();
    const serviceForm = page.getByRole("dialog");
    await serviceForm.locator('input[name="name"]').fill("Print preview service");
    await serviceForm.getByRole("button", { name: /save|guardar|salvar/i }).click();
    await page.waitForURL(/\/hosanna-demo\/services\/[^/]+$/);
  } else {
    await serviceCards.first().dblclick();
    await page.waitForURL(/\/hosanna-demo\/services\/[^/]+$/);
  }

  await page.getByRole("button", { name: /^(print|imprimir)$/i }).click();
  const printDialog = page.getByRole("dialog");
  await expect(printDialog).toBeVisible();
  await expect(
    printDialog.getByRole("button", { name: /print \/ pdf|imprimir \/ pdf/i }),
  ).toBeVisible();
});
