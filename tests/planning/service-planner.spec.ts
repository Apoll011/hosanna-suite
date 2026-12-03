import { expect, test } from "@playwright/test";

async function openDemoService(page: import("@playwright/test").Page) {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });
  await page.getByRole("button", { name: /cultos|services/i }).click();
  await page.waitForURL("**/hosanna-demo/services");
  await page.locator('[data-item-type="service"]').first().getByRole("button").first().click();
  await page.waitForURL(/\/hosanna-demo\/services\/[^/]+$/);
  const url = new URL(page.url());
  url.searchParams.set("new", "true");
  await page.goto(url.toString());
  await expect(page.getByRole("tab", { name: /^(culto|service)$/i })).toHaveAttribute(
    "aria-selected",
    "true",
  );
}

test("New planner keeps service, responsibilities and event in one workspace", async ({ page }) => {
  await openDemoService(page);

  await expect(page.getByRole("heading", { name: /ordem do culto|service order/i })).toBeVisible();

  await page.getByRole("tab", { name: /responsabilidades|responsibilities/i }).click();
  await expect(page).toHaveURL(/tab=responsibilities/);
  await expect(
    page.getByRole("heading", { name: /responsabilidades|responsibilities/i }),
  ).toBeVisible();

  await page.getByRole("tab", { name: /^(evento|event)$/i }).click();
  await expect(page).toHaveURL(/tab=event/);
  await expect(
    page.getByRole("heading", { name: /evento do culto|serviço do evento|service event/i }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /abrir em eventos|open in events/i })).toBeVisible();

  await page.getByRole("tab", { name: /^(culto|service)$/i }).click();
  await expect(page).toHaveURL(/\/services\/[^/?]+(\?new=true)?$/);
  await expect(page.getByRole("heading", { name: /ordem do culto|service order/i })).toBeVisible();
});

test("New planner adds an item and reorders it without leaving the order", async ({ page }) => {
  await openDemoService(page);

  await page.getByRole("button", { name: /adicionar item|add item/i }).click();
  const menu = page.getByRole("menu", { name: /adicionar item|add item/i });
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: /personalizado|custom/i }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^(título|title)$/i).fill("Planner smoke item");
  await dialog.getByRole("button", { name: /^(guardar|save)$/i }).click();

  await expect(page.getByText("Planner smoke item").first()).toBeVisible();

  await page.getByRole("button", { name: /^(mover para cima|move up)$/i }).last().click();
  await expect(page.getByRole("status")).toContainText(/movido para a posição|moved to position/i);

  const libraryHeading = page.getByRole("heading", { name: /biblioteca de cânticos|songs library/i });
  await page.getByRole("button", { name: /esconder biblioteca|hide library/i }).first().click();
  await expect(libraryHeading).toBeHidden();
  await page.getByRole("button", { name: /ver biblioteca|view library/i }).first().click();
  await expect(libraryHeading).toBeVisible();
});
