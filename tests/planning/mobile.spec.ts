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

test("Service reading mode keeps the order compact and the current item usable", async ({
  page,
}) => {
  await openDemoService(page);

  const modeGroup = page.getByRole("group", { name: /vista de leitura|reading view/i });
  await modeGroup.getByRole("button", { name: /vista de leitura|reading view/i }).click();

  const order = page.getByRole("listbox", { name: /ordem do culto|service order/i });
  await expect(order).toBeVisible();
  const orderBox = await order.boundingBox();
  expect(orderBox?.height ?? Infinity).toBeLessThanOrEqual(72);
  await expect(page.getByText(/now|agora/i)).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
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
