import { expect, test, type Page } from "@playwright/test";

function eventsNav(page: Page) {
  return page
    .getByTestId("planning-sidebar")
    .getByRole("button", { name: /^(eventos|events)(,|$)/i });
}

function eventsToggle(page: Page) {
  return page.getByRole("checkbox", {
    name: /show events in the sidebar|mostrar eventos na barra lateral|mostrar eventos en la barra lateral/i,
  });
}

test("Planning hides and restores the Events sidebar entry", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });
  await expect(eventsNav(page)).toBeVisible();

  await page.goto("/hosanna-demo/settings");
  await expect(eventsToggle(page)).toBeChecked();
  await eventsToggle(page).uncheck();
  await expect(eventsNav(page)).toHaveCount(0);

  await page.reload();
  await expect(page.getByTestId("planning-sidebar")).toBeVisible();
  await expect(eventsToggle(page)).not.toBeChecked();
  await expect(eventsNav(page)).toHaveCount(0);

  await page.goto("/hosanna-demo/calendar");
  await expect(page.getByText("Sunday Service").first()).toBeVisible();

  await page.goto("/hosanna-demo/settings");
  await eventsToggle(page).check();
  await expect(eventsNav(page)).toBeVisible();
});
