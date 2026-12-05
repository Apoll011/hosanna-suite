import { expect, test } from "@playwright/test";

test("event type settings can add a type and services expose their default selector", async ({
  page,
}) => {
  const eventType = "Community gathering";
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await page.goto("/hosanna-demo/settings?tab=eventTypes");
  await page.getByLabel(/new event type|novo tipo de evento|nuevo tipo de evento/i).fill(eventType);
  await page.getByRole("button", { name: /add type|adicionar tipo|añadir tipo/i }).click();
  await expect(page.getByText(eventType)).toBeVisible();

  await page.getByRole("tab", { name: /services|cultos/i }).click();
  await page
    .getByRole("combobox", {
      name: /default event type for services|tipo de evento predefinido para cultos|tipo de evento predeterminado para servicios/i,
    })
    .click();
  await expect(page.getByRole("option")).toHaveCount(6);
});
