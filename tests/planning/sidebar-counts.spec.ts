import { expect, test } from "@playwright/test";

function readCount(label: string | null): number {
  const match = label?.match(/(\d+)/);
  if (!match) throw new Error(`No count in "${label ?? ""}"`);
  return Number(match[1]);
}

function localDateOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

test("Planning sidebar shows counts for data-backed navigation items", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  const sidebar = page.getByTestId("planning-sidebar");
  await expect(
    sidebar.getByRole("button", { name: /^Calendar, \d+ events? this month$/i }),
  ).toBeVisible();
  await expect(
    sidebar.getByRole("button", { name: /^Events, \d+ upcoming events?$/i }),
  ).toBeVisible();
  await expect(sidebar.getByRole("button", { name: /^Services, \d+ services?$/i })).toBeVisible();
  await expect(
    sidebar.getByRole("button", { name: /^(Trash|Lixo), \d+ (deleted items?|itens? apagados?)$/i }),
  ).toBeVisible();
});

test("Planning sidebar counts refresh after an event is created and deleted", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  const sidebar = page.getByTestId("planning-sidebar");
  const eventsNav = sidebar.getByRole("button", { name: /^Events, \d+ upcoming events?$/i });
  const trashNav = sidebar.getByRole("button", { name: /^(Trash|Lixo), \d+ /i });

  const upcomingBefore = readCount(await eventsNav.getAttribute("aria-label"));
  const trashBefore = readCount(await trashNav.getAttribute("aria-label"));

  await eventsNav.click();
  await page.waitForURL("**/hosanna-demo/events");

  await page.getByRole("button", { name: /new event/i }).click();
  const createDialog = page.getByRole("dialog");
  await createDialog.getByLabel("Title").fill("Sidebar count QA");
  await createDialog.getByLabel("Date").fill(localDateOffset(1));
  await createDialog.getByLabel("Start Time").fill("12:00");
  await createDialog.getByRole("button", { name: /create event/i }).click();

  await expect(eventsNav).toHaveAccessibleName(
    new RegExp(`^Events, ${upcomingBefore + 1} upcoming events?$`, "i"),
  );

  await page.getByRole("button", { name: /edit event/i }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /delete event/i })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /delete event/i })
    .click();

  await expect(eventsNav).toHaveAccessibleName(
    new RegExp(`^Events, ${upcomingBefore} upcoming events?$`, "i"),
  );
  await expect(trashNav).toHaveAccessibleName(
    new RegExp(`\\d+ (deleted items?|itens? apagados?)$`, "i"),
  );
  await expect(trashNav).toHaveAccessibleName(
    new RegExp(`^(Trash|Lixo), ${trashBefore + 1} `, "i"),
  );
});
