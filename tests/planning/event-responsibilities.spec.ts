import { expect, test } from "@playwright/test";

async function openDemoEvent(page: import("@playwright/test").Page) {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });
  await page.getByRole("button", { name: /^eventos,|^events,/i }).click();
  await page.waitForURL("**/hosanna-demo/events");
  await page.getByRole("button", { name: /abrir Band Rehearsal/i }).click();
  await page.waitForURL(/\/hosanna-demo\/events\/[^/]+$/);
}

test("Event responsibilities own notifications and expose per-person status", async ({ page }) => {
  await openDemoEvent(page);
  await page.getByRole("tab", { name: /responsabilidades|responsibilities/i }).click();

  await expect(page.getByText(/^notificações$|^notifications$/i)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /notificar atribuições|notify assignments/i }),
  ).toBeVisible();

  await expect(page.getByRole("button", { name: /abrir em eventos|open in events/i })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: /^(detalhes|details)$/i })).toHaveCount(0);

  await page
    .getByRole("button", {
      name: /ver estado da atribuição|view assignment status/i,
    })
    .first()
    .click();

  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText(/pessoas atribuídas|assigned people/i)).toBeVisible();
  await expect(drawer.getByRole("listitem").first()).toBeVisible();
  await expect(
    drawer.getByText(/aceite|accepted|recusada|declined|a aguardar resposta|awaiting response/i),
  ).toBeVisible();
});
