import { expect, test } from "@playwright/test";

test("Planning demo opens its shared seeded calendar", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await expect(page.getByTestId("planning-sidebar")).toBeVisible();
  await expect(page.getByRole("button", { name: /calend.rio|calendar/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(eventos|events)(,|$)/i })).toBeVisible();

  await expect(page.getByText("Sunday Service").first()).toBeVisible();

  await page.getByRole("button", { name: /cultos|services/i }).click();
  await page.waitForURL("**/hosanna-demo/services");
  await expect(page.locator('[data-item-type="service"]').first()).toBeVisible();
  expect(await page.locator('[data-item-type="service"]').count()).toBeGreaterThanOrEqual(3);

  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("combobox").fill("agenda");
  await page
    .getByRole("option", { name: /eventos|events/i })
    .first()
    .click();
  await page.waitForURL("**/hosanna-demo/events");

  await expect(page.locator('[data-item-type="event"]').first()).toBeVisible();
  const homeNav = page
    .getByTestId("planning-sidebar")
    .getByRole("button", { name: /home|início/i });
  await expect(homeNav).toBeVisible();
  await homeNav.click();
  await page.waitForURL("**/hosanna-demo/home");
  await page.goBack();
  await page.waitForURL("**/hosanna-demo/events");

  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("combobox").fill("new event");
  await page
    .getByRole("option", { name: /evento|event/i })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("Planning Trash lists the seeded soft-deleted records", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "language", { get: () => "pt-PT" });
    Object.defineProperty(navigator, "languages", { get: () => ["pt-PT"] });
  });
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await expect(page.getByRole("button", { name: "Lixo" })).toBeVisible();
  await page.getByRole("button", { name: "Lixo" }).click();
  await page.waitForURL("**/hosanna-demo/trash");
  await expect(page.getByRole("heading", { name: "Lixeira" })).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "Nome" })).toBeVisible();
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await expect(page.getByText("O lixo está vazio")).toHaveCount(0);
});

test("Planning keeps collapsed sidebar state and mounted layout across page transitions", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  const sidebar = page.getByTestId("planning-sidebar");
  await expect(sidebar).toBeVisible();
  await expect(sidebar).not.toHaveAttribute("data-collapsed", "true");

  await sidebar.evaluate((el) => {
    (window as Window & { __planningSidebarEl?: Element }).__planningSidebarEl = el;
  });

  await page.getByRole("button", { name: /recolher|collapse/i }).click();
  await expect(sidebar).toHaveAttribute("data-collapsed", "true");

  await page.getByRole("button", { name: /cultos|services/i }).click();
  await page.waitForURL("**/hosanna-demo/services");
  await expect(sidebar).toHaveAttribute("data-collapsed", "true");

  await page.getByRole("button", { name: /^(eventos|events)(,|$)/i }).click();
  await page.waitForURL("**/hosanna-demo/events");
  await expect(sidebar).toHaveAttribute("data-collapsed", "true");

  await page.goBack();
  await page.waitForURL("**/hosanna-demo/services");
  await expect(sidebar).toHaveAttribute("data-collapsed", "true");

  const stayedMounted = await sidebar.evaluate(
    (el) => (window as Window & { __planningSidebarEl?: Element }).__planningSidebarEl === el,
  );
  expect(stayedMounted).toBe(true);

  await page.reload();
  await page.waitForURL("**/hosanna-demo/services", { timeout: 30_000 });
  await expect(page.getByTestId("planning-sidebar")).toHaveAttribute("data-collapsed", "true");
});

test("Planning opens the calendar on the saved default view", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await page.goto("/hosanna-demo/settings");
  await page.getByRole("combobox", { name: /vista predefinida|default view/i }).click();
  await page.getByRole("option", { name: /^semana$|^week$/i }).click();

  await page.goto("/hosanna-demo/calendar");
  await expect(page.getByRole("button", { name: /ver por semana|view by week/i })).toHaveClass(
    /bg-m3-primary/,
  );
});

test("unknown Planning routes redirect to Home without appending the path", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await page.goto("/hosanna-demo/not-a-real-route");
  await expect(page).toHaveURL(/\/hosanna-demo\/home$/, { timeout: 30_000 });

  await page.waitForTimeout(500);
  expect(new URL(page.url()).pathname).toBe("/hosanna-demo/home");
  await expect(page.getByTestId("planning-sidebar")).toBeVisible();
});

test("Planning home offers presets and restores setup after removing every widget", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });
  await page.goto("/hosanna-demo/home");

  await expect(
    page.getByRole("heading", { name: /choose a starting dashboard|escolha um painel inicial/i }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /use this dashboard|usar este painel/i })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: /customize dashboard|personalizar painel/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: /customize dashboard|personalizar painel/i }).click();
  await expect(page.getByRole("button", { name: /add widget|adicionar widget/i })).toBeVisible();

  const removeButtons = page.getByRole("button", { name: /^(remove|remover) /i });
  const widgetCount = await removeButtons.count();
  expect(widgetCount).toBeGreaterThan(0);
  for (let removed = 0; removed < widgetCount; removed += 1) {
    await removeButtons.first().click();
    await expect(removeButtons).toHaveCount(widgetCount - removed - 1);
  }

  await expect(
    page.getByRole("heading", { name: /choose a starting dashboard|escolha um painel inicial/i }),
  ).toBeVisible();
});
