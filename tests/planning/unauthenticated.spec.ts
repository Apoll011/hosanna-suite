import { expect, test } from "@playwright/test";

import { isAuthAppUrl, isPlanningUrl } from "../helpers/urls";

test.describe("Planning unauthenticated", () => {
  test("home redirects to auth login with a Planning return URL", async ({ page }) => {
    await page.goto("/");
    await page.waitForURL((url) => !isPlanningUrl(url) && isAuthAppUrl(url), {
      timeout: 30_000,
    });

    const authUrl = new URL(page.url());
    expect(authUrl.pathname).toBe("/login");
    expect(authUrl.searchParams.get("returnUrl")).toBe(
      `${process.env.PLAYWRIGHT_PLANNING_URL ?? "http://127.0.0.1:5175"}/`,
    );
  });

  test("deep links preserve the route and query through authentication", async ({ page }) => {
    await page.goto("/sample-org/events?view=week");
    await page.waitForURL((url) => !isPlanningUrl(url) && isAuthAppUrl(url), {
      timeout: 30_000,
    });

    const authUrl = new URL(page.url());
    expect(authUrl.pathname).toBe("/login");
    expect(authUrl.searchParams.get("returnUrl")).toBe(
      `${process.env.PLAYWRIGHT_PLANNING_URL ?? "http://127.0.0.1:5175"}/sample-org/events?view=week`,
    );
  });
});
