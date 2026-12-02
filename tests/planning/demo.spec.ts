import { expect, test } from "@playwright/test";

test("Planning demo opens its shared seeded calendar", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await expect(page.getByTestId("planning-sidebar")).toBeVisible();
  await expect(page.getByRole("button", { name: /calend.rio|calendar/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /eventos|events/i })).toBeVisible();

  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("combobox").fill("agenda");
  await page.getByRole("option", { name: /eventos|events/i }).first().click();
  await page.waitForURL("**/hosanna-demo/events");

  await page.getByRole("button", { name: /paleta de comandos|command palette/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("combobox").fill("new event");
  await page.getByRole("option", { name: /evento|event/i }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
