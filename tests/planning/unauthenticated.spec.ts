import { expect, test } from "@playwright/test";

import { PLANNING_AUTH_URL, PLANNING_URL } from "../helpers/urls";

test.describe("Planning unauthenticated", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${PLANNING_AUTH_URL}/api/auth/**`, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: "null",
      }),
    );
    await page.route(`${PLANNING_AUTH_URL}/login**`, (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<title>Auth sign in</title>",
      }),
    );
  });

  test("home redirects to auth login with a Planning return URL", async ({ page }) => {
    await page.goto("/");
    await page.waitForURL((url) => url.origin === new URL(PLANNING_AUTH_URL).origin, {
      timeout: 30_000,
    });

    const authUrl = new URL(page.url());
    expect(authUrl.pathname).toBe("/login");
    expect(authUrl.searchParams.get("returnUrl")).toBe(`${PLANNING_URL}/`);
  });

  test("deep links preserve the route and query through authentication", async ({ page }) => {
    await page.goto("/sample-org/events?view=week");
    await page.waitForURL((url) => url.origin === new URL(PLANNING_AUTH_URL).origin, {
      timeout: 30_000,
    });

    const authUrl = new URL(page.url());
    expect(authUrl.pathname).toBe("/login");
    expect(authUrl.searchParams.get("returnUrl")).toBe(
      `${PLANNING_URL}/sample-org/events?view=week`,
    );
  });
});
