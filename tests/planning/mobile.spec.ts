import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function openDemoService(page: import("@playwright/test").Page) {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  const menuButton = page.getByRole("button", { name: /^menu principal$|^main menu$/i });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    await page.waitForTimeout(300);
  }

  await page.getByRole("button", { name: /cultos|services/i }).click();
  await page.waitForURL("**/hosanna-demo/services");
  await page.locator('[data-item-type="service"]').first().getByRole("button").first().click();
  await page.waitForURL(/\/hosanna-demo\/services\/[^/]+$/);
}

test("Phone workspace header prioritizes actions and browser back follows route history", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await expect(page.getByRole("button", { name: /menu principal|main menu/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /more actions|mais ações/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(voltar|back)$/i })).toBeHidden();
  await page.getByRole("button", { name: /more actions|mais ações/i }).click();
  await expect(
    page
      .getByRole("menu")
      .getByRole("button", { name: /inbox de notificações|notification inbox/i }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("menu")
      .getByRole("button", { name: /abrir seletor de aplicações|open app switcher/i }),
  ).toBeVisible();

  await page.getByRole("button", { name: /menu principal|main menu/i }).click();
  await page.waitForTimeout(200);
  await page.getByRole("button", { name: /cultos|services/i }).click();
  await page.waitForURL("**/hosanna-demo/services");
  await page.goBack();
  await page.waitForURL("**/hosanna-demo/calendar");
});

test("Service planner switches between order and library on phone", async ({ page }) => {
  await openDemoService(page);

  const serviceTab = page.getByRole("tab", { name: /culto|service/i });
  await expect(serviceTab).toHaveAttribute("aria-selected", "true");
  await expect(serviceTab).toHaveClass(/bg-m3-primary\/8/);

  const panes = page.getByRole("group", { name: /biblioteca|library/i });
  const orderTab = panes.getByRole("button").first();
  const libraryTab = panes.getByRole("button").nth(1);

  await expect(orderTab).toHaveAttribute("aria-pressed", "true");
  const tabBox = await libraryTab.boundingBox();
  expect(tabBox?.height ?? 0).toBeGreaterThanOrEqual(40);

  await libraryTab.click();
  await expect(page.getByPlaceholder(/pesquisar|search/i)).toBeVisible();
  await expect(libraryTab).toHaveAttribute("aria-pressed", "true");

  await orderTab.click();
  await expect(page.getByRole("button", { name: /adicionar item|add item/i })).toBeVisible();
  await expect(orderTab).toHaveAttribute("aria-pressed", "true");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("Service planner closes the created-item drawer on phone and returns to order", async ({
  page,
}) => {
  await openDemoService(page);

  await page.getByRole("button", { name: /adicionar item|add item/i }).click();
  await page.getByRole("menuitem", { name: /personalizado|custom/i }).click();

  const inspector = page.getByRole("complementary", {
    name: /detalhes do item|item details/i,
  });
  await expect(inspector).toBeVisible();

  await inspector.getByLabel(/^(título|title)$/i).fill("Mobile service item");
  await inspector.getByRole("button", { name: /concluir|listo|done/i }).click();
  await expect(inspector).toBeHidden();

  const createdRow = page.locator("[data-element-select]", { hasText: "Mobile service item" });
  await expect(createdRow).toBeVisible();
  await expect(createdRow).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /adicionar item|add item/i })).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("Leader mode keeps the order available and focuses the current item", async ({ page }) => {
  await openDemoService(page);

  await page
    .getByRole("button", { name: /enter leader view|entrar (en|no) modo de líder/i })
    .click();

  await expect(page).toHaveURL(/leader=1/);
  await expect(page.getByTestId("planning-sidebar")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /exit leader mode|sair do modo de líder/i }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /previous|anterior/i })).toBeDisabled();
  await expect(page.getByRole("button", { name: /next|seguinte/i })).toBeEnabled();

  const openOrder = page.getByRole("button", {
    name: /open service order|abrir a ordem do culto/i,
  });
  await openOrder.click();
  const order = page.getByRole("navigation", { name: /service order|ordem do culto/i });
  await expect(order).toBeVisible();
  await expect(order.getByRole("button").first()).toBeVisible();
  await order.getByRole("button").first().click();
  await expect(order).toBeHidden();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: /exit leader mode|sair do modo de líder/i }).click();
  await expect(page).not.toHaveURL(/leader=1/);
});

