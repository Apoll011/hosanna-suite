import { expect, test } from "@playwright/test";

async function openServices(page: import("@playwright/test").Page) {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });
  await page.getByRole("button", { name: /cultos|services/i }).click();
  await page.waitForURL("**/hosanna-demo/services");
}

test("Services list keeps its period in the URL across reload and returning from a service", async ({
  page,
}) => {
  await openServices(page);

  const pastTab = page.getByRole("tab", { name: /anteriores|past/i });
  await pastTab.click();
  await expect(page).toHaveURL(/period=past/);
  await expect(pastTab).toHaveAttribute("aria-selected", "true");

  await page.reload();
  await expect(page.getByRole("tab", { name: /anteriores|past/i })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  const firstRow = page.locator('[data-item-type="service"]').first();
  await expect(firstRow).toBeVisible();
  await firstRow.getByRole("button").first().click();
  await page.waitForURL(/\/hosanna-demo\/services\/[^/]+$/);

  await page.goBack();
  await page.waitForURL(/period=past/);
  await expect(page.getByRole("tab", { name: /anteriores|past/i })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("Services search shows a deliberate no-match state and clears back to the list", async ({
  page,
}) => {
  await openServices(page);

  const search = page.getByRole("searchbox");
  await search.fill("no-such-service-xyz");
  await expect(page.getByText(/no services match|nenhum culto corresponde/i)).toBeVisible();

  await page
    .getByRole("button", { name: /clear filters|limpar filtros/i })
    .last()
    .click();
  await expect(search).toHaveValue("");
  await expect(page.locator('[data-item-type="service"]').first()).toBeVisible();
});

test("A new service starts as a draft and publishing moves it to published", async ({ page }) => {
  await openServices(page);

  await page.getByRole("button", { name: /^(create|criar)$/i }).click();
  const menu = page.getByRole("menu", { name: /create new|criar novo/i });
  await menu.getByRole("menuitem", { name: /new service plan|novo plano de culto/i }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/service title|título do culto/i).fill("Draft lifecycle service");
  await dialog.getByRole("button", { name: /save|guardar|salvar/i }).click();
  await page.waitForURL(/\/hosanna-demo\/services\/[^/]+$/);

  const heading = page.getByRole("heading", { name: /Draft lifecycle service/ });
  await expect(heading.getByText(/^(draft|rascunho)$/i)).toBeVisible();

  const publish = page.getByRole("button", { name: /^(publish|publicar)$/i });
  await publish.click();

  await expect(heading.getByText(/^(published|publicado)$/i)).toBeVisible();
  await expect(publish).toHaveCount(0);
});

test("Address bar create menu exposes services and events and creates a service", async ({
  page,
}) => {
  await openServices(page);

  await page.getByRole("button", { name: /^(create|criar)$/i }).click();
  const menu = page.getByRole("menu", { name: /create new|criar novo/i });
  await expect(
    menu.getByRole("menuitem", { name: /new service plan|novo plano de culto/i }),
  ).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: /new event|novo evento/i })).toBeVisible();

  await menu.getByRole("menuitem", { name: /new service plan|novo plano de culto/i }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel(/service title|título do culto/i).fill("Address bar service");
  await dialog.getByRole("button", { name: /save|guardar|salvar/i }).click();
  await page.waitForURL(/\/hosanna-demo\/services\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "Address bar service" })).toBeVisible();
});
