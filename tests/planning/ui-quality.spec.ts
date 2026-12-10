import { expect, test } from "@playwright/test";

test("Planning service cards open with Enter and service notes have a label", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });
  await expect(page.getByTestId("planning-sidebar").getByText(/owner|propriet.rio/i)).toBeVisible();
  const titleMetrics = await page
    .getByTestId("planning-sidebar")
    .getByRole("heading", { name: "Hosanna Planning" })
    .evaluate((el) => {
      const style = window.getComputedStyle(el);
      const lineHeight = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize);
      return {
        height: el.getBoundingClientRect().height,
        lineHeight,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
      };
    });
  expect(titleMetrics.height).toBeLessThanOrEqual(titleMetrics.lineHeight * 1.35);
  expect(titleMetrics.scrollWidth).toBeLessThanOrEqual(titleMetrics.clientWidth);

  await page.goto("/hosanna-demo/services?create=1");
  const serviceForm = page.getByRole("dialog");
  await serviceForm
    .getByLabel(/service title|title of the service|título do culto/i)
    .fill("Keyboard QA Service");
  await serviceForm
    .getByLabel(/general planning notes|notas gerais de planeamento/i)
    .fill("Keyboard navigation check");
  await serviceForm.getByRole("button", { name: /save|guardar|salvar/i }).click();
  await page.waitForURL(/\/hosanna-demo\/services\/[^/]+$/);

  await page.goto("/hosanna-demo/services");
  const serviceCard = page.getByRole("button", { name: /Keyboard QA Service/ }).first();
  await serviceCard.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/hosanna-demo\/services\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "Keyboard QA Service" })).toBeVisible();
});

test("Planning event creation and editing complete from the Events page", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await page.getByRole("button", { name: /^(eventos|events)(,|$)/i }).click();
  await page.waitForURL("**/hosanna-demo/events");
  await page.getByRole("button", { name: /novo evento|new event/i }).click();

  const createDialog = page.getByRole("dialog");
  await createDialog.getByLabel(/título|title/i).fill("QA event");
  await createDialog.getByRole("button", { name: /create event|criar evento/i }).click();
  await expect(page.getByText("QA event").last()).toBeVisible();

  await page.getByRole("button", { name: /back to events|voltar aos eventos/i }).click();
  await page.waitForURL("**/hosanna-demo/events");
  await page.getByRole("tab", { name: /^todos$/i }).click();
  await expect(page.getByText("QA event").last()).toBeVisible();
  await page
    .getByRole("button", { name: /more actions.*QA event|mais ações.*QA event/i })
    .first()
    .click();
  await page.getByRole("menuitem", { name: /^edit( event)?$|^editar( evento)?$/i }).click();
  const editDialog = page.getByRole("dialog");
  await editDialog.getByLabel(/título|title/i).fill("Updated QA event");
  await editDialog.getByRole("button", { name: /save|salvar|guardar/i }).click();
  await expect(page.getByText("Updated QA event").last()).toBeVisible();
});

test("Planning services fit a narrow viewport without horizontal page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });
  await page
    .getByRole("button", { name: /menu principal|main menu/i })
    .first()
    .click();
  await page.getByRole("button", { name: /cultos|services/i }).click();
  await page.waitForURL("**/hosanna-demo/services");

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);
});

test("Planning calendar toolbar and views fit representative viewport sizes", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await expect(page.getByRole("button", { name: /add event|adicionar evento/i })).toBeVisible();

  const views = {
    day: /view by day|ver por dia/i,
    week: /view by week|ver por semana/i,
    month: /view by month|ver por m.s/i,
    year: /view by year|ver por ano/i,
    agenda: /view by agenda|ver por agenda/i,
  };

  for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const userSelect = page.getByRole("combobox", {
      name: /filter calendar by person|filtrar calendário por pessoa|filtrar calendario por persona/i,
    });
    const addEvent = page.getByRole("button", {
      name: /add event|adicionar evento|novo evento|new event/i,
    });
    const [userSelectBox, addEventBox] = await Promise.all([
      userSelect.boundingBox(),
      addEvent.boundingBox(),
    ]);

    if (!userSelectBox || !addEventBox) {
      throw new Error("Calendar toolbar actions should have measurable bounds");
    }
    expect(userSelectBox.height).toBe(addEventBox.height);

    for (const [viewName, view] of Object.entries(views)) {
      const control = page.getByRole("button", { name: view });
      if (width < 640 && viewName !== "month" && viewName !== "agenda") {
        await expect(control).toBeHidden();
        continue;
      }
      await expect(control).toBeVisible();
      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(hasHorizontalOverflow).toBe(false);
      await control.click();
    }
  }

  await page.setViewportSize({ width: 844, height: 390 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    ),
  ).toBe(false);
});

