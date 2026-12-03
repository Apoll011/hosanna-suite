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

test("New planner keeps service, event and responsibilities in one workspace", async ({ page }) => {
  await openDemoService(page);

  await expect(page.getByRole("heading", { name: /ordem do culto|service order/i })).toBeVisible();

  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveText([
    /culto|service/i,
    /evento|event/i,
    /responsabilidades|responsibilities/i,
  ]);

  await page.getByRole("tab", { name: /^(evento|event)$/i }).click();
  await expect(page).toHaveURL(/tab=event/);
  await expect(
    page
      .getByText(/ligado a este culto|linked to this service/i)
      .or(page.getByRole("button", { name: /criar evento|create event/i }))
      .first(),
  ).toBeVisible();

  await page.getByRole("tab", { name: /responsabilidades|responsibilities/i }).click();
  await expect(page).toHaveURL(/tab=responsibilities/);
  await expect(
    page.getByRole("heading", { name: /responsabilidades|responsibilities/i }).first(),
  ).toBeVisible();

  await page.getByRole("tab", { name: /^(culto|service)$/i }).click();
  await expect(page).toHaveURL(/\/services\/[^/?]+(\?new=true)?$/);
  await expect(page.getByRole("heading", { name: /ordem do culto|service order/i })).toBeVisible();
});

test("New planner items open a read-only inspector and can be edited on demand", async ({
  page,
}) => {
  await openDemoService(page);

  const openInspector = page.getByRole("button", {
    name: /abrir detalhes do item|open item details/i,
  });
  await expect(openInspector.first()).toBeVisible();
  await openInspector.first().click();

  const editButton = page.getByRole("button", { name: /^(editar|edit)$/i });
  await expect(editButton).toBeVisible();
  await expect(
    page.getByLabel(/duração do item em minutos e segundos|item duration in minutes and seconds/i),
  ).toHaveCount(0);

  await editButton.click();
  await expect(
    page.getByLabel(/duração do item em minutos e segundos|item duration in minutes and seconds/i),
  ).toBeVisible();

  await page.getByRole("button", { name: /^(cancelar|cancel)$/i }).click();
  await expect(
    page.getByLabel(/duração do item em minutos e segundos|item duration in minutes and seconds/i),
  ).toHaveCount(0);
});

test("New planner adds an item, reorders it and toggles the library pane", async ({ page }) => {
  await openDemoService(page);

  await page.getByRole("button", { name: /adicionar item|add item/i }).click();
  const menu = page.getByRole("menu", { name: /adicionar item|add item/i });
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: /personalizado|custom/i }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^(título|title)$/i).fill("Planner smoke item");
  await dialog.getByRole("button", { name: /^(guardar|save)$/i }).click();

  await expect(page.getByText("Planner smoke item").first()).toBeVisible();

  await page
    .getByRole("button", { name: /^(mover para cima|move up)$/i })
    .last()
    .click();
  await expect(page.getByRole("status").first()).toContainText(
    /movido para a posição|moved to position/i,
  );

  const libraryToggle = page
    .getByRole("button", { name: /esconder biblioteca|hide library/i })
    .last();
  await expect(libraryToggle).toHaveAttribute("aria-pressed", "true");
  await libraryToggle.click();
  await expect(
    page.getByRole("button", { name: /ver biblioteca|view library/i }).last(),
  ).toHaveAttribute("aria-pressed", "false");
  await page
    .getByRole("button", { name: /ver biblioteca|view library/i })
    .last()
    .click();
  await expect(
    page.getByRole("button", { name: /esconder biblioteca|hide library/i }).last(),
  ).toHaveAttribute("aria-pressed", "true");
});
