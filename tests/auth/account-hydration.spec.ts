// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

test.describe("Auth account hydration with returnUrl", () => {
  test("hydrates /account?returnUrl= with cached org and non-default locale without React #418", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => {
      errors.push(err.message);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.addInitScript(() => {
      localStorage.setItem(
        "hosanna.personal_settings",
        JSON.stringify({ theme: "dark", language: "en", apps: {} }),
      );
      localStorage.setItem(
        "hosanna.auth.cached_user",
        JSON.stringify({
          id: "user-1",
          name: "Test User",
          email: "test@example.com",
          emailVerified: true,
        }),
      );
      localStorage.setItem(
        "hosanna.auth.cached_active_org",
        JSON.stringify({
          id: "org-1",
          name: "Grace Church",
          slug: "grace",
          members: [{ id: "mem-1", userId: "user-1", role: "owner" }],
        }),
      );
      localStorage.setItem(
        "hosanna.auth.cached_org_list",
        JSON.stringify([{ id: "org-1", name: "Grace Church", slug: "grace" }]),
      );
    });

    await page.route("**/api/auth/get-session", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          session: { id: "sess-1", userId: "user-1" },
          user: {
            id: "user-1",
            name: "Test User",
            email: "test@example.com",
            emailVerified: true,
          },
        }),
      }),
    );

    await page.route("**/api/auth/organization/list**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([{ id: "org-1", name: "Grace Church", slug: "grace" }]),
      }),
    );

    await page.route("**/api/auth/organization/get-full-organization**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "org-1",
          name: "Grace Church",
          slug: "grace",
          members: [{ id: "mem-1", userId: "user-1", role: "owner" }],
        }),
      }),
    );

    await page.route("**/api/suite/apps**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ apps: [] }),
      }),
    );

    await page.route("**/api/notifications**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [], unreadCount: 0 }),
      }),
    );

    await page.goto("/account?returnUrl=https%3A%2F%2Fstudio.hosanna.live%2Fgrace");

    await expect(page.getByRole("heading", { name: "Account", exact: true })).toBeVisible();
    await expect(
      page.locator('header a[href="https://studio.hosanna.live/grace"]'),
    ).toBeVisible();
    await expect(page.getByText("Grace Church").locator("visible=true").first()).toBeVisible();

    const hydrationErrors = errors.filter((msg) =>
      /418|423|425|hydration|did not match|parentNode/i.test(msg),
    );
    expect(hydrationErrors).toEqual([]);
  });
});
