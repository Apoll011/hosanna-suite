import { expect, test } from "@playwright/test";

async function openDemoService(page: import("@playwright/test").Page) {
  await page.goto("/demo");
  await page.waitForURL(/\/hosanna-demo\/(home|calendar)$/, { timeout: 30_000 });
  await page.getByRole("button", { name: /cultos|services/i }).click();
  await page.waitForURL("**/hosanna-demo/services");
  await page.locator('[data-item-type="service"]').first().getByRole("button").first().click();
  await page.waitForURL(/\/hosanna-demo\/services\/[^/]+$/);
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
      .getByLabel(/título do evento|event title/i)
      .or(page.getByRole("button", { name: /criar evento|create event/i }))
      .first(),
  ).toBeVisible();

  await page.getByRole("tab", { name: /responsabilidades|responsibilities/i }).click();
  await expect(page).toHaveURL(/tab=responsibilities/);
  await expect(
    page
      .getByRole("button", { name: /adicionar responsabilidade|add responsibility/i })
      .or(page.getByRole("button", { name: /criar evento|create event/i }))
      .first(),
  ).toBeVisible();

  await page.getByRole("tab", { name: /^(culto|service)$/i }).click();
  await expect(page).toHaveURL(/\/services\/[^/?]+$/);
  await expect(page.getByRole("heading", { name: /ordem do culto|service order/i })).toBeVisible();
});

test("New planner mirrors the event title to the service name", async ({ page }) => {
  await openDemoService(page);

  await page.getByRole("tab", { name: /^(evento|event)$/i }).click();
  const titleInput = page.getByLabel(/título do evento|event title/i);
  await expect(titleInput).toBeVisible();
  await expect(page.getByRole("group", { name: /pessoas|people/i })).toBeVisible();
  const previousTitle = await titleInput.inputValue();

  await titleInput.fill("Culto sincronizado");
  await expect(page.getByRole("heading", { level: 1, name: /culto sincronizado/i })).toBeVisible({
    timeout: 15_000,
  });

  await titleInput.fill(previousTitle);
  await expect(page.getByRole("heading", { level: 1, name: previousTitle })).toBeVisible({
    timeout: 15_000,
  });
});

test("New planner inspector edits items in place without dialogs", async ({ page }) => {
  await openDemoService(page);

  const actionsButton = page.getByRole("button", { name: /ações para|actions for/i }).first();
  await expect(actionsButton).toBeVisible();
  await actionsButton.click();
  await page.getByRole("menuitem", { name: /abrir detalhes do item|open item details/i }).click();

  const inspector = page.getByRole("complementary", {
    name: /detalhes do item|item details/i,
  });
  const durationField = inspector.getByLabel(
    /duração do item em minutos e segundos|item duration in minutes and seconds/i,
  );
  await expect(inspector).toBeVisible();
  await expect(durationField).toHaveCount(0);

  await inspector.getByRole("button", { name: /^(editar|edit)$/i }).click();
  await expect(durationField).toBeVisible();

  await inspector.getByRole("button", { name: /concluir|done/i }).click();
  await expect(durationField).toHaveCount(0);

  await inspector
    .getByRole("button", { name: /fechar detalhes do item|close item details/i })
    .click();
  await expect(inspector).toBeHidden();
});

test("New planner adds an item and edits it in the inspector", async ({ page }) => {
  await openDemoService(page);

  await page.getByRole("button", { name: /adicionar item|add item/i }).click();
  const menu = page.getByRole("menu", { name: /adicionar item|add item/i });
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: /personalizado|custom/i }).click();

  const inspector = page.getByRole("complementary", {
    name: /detalhes do item|item details/i,
  });
  await expect(inspector).toBeVisible();

  await inspector.getByLabel(/^(título|title)$/i).fill("Planner smoke item");
  await expect(page.getByText("Planner smoke item").first()).toBeVisible();
});

test("New planner creates a scripture item with the Bible panel in the item drawer", async ({
  page,
}) => {
  await openDemoService(page);

  const library = page.getByRole("complementary", {
    name: /biblioteca de cânticos|song library/i,
  });
  await expect(library).toBeVisible();

  await page.getByRole("button", { name: /adicionar item|add item/i }).click();
  const menu = page.getByRole("menu", { name: /adicionar item|add item/i });
  await menu.getByRole("menuitem", { name: /escritura|scripture/i }).click();

  const inspector = page.getByRole("complementary", {
    name: /detalhes do item|item details/i,
  });
  await expect(inspector).toBeVisible();
  await expect(library).toBeHidden();

  const titleInput = inspector.getByLabel(/^(título|title)$/i);
  await expect(titleInput).toBeVisible();
  await titleInput.fill("Leitura bíblica");
  await expect(titleInput).toHaveValue("Leitura bíblica");

  const biblePanel = inspector.getByRole("region", { name: /bíblia|bible/i });
  await expect(biblePanel).toBeVisible();
  await expect(biblePanel.getByPlaceholder(/joão 3:16$|john 3:16$/i)).toBeVisible();
  await expect(biblePanel.getByRole("button", { name: /^(pesquisar|search)$/i })).toBeVisible();
  await expect(inspector.getByLabel(/^(duração|duration)$/i)).toBeVisible();
  await expect(inspector.getByLabel(/notas do elemento|item notes/i)).toBeVisible();

  await inspector
    .getByRole("button", { name: /fechar detalhes do item|close item details/i })
    .click();
  await expect(inspector).toBeHidden();
  await expect(library).toBeVisible();
});

