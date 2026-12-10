import assert from "node:assert/strict";
import { test } from "node:test";

import {
  analyticsMonthKeys,
  buildPlanningAnalytics,
  filterAnalyticsRecords,
  isDateInRange,
  resolvePlanningAnalyticsRange,
  type AnalyticsEventInput,
  type AnalyticsServiceInput,
} from "../src/utils/planningAnalytics";
import { canViewPlanningAnalytics } from "../src/utils/planningAnalyticsAccess";
import { buildStudioSongUrl, resolveStudioOrigin } from "../src/utils/studioLinks";

const now = new Date("2026-06-15T12:00:00");

function service(
  overrides: Partial<AnalyticsServiceInput> & Pick<AnalyticsServiceInput, "id" | "name" | "date">,
): AnalyticsServiceInput {
  return { archived: false, draft: false, elements: [], ...overrides };
}

function event(
  overrides: Partial<AnalyticsEventInput> & Pick<AnalyticsEventInput, "id" | "date" | "title">,
): AnalyticsEventInput {
  return {
    time: "10:00",
    type: "Sunday Service",
    linkedServiceId: null,
    responsibilities: [],
    ...overrides,
  };
}

test("analytics ranges include both ends and use local calendar dates", () => {
  const last30 = resolvePlanningAnalyticsRange("last30", now);
  assert.deepEqual(last30, { id: "last30", start: "2026-05-17", end: "2026-06-15" });

  const last90 = resolvePlanningAnalyticsRange("last90", now);
  assert.deepEqual(last90, { id: "last90", start: "2026-03-18", end: "2026-06-15" });

  const last6m = resolvePlanningAnalyticsRange("last6m", now);
  assert.deepEqual(last6m, { id: "last6m", start: "2026-01-01", end: "2026-06-15" });

  const next30 = resolvePlanningAnalyticsRange("next30", now);
  assert.deepEqual(next30, { id: "next30", start: "2026-06-15", end: "2026-07-14" });

  assert.equal(isDateInRange("2026-03-18", last90), true);
  assert.equal(isDateInRange("2026-03-17", last90), false);
  assert.equal(isDateInRange("2026-06-15", last90), true);
  assert.equal(isDateInRange("2026-06-16", last90), false);
});

test("analytics month buckets are bounded and stay chronological", () => {
  assert.deepEqual(analyticsMonthKeys("2026-01-15", "2026-04-02"), [
    "2026-01",
    "2026-02",
    "2026-03",
    "2026-04",
  ]);
  assert.equal(analyticsMonthKeys("2026-01-01", "2028-01-01").length, 24);
  assert.deepEqual(analyticsMonthKeys("2026-05-01", "2026-04-01"), []);
});

test("service and event activity matches only records inside the selected period", () => {
  const services: AnalyticsServiceInput[] = [
    service({
      id: "published",
      name: "Sunday",
      date: "2026-05-01",
      elements: [{ type: "song", songId: "song-1" }, { type: "message" }],
    }),
    service({ id: "draft", name: "Draft", date: "2026-06-15", draft: true }),
    service({ id: "archived", name: "Archived", date: "2026-04-01", archived: true }),
    service({ id: "outside", name: "Outside", date: "2026-02-01" }),
    service({ id: "deleted", name: "Deleted", date: "2026-05-02", isDeleted: true }),
  ];
  const events: AnalyticsEventInput[] = [
    event({ id: "event-in", date: "2026-05-01", title: "Sunday Service" }),
    event({ id: "event-out", date: "2026-02-01", title: "Old event" }),
  ];

  const summary = buildPlanningAnalytics({
    services,
    events,
    range: resolvePlanningAnalyticsRange("last90", now),
    now,
  });

  assert.equal(summary.services.total, 3);
  assert.equal(summary.services.published, 1);
  assert.equal(summary.services.draft, 1);
  assert.equal(summary.services.archived, 1);
  assert.equal(summary.services.upcoming, 1);
  assert.equal(summary.services.past, 2);
  assert.equal(summary.services.plannedItems, 2);
  assert.equal(summary.services.plannedSongs, 1);
  assert.equal(summary.events.total, 1);
  assert.equal(summary.events.past, 1);
  assert.equal(summary.events.upcoming, 0);
  assert.deepEqual(
    summary.buckets.map((bucket) => [bucket.key, bucket.services, bucket.events]),
    [
      ["2026-03", 0, 0],
      ["2026-04", 1, 0],
      ["2026-05", 1, 1],
      ["2026-06", 1, 0],
    ],
  );
});

