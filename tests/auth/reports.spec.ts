// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from "@playwright/test";

const settings = {
  territory: "PT",
  timezone: "Europe/Lisbon",
  enabledCategories: ["church_copyright", "streaming"],
  ccliAccountReference: null,
  persisted: true,
  serviceConfirmableCategories: ["church_copyright", "streaming"],
};

const report = {
  period: { from: "2026-12-01", to: "2026-12-31" },
  timezone: "Europe/Lisbon",
  territory: "PT",
  categories: ["church_copyright", "streaming"],
  rows: [
    {
      usageCategory: "church_copyright",
      ccliSongNumber: "12345",
      ccliNumberStatus: "present",
      songTitle: "Great Are You Lord",
      songAuthors: "Jason Ingram",
      quantity: 2,
      occurrences: [
        {
          recordId: "record-1",
          date: "2026-12-06",
          serviceId: "service-1",
          serviceName: "Sunday morning",
          source: "confirmed_service",
          quantity: 1,
          reference: "Sunday morning (2026-12-06)",
        },
        {
          recordId: "record-2",
          date: "2026-12-13",
          serviceId: "service-3",
          serviceName: "Sunday evening",
          source: "confirmed_service",
          quantity: 1,
          reference: "Sunday evening (2026-12-13)",
        },
      ],
      notes: [],
    },
    {
      usageCategory: "streaming",
      ccliSongNumber: null,
      ccliNumberStatus: "missing",
      songTitle: "New Song",
      songAuthors: null,
      quantity: 1,
      occurrences: [
        {
          recordId: "record-3",
          date: "2026-12-06",
          serviceId: "service-1",
          serviceName: "Sunday morning",
          source: "confirmed_service",
          quantity: 1,
          reference: "Sunday morning (2026-12-06)",
        },
      ],
      notes: [],
    },
  ],
  plannedServices: [
    {
      id: "service-1",
      name: "Sunday morning",
      date: "2026-12-06",
      songs: [
        {
          elementId: "element-1",
          songId: "song-1",
          title: "Great Are You Lord",
          ccliSongNumber: "12345",
          songFound: true,
        },
        {
          elementId: "element-2",
          songId: "song-2",
          title: "New Song",
          ccliSongNumber: null,
          songFound: true,
        },
      ],
      confirmedCategories: ["church_copyright"],
      confirmable: true,
    },
    {
      id: "service-2",
      name: "Christmas service",
      date: "2026-12-24",
      songs: [
        {
          elementId: "element-3",
          songId: null,
          title: "Removed Song",
          ccliSongNumber: null,
          songFound: false,
        },
      ],
      confirmedCategories: [],
      confirmable: true,
    },
  ],
  issues: [
    {
      code: "missing_ccli_number",
      severity: "warning",
      message: "Sunday morning (2026-12-06) has 1 planned song without a CCLI number.",
      serviceId: "service-1",
    },
    {
      code: "unconfirmed_service",
      severity: "warning",
      message:
        "Christmas service (2026-12-24) has a setlist but no confirmed usage for this period.",
      serviceId: "service-2",
    },
    {
      code: "missing_ccli_number",
      severity: "warning",
      message:
        "New Song has no CCLI song number. Add it to the song (ChordPro {ccli: ...}) before submitting to CCLI.",
      title: "New Song",
    },
  ],
  totals: {
    rowCount: 2,
    totalQuantity: 3,
    songCount: 2,
    byCategory: [
      { usageCategory: "church_copyright", quantity: 2, rows: 1 },
      { usageCategory: "streaming", quantity: 1, rows: 1 },
    ],
  },
};

test.describe("CCLI reports", () => {
  test("shows compact setlists and inline reporting states without duplicate review notes", async ({
    page,
  }) => {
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
          metadata: { settings: { general: { locale: "en-US", timezone: "Europe/Lisbon" } } },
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

    await page.route("**/api/reporting/settings**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(settings),
      }),
    );

    await page.route("**/api/reporting/report**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          report,
          generatedAt: "2026-12-11T10:00:00.000Z",
          currentMonth: "2026-12",
        }),
      }),
    );

    await page.route("**/api/reporting/exports**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ exports: [] }),
      }),
    );

    await page.goto("/account/organization/reports");

    await expect(page.getByRole("link", { name: "CCLI reports" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "CCLI reports" })).toBeVisible();
    await expect(page.getByText("Prepared only. Not submitted.").first()).toBeVisible();
    await expect(page.getByText("Reportable uses")).toBeVisible();
    await expect(page.getByText("Great Are You Lord").first()).toBeVisible();
    await expect(page.getByText("Confirmed categories")).toBeVisible();
    await expect(page.getByText("1 missing CCLI").first()).toBeVisible();
    await expect(page.getByText("No CCLI").first()).toBeVisible();
    await expect(page.getByText("Not in library")).toBeVisible();

    await expect(page.getByText(/has 1 planned song without a CCLI number/)).toHaveCount(0);
    await expect(page.getByText(/New Song has no CCLI song number/)).toBeVisible();
    await expect(page.getByText("2 songs")).toBeVisible();
    await expect(page.getByText("1 songs")).toHaveCount(0);
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });
});