test("New planner opens the item actions menu on right click", async ({ page }) => {
  await openDemoService(page);

  const actionsButton = page.getByRole("button", { name: /ações para|actions for/i }).first();
  const row = actionsButton.locator("xpath=ancestor::div[contains(@class,'group')][1]");
  await row.click({ button: "right" });
  const menu = page.getByRole("menu", { name: /ações para|actions for/i });
  await expect(menu).toBeVisible();
  await expect(
    menu.getByRole("menuitem", { name: /abrir detalhes do item|open item details/i }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
});

test("New planner adds an item, reorders it and toggles the library pane", async ({ page }) => {
  await openDemoService(page);

  await page.getByRole("button", { name: /adicionar item|add item/i }).click();
  const menu = page.getByRole("menu", { name: /adicionar item|add item/i });
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: /personalizado|custom/i }).click();

  const inspector = page.getByRole("complementary", {
    name: /detalhes do item|item details/i,
  });
  await expect(inspector).toBeVisible();
  await inspector.getByLabel(/^(título|title)$/i).fill("Planner smoke item");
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

test("New planner closes the drawer after saving a newly created item and keeps context", async ({
  page,
}) => {
  await openDemoService(page);

  await page.getByRole("button", { name: /adicionar item|add item/i }).click();
  await page.getByRole("menuitem", { name: /personalizado|custom/i }).click();

  const inspector = page.getByRole("complementary", {
    name: /detalhes do item|item details/i,
  });
  await expect(inspector).toBeVisible();

  const titleInput = inspector.getByLabel(/^(título|title)$/i);
  await titleInput.fill("   ");
  await inspector.getByRole("button", { name: /concluir|listo|done/i }).click();

  await expect(inspector).toBeVisible();
  await expect(inspector.getByRole("alert")).toContainText(/título|title/i);
  await expect(titleInput).toHaveValue("   ");

  await titleInput.fill("Opening Prayer");
  await inspector.getByRole("button", { name: /concluir|listo|done/i }).click();
  await expect(inspector).toBeHidden();

  const firstCreatedRow = page.locator("[data-element-select]", { hasText: "Opening Prayer" });
  await expect(firstCreatedRow).toBeVisible();
  await expect(firstCreatedRow).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: /adicionar item|add item/i }).click();
  await page.getByRole("menuitem", { name: /boas-vindas|bienvenida|welcome/i }).click();
  await expect(inspector).toBeVisible();

  await inspector.getByLabel(/^(título|title)$/i).fill("Warm Welcome");
  await inspector.getByRole("button", { name: /concluir|listo|done/i }).click();
  await expect(inspector).toBeHidden();

  const secondCreatedRow = page.locator("[data-element-select]", { hasText: "Warm Welcome" });
  await expect(secondCreatedRow).toBeVisible();
  await expect(secondCreatedRow).toHaveAttribute("aria-pressed", "true");
});

test("New planner closes the created-item drawer on tablet viewports", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await openDemoService(page);

  await page.getByRole("button", { name: /adicionar item|add item/i }).click();
  await page.getByRole("menuitem", { name: /personalizado|custom/i }).click();

  const inspector = page.getByRole("complementary", {
    name: /detalhes do item|item details/i,
  });
  await expect(inspector).toBeVisible();

  await inspector.getByLabel(/^(título|title)$/i).fill("Tablet service item");
  await inspector.getByRole("button", { name: /concluir|listo|done/i }).click();
  await expect(inspector).toBeHidden();

  const createdRow = page.locator("[data-element-select]", { hasText: "Tablet service item" });
  await expect(createdRow).toBeVisible();
  await expect(createdRow).toHaveAttribute("aria-pressed", "true");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    ),
  ).toBe(false);
});

test("New planner hides service item assignees while the feature flag is off", async ({ page }) => {
  await openDemoService(page);

  const actionsButton = page.getByRole("button", { name: /ações para|actions for/i }).first();
  await actionsButton.click();
  await page.getByRole("menuitem", { name: /abrir detalhes do item|open item details/i }).click();

  const inspector = page.getByRole("complementary", {
    name: /detalhes do item|item details/i,
  });
  await expect(inspector).toBeVisible();
  await expect(inspector.getByText(/^(pessoas atribuídas|assigned people)$/i)).toHaveCount(0);
  await expect(
    inspector.getByText(
      /ainda não há ninguém atribuído a este item|no one is assigned to this item yet/i,
    ),
  ).toHaveCount(0);

  await inspector.getByRole("button", { name: /^(editar|edit)$/i }).click();
  await expect(inspector.getByLabel(/pessoas atribuídas|assigned people/i)).toHaveCount(0);
});