test("events split upcoming and past using their start time", () => {
  const events = [
    event({ id: "earlier-today", date: "2026-06-15", time: "09:00", title: "Earlier" }),
    event({ id: "later-today", date: "2026-06-15", time: "18:00", title: "Later" }),
    event({ id: "tomorrow", date: "2026-06-16", time: "09:00", title: "Tomorrow" }),
  ];

  const summary = buildPlanningAnalytics({
    services: [],
    events,
    range: resolvePlanningAnalyticsRange("next90", now),
    now,
  });

  assert.equal(summary.events.total, 3);
  assert.equal(summary.events.past, 1);
  assert.equal(summary.events.upcoming, 2);
});

test("participation counts responsibility slots, filled roles and unique people", () => {
  const events: AnalyticsEventInput[] = [
    event({
      id: "event-1",
      date: "2026-05-03",
      title: "Sunday",
      linkedServiceId: "service-1",
      responsibilities: [
        {
          definitionId: "leader",
          assignees: [{ memberId: "member-1", name: "Ana" }],
        },
        { definitionId: "sound", assignees: [] },
        {
          definitionId: "leader",
          assignees: [{ memberId: "member-1", name: "Ana" }, { name: "Guest" }],
        },
      ],
    }),
  ];
  const services = [
    service({ id: "service-1", name: "Sunday", date: "2026-05-03" }),
    service({ id: "service-2", name: "Midweek", date: "2026-05-06" }),
  ];

  const summary = buildPlanningAnalytics({
    services,
    events,
    range: resolvePlanningAnalyticsRange("last90", now),
    now,
  });

  assert.equal(summary.participation.eventsWithResponsibilities, 1);
  assert.equal(summary.participation.slots, 3);
  assert.equal(summary.participation.filledSlots, 2);
  assert.equal(summary.participation.openSlots, 1);
  assert.equal(summary.participation.assignments, 3);
  assert.equal(summary.participation.uniquePeople, 2);
  assert.equal(summary.participation.coverage, 67);
  assert.equal(summary.services.withEvent, 1);
  assert.equal(summary.services.withoutEvent, 1);

  assert.deepEqual(summary.participation.byCategory, [
    { definitionId: "sound", slots: 1, filled: 0, open: 1, assignments: 0 },
    { definitionId: "leader", slots: 2, filled: 2, open: 0, assignments: 3 },
  ]);
  assert.deepEqual(summary.participation.byPerson, [
    { key: "member-1", memberId: "member-1", name: "Ana", assignments: 2, events: 1 },
    { key: "name:guest", memberId: null, name: "Guest", assignments: 1, events: 1 },
  ]);
});

test("organization scoping excludes records stamped for another organization", () => {
  const summary = buildPlanningAnalytics({
    services: [
      service({ id: "a-service", name: "A", date: "2026-05-01", orgId: "org-a" }),
      service({ id: "b-service", name: "B", date: "2026-05-01", orgId: "org-b" }),
    ],
    events: [
      event({ id: "a-event", date: "2026-05-01", title: "A", orgId: "org-a" }),
      event({ id: "b-event", date: "2026-05-01", title: "B", orgId: "org-b" }),
    ],
    range: resolvePlanningAnalyticsRange("last90", now),
    now,
    organizationId: "org-a",
  });

  assert.equal(summary.services.total, 1);
  assert.equal(summary.events.total, 1);
  assert.deepEqual(
    summary.records.map((record) => record.id),
    ["a-service", "a-event"],
  );
});

test("empty datasets keep bounded buckets and report unavailable coverage", () => {
  const summary = buildPlanningAnalytics({
    services: [],
    events: [],
    range: resolvePlanningAnalyticsRange("last30", now),
    now,
  });

  assert.equal(summary.services.total, 0);
  assert.equal(summary.events.total, 0);
  assert.equal(summary.participation.coverage, null);
  assert.equal(summary.buckets.length, 2);
  assert.deepEqual(summary.records, []);
});

