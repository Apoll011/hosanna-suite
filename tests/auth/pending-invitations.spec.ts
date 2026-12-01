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

async function mockSignedInAccount(page: Page) {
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
}

test.describe("Auth pending workspace invitations", () => {
  test("shows pending invitations on Home", async ({ page }) => {
    await mockSignedInAccount(page);
    await page.goto("/home");

    await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Workspace invitations", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Hope Church")).toBeVisible();
  });

  test("shows pending invitations on Account and accepts one", async ({ page }) => {
    await mockSignedInAccount(page);
    await page.goto("/account");

    await expect(page.getByRole("heading", { name: "Account", exact: true })).toBeVisible();
    await page.getByRole("tab", { name: /Invitations/ }).click();

    await expect(
      page.getByRole("heading", { name: "Workspace invitations", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Hope Church")).toBeVisible();

    await page.getByRole("button", { name: /^Accept$/ }).click();

    await expect(page.getByText("Invitation to Hope Church accepted.")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "No pending invitations", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Hope Church")).toHaveCount(0);
  });

  test("declines an invitation from Account", async ({ page }) => {
    await mockSignedInAccount(page);
    await page.goto("/account");
    await page.getByRole("tab", { name: /Invitations/ }).click();

    await page.getByRole("button", { name: /^Decline$/ }).click();

    await expect(page.getByText("Invitation to Hope Church declined.")).toBeVisible();
    await expect(page.getByText("Hope Church")).toHaveCount(0);
  });
});