test("Availability calendar stays within phone and tablet viewports", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });
  await page
    .getByTestId("planning-sidebar")
    .getByRole("button", { name: /disponibilidade|availability/i })
    .click();
  await page.waitForURL("**/hosanna-demo/availability");

  for (const viewport of [
    { width: 320, height: 740 },
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(
      page.getByRole("heading", { name: /^(disponibilidade|availability)$/i }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: /todos os membros|all members/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: /selecionar membro|select a member/i }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^(hoje|today)$/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /mês anterior|previous month/i })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /mês seguinte|próximo mês|next month/i }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      ),
    ).toBe(false);
  }
});

test("Availability monthly calendar and members card align at desktop widths", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });
  await page
    .getByTestId("planning-sidebar")
    .getByRole("button", { name: /disponibilidade|availability/i })
    .click();
  await page.waitForURL("**/hosanna-demo/availability");
  await expect(page.getByRole("heading", { name: /todos os membros|all members/i })).toBeVisible();

  const bounds = await page.evaluate(() => {
    const calendar = document
      .querySelector(
        '[aria-label*="previous month" i], [aria-label*="mês anterior" i], [aria-label*="mes anterior" i]',
      )
      ?.closest(".rounded-2xl");
    const memberSelect = calendar?.querySelector('[role="combobox"]');
    const card = document.querySelector(".surface");
    const rect = (element: Element | null | undefined) => {
      if (!element) return null;
      const { top, bottom, height } = element.getBoundingClientRect();
      return { top, bottom, height };
    };
    return {
      calendar: rect(calendar),
      card: rect(card),
      memberSelectInsideCalendar: Boolean(memberSelect),
    };
  });

  if (!bounds.calendar || !bounds.card) {
    throw new Error("Availability calendar and members card should have measurable bounds");
  }
  expect(bounds.memberSelectInsideCalendar).toBe(true);
  expect(Math.abs(bounds.calendar.height - bounds.card.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(bounds.calendar.bottom - bounds.card.bottom)).toBeLessThanOrEqual(1);
});

test("Trash and Settings pages have no page title header", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await page.goto("/hosanna-demo/trash");
  await expect(page.getByRole("heading", { name: /^(lixeira|trash)$/i })).toHaveCount(0);

  await page.goto("/hosanna-demo/settings");
  await expect(page.getByRole("tab").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /^(definições|settings)$/i })).toHaveCount(0);
});

test("Application settings cards form a balanced grid on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });
  await page.goto("/hosanna-demo/settings");
  await expect(page.getByRole("tab").first()).toBeVisible();

  const cards = await page.evaluate(() =>
    [...document.querySelectorAll(".surface")].map((element) => {
      const { top, bottom, left, right, width, height } = element.getBoundingClientRect();
      return { top, bottom, left, right, width, height };
    }),
  );

  expect(cards).toHaveLength(3);
  const [navigation, calendar, serviceCreation] = cards;
  expect(Math.abs(navigation.top - calendar.top)).toBeLessThanOrEqual(1);
  expect(Math.abs(navigation.bottom - calendar.bottom)).toBeLessThanOrEqual(1);
  expect(Math.abs(serviceCreation.left - navigation.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(serviceCreation.right - calendar.right)).toBeLessThanOrEqual(1);
  expect(serviceCreation.top).toBeGreaterThanOrEqual(navigation.bottom);
});