test("Leader mode remains exitable and shows an empty state when a service has no items", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await page.getByRole("button", { name: /^(create|criar)$/i }).click();
  await page
    .getByRole("menu", { name: /create new|criar novo/i })
    .getByRole("menuitem", { name: /new service plan|novo plano de culto/i })
    .click();

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/service title|título do culto/i).fill("Empty Leader Service");
  await dialog.getByRole("button", { name: /save|guardar|salvar/i }).click();
  await page.waitForURL(/\/hosanna-demo\/services\/[^/]+$/);

  await page
    .getByRole("button", { name: /enter leader view|entrar (en|no) modo de líder/i })
    .click();
  await expect(page).toHaveURL(/leader=1/);

  const emptyHeading = page.getByRole("heading", {
    name: /this service has no items yet|este culto ainda não tem momentos|este culto aún no tiene momentos/i,
  });
  await expect(emptyHeading).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);

  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(
      page.getByRole("button", {
        name: /exit leader mode|sair do modo de líder|salir del modo de líder/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: /back to service plan|voltar ao plano do culto|volver al plan del culto/i,
      }),
    ).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  }

  await page.getByRole("button", { name: /team notes|notas da equipa|notas del equipo/i }).click();
  await expect(
    page.getByRole("button", { name: /whole service|todo o culto|todo el servicio/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: /close notes|fechar notas|cerrar notas/i }).click();

  await page
    .getByRole("button", {
      name: /back to service plan|voltar ao plano do culto|volver al plan del culto/i,
    })
    .click();
  await expect(page).not.toHaveURL(/leader=1/);
  await expect(page.getByRole("heading", { name: /ordem do culto|service order/i })).toBeVisible();

  await page
    .getByRole("button", { name: /enter leader view|entrar (en|no) modo de líder/i })
    .click();
  await expect(page).toHaveURL(/leader=1/);
  await page
    .getByRole("button", {
      name: /exit leader mode|sair do modo de líder|salir del modo de líder/i,
    })
    .click();
  await expect(page).not.toHaveURL(/leader=1/);
  await expect(page.getByRole("heading", { name: /ordem do culto|service order/i })).toBeVisible();
});

test("Leader order rail collapses on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await openDemoService(page);
  await page
    .getByRole("button", { name: /enter leader view|entrar (en|no) modo de líder/i })
    .click();

  const rail = page.getByRole("navigation", { name: /service order|ordem do culto/i });
  const initialWidth = (await rail.boundingBox())?.width;
  await page
    .getByRole("button", { name: /collapse service order|recolher a ordem do culto/i })
    .click();
  await expect(
    page.getByRole("button", { name: /expand service order|expandir a ordem do culto/i }),
  ).toBeVisible();
  await expect.poll(async () => (await rail.boundingBox())?.width ?? Infinity).toBeLessThan(80);
  const collapsedWidth = (await rail.boundingBox())?.width;

  expect(initialWidth).toBeGreaterThan(200);
  expect(collapsedWidth).toBeLessThan(80);
});

test("Leader mode opens the service view from another service tab", async ({ page }) => {
  await openDemoService(page);
  await page.getByRole("tab", { name: /responsibilities|responsabilidades/i }).click();
  await expect(page).toHaveURL(/tab=responsibilities/);

  await page
    .getByRole("button", { name: /enter leader view|entrar (en|no) modo de líder/i })
    .click();

  await expect(page).toHaveURL(/leader=1/);
  await expect(page).not.toHaveURL(/tab=responsibilities/);
  await expect(
    page.getByRole("button", { name: /exit leader mode|sair do modo de líder/i }),
  ).toBeVisible();
});

test("Service header actions stay compact from 320 to 430 pixels", async ({ page }) => {
  await openDemoService(page);

  const backToDraft = page.getByRole("button", { name: /back to draft|rascunho/i });
  const print = page.getByRole("button", { name: /print|imprimir/i });
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(backToDraft).toBeVisible();
    await expect(print).toBeVisible();
    const [draftBox, printBox] = await Promise.all([
      backToDraft.boundingBox(),
      print.boundingBox(),
    ]);
    if (!draftBox || !printBox) throw new Error("Service actions should have measurable bounds");
    expect(draftBox.height).toBe(32);
    expect(printBox.height).toBe(32);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      ),
    ).toBe(false);
  }
});

test("Event responsibility tab remains usable at narrow phone widths", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });
  await page.getByRole("button", { name: /menu principal|main menu/i }).click();
  await page
    .getByTestId("planning-sidebar")
    .getByRole("button", { name: /^eventos,|^events,/i })
    .click();
  await page.waitForURL("**/hosanna-demo/events");
  await page.getByRole("button", { name: /abrir Band Rehearsal/i }).click();
  await page.waitForURL(/\/hosanna-demo\/events\/[^/]+$/);

  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 740 });
    const responsibilitiesTab = page.getByRole("tab", {
      name: /responsabilidades|responsibilities/i,
    });
    await expect(responsibilitiesTab).toBeVisible();
    await responsibilitiesTab.click();
    await expect(responsibilitiesTab).toHaveAttribute("aria-selected", "true");
    await expect(
      page.getByRole("button", { name: /adicionar responsabilidade|add responsibility/i }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      ),
    ).toBe(false);
  }
});
