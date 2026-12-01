// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test, type Page } from "@playwright/test";

const PENDING_INVITATION = {
  id: "inv-1",
  organizationId: "org-2",
  organizationName: "Hope Church",
  email: "test@example.com",
  role: "org.member,music.editor",
  status: "pending",
  expiresAt: "2027-01-01T12:00:00.000Z",
  createdAt: "2026-11-30T12:00:00.000Z",
};

const STUDIO_APP = {
  id: "studio",
  name: "Studio",
  shortName: "Studio",
  homeUrl: "http://127.0.0.1:5173",
  status: "live",
  accessible: true,
};

async function mockSignedInAccount(
  page: Page,
  options: { apps?: Array<typeof STUDIO_APP> } = {},
) {
  const apps = options.apps ?? [STUDIO_APP];
  await page.addInitScript(() => {
    localStorage.setItem(
      "hosanna.personal_settings",
      JSON.stringify({ theme: "light", language: "en", apps: {} }),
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

  await page.route("**/api/auth/organization/list-user-invitations**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([PENDING_INVITATION]),
    }),
  );

  await page.route("**/api/auth/organization/accept-invitation**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ organization: { id: "org-2", slug: "hope" } }),
    }),
  );

  await page.route("**/api/auth/organization/reject-invitation**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({}),
    }),
  );

  await page.route("**/api/suite/apps**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ apps }),
    }),
  );

  await page.route("**/api/notifications**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [], unreadCount: 0 }),
    }),
  );
}

test.describe("Auth pending workspace invitations", () => {
  test("shows pending invitations on Home", async ({ page }) => {
    await mockSignedInAccount(page);
    await page.goto("/home");

    const panel = page.getByRole("region", { name: "Workspace invitations" });
    await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Hope Church")).toBeVisible();
  });

  test("keeps invitations visible when the app catalog fails", async ({ page }) => {
    await mockSignedInAccount(page, { apps: [] });
    await page.goto("/home");

    await expect(page.getByText("Could not load applications.")).toBeVisible();
    const panel = page.getByRole("region", { name: "Workspace invitations" });
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Hope Church")).toBeVisible();
  });

  test("shows pending invitations on Account and accepts one", async ({ page }) => {
    await mockSignedInAccount(page);
    await page.goto("/account");

    await expect(page.getByRole("heading", { name: "Account", exact: true })).toBeVisible();
    await page.getByRole("tab", { name: /Invitations/ }).click();

    const panel = page.getByRole("region", { name: "Workspace invitations" });
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Hope Church")).toBeVisible();

    await page.getByRole("button", { name: /^Accept$/ }).click();

    await expect(panel.getByRole("status")).toHaveText("Invitation to Hope Church accepted.");
    await expect(
      panel.getByRole("heading", { name: "No pending invitations", exact: true }),
    ).toBeVisible();
    await expect(panel.getByText("Hope Church")).toHaveCount(0);
  });

  test("declines an invitation from Account", async ({ page }) => {
    await mockSignedInAccount(page);
    await page.goto("/account");
    await page.getByRole("tab", { name: /Invitations/ }).click();

    const panel = page.getByRole("region", { name: "Workspace invitations" });
    await page.getByRole("button", { name: /^Decline$/ }).click();

    await expect(panel.getByRole("status")).toHaveText("Invitation to Hope Church declined.");
    await expect(panel.getByText("Hope Church")).toHaveCount(0);
  });
});