test("record drill-down filters by month, kind and status", () => {
  const summary = buildPlanningAnalytics({
    services: [service({ id: "service-1", name: "Sunday", date: "2026-05-03" })],
    events: [
      event({
        id: "event-1",
        date: "2026-05-03",
        title: "Sunday",
        linkedServiceId: "service-1",
      }),
      event({ id: "event-2", date: "2026-06-01", title: "Upcoming" }),
    ],
    range: resolvePlanningAnalyticsRange("last90", now),
    now,
  });

  assert.deepEqual(
    filterAnalyticsRecords(summary.records, { bucket: "2026-05" }).map((record) => record.id),
    ["service-1", "event-1"],
  );
  assert.deepEqual(
    filterAnalyticsRecords(summary.records, { kind: "event" }).map((record) => record.id),
    ["event-2", "event-1"],
  );
  assert.deepEqual(
    filterAnalyticsRecords(summary.records, { status: "past" }).map((record) => record.id),
    ["event-2", "event-1"],
  );

  const upcoming = buildPlanningAnalytics({
    services: [],
    events: [event({ id: "event-future", date: "2026-06-20", title: "Future" })],
    range: resolvePlanningAnalyticsRange("next90", now),
    now,
  });
  assert.deepEqual(
    filterAnalyticsRecords(upcoming.records, { status: "upcoming" }).map((record) => record.id),
    ["event-future"],
  );
});

test("planning analytics access follows service or agenda access", () => {
  assert.equal(canViewPlanningAnalytics("org.member"), true);
  assert.equal(canViewPlanningAnalytics("planning.participant"), true);
  assert.equal(canViewPlanningAnalytics("owner"), true);
  assert.equal(canViewPlanningAnalytics("org.member-viewer"), false);
  assert.equal(canViewPlanningAnalytics("music.contributor"), false);
});

test("participation resolves member names and hides raw IDs when members are missing", () => {
  const events: AnalyticsEventInput[] = [
    event({
      id: "event-1",
      date: "2026-05-03",
      title: "Sunday",
      responsibilities: [
        {
          definitionId: "leader",
          assignees: [{ memberId: "member-1" }, { memberId: "member-deleted-1" }],
        },
        {
          definitionId: "sound",
          assignees: [{ memberId: "member-2" }, { memberId: "member-deleted-2" }],
        },
      ],
    }),
    event({
      id: "event-2",
      date: "2026-05-10",
      title: "Midweek",
      responsibilities: [
        {
          definitionId: "leader",
          assignees: [{ memberId: "member-1" }, { name: "Guest Vocal" }],
        },
      ],
    }),
  ];

  const summary = buildPlanningAnalytics({
    services: [],
    events,
    range: resolvePlanningAnalyticsRange("last90", now),
    now,
    memberNamesById: new Map([
      ["member-1", "Maria Santos"],
      ["member-2", "  "],
    ]),
  });

  assert.deepEqual(summary.participation.byPerson, [
    { key: "member-1", memberId: "member-1", name: "Maria Santos", assignments: 2, events: 2 },
    { key: "name:guest vocal", memberId: null, name: "Guest Vocal", assignments: 1, events: 1 },
    { key: "member-2", memberId: "member-2", name: "", assignments: 1, events: 1 },
    { key: "member-deleted-1", memberId: "member-deleted-1", name: "", assignments: 1, events: 1 },
    { key: "member-deleted-2", memberId: "member-deleted-2", name: "", assignments: 1, events: 1 },
  ]);
});

test("studio song links target the canonical Studio song route across hosts", () => {
  assert.equal(
    resolveStudioOrigin({ currentHost: "planning.hosanna.live" }),
    "https://studio.hosanna.live",
  );
  assert.equal(
    resolveStudioOrigin({ currentHost: "dev.planning.hosanna.live" }),
    "https://dev.studio.hosanna.live",
  );
  assert.equal(resolveStudioOrigin({ currentHost: "localhost" }), "http://localhost:5173");
  assert.equal(resolveStudioOrigin({ currentHost: "127.0.0.1" }), "http://127.0.0.1:5173");

  assert.equal(
    buildStudioSongUrl("demo-song-1", "hosanna-demo", "https://studio.hosanna.live"),
    "https://studio.hosanna.live/hosanna-demo/songs/demo-song-1",
  );
  assert.equal(
    buildStudioSongUrl("song/abc", "my org", "http://localhost:5173/"),
    "http://localhost:5173/my%20org/songs/song%2Fabc",
  );
  assert.equal(
    buildStudioSongUrl("song-1", null, "https://studio.hosanna.live"),
    "https://studio.hosanna.live/songs/song-1",
  );
  assert.equal(
    buildStudioSongUrl("demo-song-1", "hosanna-demo", "http://127.0.0.1:5173", { demoMode: true }),
    "http://127.0.0.1:5173/demo?keep=1&redirect=%2Fhosanna-demo%2Fsongs%2Fdemo-song-1",
  );
});
