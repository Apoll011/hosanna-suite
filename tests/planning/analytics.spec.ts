import { expect, test } from "@playwright/test";

import { STUDIO_URL } from "../helpers/urls";

test("Analytics header removes title, aligns tabs and period selector, resolves person names, and links songs to Studio", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/demo");
  await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30_000 });

  await page.goto("/hosanna-demo/analytics");
  await expect(page.getByRole("tab").first()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /^(analytics|análises|analíticas)$/i }),
  ).toHaveCount(0);

  const tablist = page.getByRole("tablist");
  const rangeCombobox = page.getByRole("combobox", {
    name: /analytics period|período das análises|periodo de las analíticas/i,
  });
  await expect(tablist).toBeVisible();
  await expect(rangeCombobox).toBeVisible();

  const [tablistBox, rangeBox] = await Promise.all([
    tablist.boundingBox(),
    rangeCombobox.boundingBox(),
  ]);
  if (!tablistBox || !rangeBox) {
    throw new Error("Analytics tabs and period selector must have measurable bounds");
  }
  expect(Math.abs(tablistBox.y - rangeBox.y)).toBeLessThan(tablistBox.height);
  expect(rangeBox.x).toBeGreaterThanOrEqual(tablistBox.x + tablistBox.width - 1);

  await rangeCombobox.click();
  const last30Option = page.getByRole("option", { name: /30 days|30 dias|30 días/i }).first();
  await expect(last30Option).toBeVisible();
  await last30Option.click();
  await expect(page).toHaveURL(/range=last30/);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    ),
  ).toBe(false);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("tab", { name: /participation|participação|participación/i }).click();
  const byPersonHeading = page.getByRole("heading", {
    name: /by person|por pessoa|por persona/i,
  });
  await expect(byPersonHeading).toBeVisible();
  const byPersonCard = byPersonHeading.locator("xpath=ancestor::div[contains(@class,'surface')]");
  await expect(byPersonCard).toContainText(/Maria Santos|João Silva|Ana Beatriz|Demo User/);
  await expect(byPersonCard).not.toContainText(/demo-member-/);

  await page.getByRole("tab", { name: /setlist/i }).click();
  const songLinks = page.locator('a[href*="/demo?keep=1"]');
  await expect(songLinks.first()).toBeVisible();
  const firstHref = await songLinks.first().getAttribute("href");
  if (!firstHref) {
    throw new Error("Expected setlist song link to have an href");
  }
  const parsedHref = new URL(firstHref);
  expect(parsedHref.origin).toBe(new URL(STUDIO_URL).origin);
  expect(parsedHref.pathname).toBe("/demo");
  expect(parsedHref.searchParams.get("keep")).toBe("1");
  const redirectPath = parsedHref.searchParams.get("redirect");
  expect(redirectPath).toMatch(/^\/hosanna-demo\/songs\/demo-song-/);

  await songLinks.first().click();
  await page.waitForURL(new RegExp(`^${STUDIO_URL}/hosanna-demo/songs/demo-song-`), {
    timeout: 30_000,
  });
});
