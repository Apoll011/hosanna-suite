// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

test.describe("Personal calendar", () => {
  test.describe.configure({ timeout: 120_000 });

  test("shows only the member's assignments and opens event details", async ({ page }) => {
    const today = dateKey(new Date());
    const events = [
      {
        id: "event-1",
        date: today,
        time: "10:00",
        durationMinutes: 90,
        title: "Sunday Service",
        type: "Culto Dominical",
        location: "Main hall",
        notes: "Meet the team 20 minutes before the start.",
        color: "blue",
        reminder: { enabled: false, label: "" },
        linkedServiceId: null,
        responsibilities: [
          {
            id: "resp-1",
            definitionId: "def-1",
            assignees: [{ type: "member", memberId: "mem-1" }],
            source: "manual",
            status: "accepted",
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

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
          members: [{ id: "mem-1", userId: "user-1", role: "org.member" }],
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
          session: { id: "sess-1", userId: "user-1", activeOrganizationId: "org-1" },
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
          metadata: {
            settings: {
              general: { locale: "en-US", timezone: "Europe/Lisbon", weekStartsOn: 0 },
            },
          },
          members: [{ id: "mem-1", userId: "user-1", role: "org.member" }],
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

    await page.route(/\/api\/agenda-events\/mine(\?|$)/, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ memberId: "mem-1", events }),
      }),
    );

    await page.route(/\/api\/responsibilities(\?|$)/, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          responsibilities: [{ id: "def-1", label: "Worship leader" }],
        }),
      }),
    );

    await page.route("**/api/availability/settings", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          memberId: "mem-1",
          conflictBehavior: "warn",
          conflictNotifications: true,
        }),
      }),
    );

    await page.route(/\/api\/availability(\?|$)/, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ blockouts: [] }),
      }),
    );

    await page.route(/\/api\/agenda-events(\?|$)/, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([]),
      }),
    );

    await page.route(/\/api\/assignment-requests(\?|$)/, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            eventId: "event-1",
            eventTitle: "Sunday Service",
            eventDate: today,
            eventTime: "10:00",
            serviceId: null,
            serviceName: null,
            responsibilityId: "resp-1",
            responsibilityName: "Worship leader",
            responseStatus: "pending",
            responseAt: null,
            createdAt: new Date().toISOString(),
            assignedByUserId: "user-2",
            assignedByName: "Planner",
          },
        ]),
      }),
    );

    let subscription: {
      id: string;
      url: string;
      createdAt: string;
      updatedAt: string;
    } | null = null;

    await page.route(/\/api\/calendar\/subscription(\?|$)/, (route) => {
      if (route.request().method() === "POST") {
        subscription = {
          id: "sub-1",
          url: "https://api.example.test/api/calendar/subscriptions/token-value.ics",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ subscription }),
      });
    });

    await page.goto("/account/calendar");

    await expect(page.getByRole("heading", { name: "My calendar" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Calendar" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Assignment requests" })).toHaveCount(0);
    await expect(page.getByRole("tab")).toHaveText([
      "Schedule",
      "Assignment requests",
      "Availability",
      "Subscribe",
    ]);
    await expect(page.getByRole("button", { name: "Refresh" })).toBeVisible();

    const eventBadge = page
      .locator('[role="button"]')
      .filter({ hasText: "Sunday Service" })
      .first();
    await expect(eventBadge).toBeVisible();
    await eventBadge.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("10:00")).toBeVisible();
    await expect(dialog.getByText("11:30")).toBeVisible();
    await expect(dialog.getByText("Main hall")).toBeVisible();
    await expect(dialog.getByText("Worship leader")).toBeVisible();
    await expect(dialog.getByText("Meet the team 20 minutes before the start.")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await page.getByRole("tab", { name: "Assignment requests" }).click();
    await expect(
      page.getByRole("heading", { name: "Assignment requests", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Awaiting your response" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Worship leader" })).toBeVisible();

    await page.getByRole("tab", { name: "Availability" }).click();
    await expect(page.getByRole("heading", { name: "Availability", exact: true })).toBeVisible();
    await expect(page.getByText("No unavailable periods yet.")).toBeVisible();

    await page.getByRole("tab", { name: "Subscribe" }).click();
    await expect(
      page.getByRole("heading", { name: "Keep your schedule in your own calendar" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Generate subscription link" }).click();
    await expect(
      page.getByText("https://api.example.test/api/calendar/subscriptions/token-value.ics"),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Generate new link" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Disable subscription" })).toBeVisible();
  });
});
