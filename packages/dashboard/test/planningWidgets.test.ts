import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { authDashboardRegistry, authDashboardWidgets } from "../src/catalogs/auth.js";
import { planningDashboardRegistry, planningDashboardWidgets } from "../src/catalogs/planning.js";
import { isWidgetEligible } from "../src/core/registry.js";
import type { WidgetInstance } from "../src/core/types.js";
import {
  buildEventDetailsWidgetData,
  buildMonthOverviewWidgetData,
  buildNextEventWidgetData,
  buildNextServiceWidgetData,
  buildOpenRolesWidgetData,
  buildPreparationWidgetData,
  buildScheduleChartWidgetData,
  buildServiceQueueWidgetData,
  buildUpcomingActivityWidgetData,
  type PlanningEventInput,
  type PlanningMemberInput,
  type PlanningResponsibilityDefinitionInput,
  type PlanningServiceInput,
  type PlanningTeamInput,
} from "../src/core/planningWidgets.js";
import {
  EventDetailsWidget,
  MonthOverviewWidget,
  NextEventWidget,
  NextServiceWidget,
  OpenRolesWidget,
  PreparationWidget,
  ScheduleChartWidget,
  ServiceQueueWidget,
  TodoWidget,
  UpcomingActivityWidget,
  WidgetDataError,
  WidgetLoadingChart,
  WidgetLoadingRows,
  WidgetLoadingStats,
} from "../src/react/index.js";

const now = new Date("2026-12-10T09:00:00");

const sampleServices: PlanningServiceInput[] = [
  {
    id: "svc-past",
    name: "Past Service",
    date: "2026-12-03",
    draft: false,
    elements: [{ id: "e-past", type: "song", title: "Old Hymn", duration: 240 }],
  },
  {
    id: "svc-archived",
    name: "Archived Service",
    date: "2026-12-14",
    archived: true,
    draft: false,
  },
  {
    id: "svc-1",
    name: "Sunday Morning Worship",
    date: "2026-12-13",
    draft: true,
    notes: "Rehearsal at 09:00",
    elements: [
      { id: "e1", type: "welcome", title: "Welcome", duration: 300 },
      { id: "e2", type: "song", title: "Amazing Grace", duration: 240 },
      { id: "e3", type: "song", title: "10,000 Reasons", duration: 260 },
      { id: "e4", type: "song", title: "Great Are You Lord", duration: 250 },
      { id: "e5", type: "song", title: "Build My Life", duration: 300 },
      { id: "e6", type: "song", title: "Holy Forever", duration: 280 },
      { id: "e7", type: "song", title: "Extra Song Beyond Five", duration: 200 },
    ],
  },
  {
    id: "svc-2",
    name: "Midweek Prayer",
    date: "2026-12-17",
    draft: false,
    elements: [{ id: "e8", type: "song", title: "Way Maker", duration: 300 }],
  },
];

const sampleEvents: PlanningEventInput[] = [
  {
    id: "ev-past",
    title: "Past Event",
    date: "2026-12-09",
    time: "19:00",
    responsibilities: [],
  },
  {
    id: "ev-1",
    title: "Band Rehearsal",
    date: "2026-12-11",
    time: "19:30",
    location: "Main Hall",
    notes: "Full team sound check",
    responsibilities: [
      {
        id: "r-assign-1",
        definitionId: "def-lead",
        assignees: [{ type: "member", memberId: "m1" }],
      },
      {
        id: "r-assign-2",
        definitionId: "def-sound",
        assignees: [],
      },
    ],
  },
  {
    id: "ev-2",
    title: "Sunday Service Event",
    date: "2026-12-13",
    time: "10:00",
    location: "Main Sanctuary",
    linkedServiceId: "svc-1",
    responsibilities: [
      {
        id: "r-assign-3",
        definitionId: "def-lead",
        assignees: [{ type: "external", name: "Guest Leader" }],
      },
      {
        id: "r-assign-4",
        definitionId: "def-sound",
        assignees: [],
      },
    ],
  },
];

const sampleDefinitions: PlanningResponsibilityDefinitionInput[] = [
  { id: "def-lead", label: "Worship Lead", teamIds: ["team-worship"] },
  { id: "def-sound", label: "Sound Engineer", teamIds: [] },
];

const sampleMembers: PlanningMemberInput[] = [{ id: "m1", name: "Sarah Chen" }];
const sampleTeams: PlanningTeamInput[] = [{ id: "team-worship", name: "Worship Band" }];

function instance(widget: string, w = 6, h = 4): WidgetInstance {
  return { instanceId: `${widget}:test`, widget, x: 0, y: 0, w, h };
}

test("catalogs expose all 10 planning widgets in both Planning and Auth", () => {
  const planningIds = planningDashboardWidgets.map((item) => item.id);
  assert.deepEqual(planningIds, [
    "planning.next-service",
    "planning.next-event",
    "planning.event-details",
    "planning.upcoming-activity",
    "planning.schedule-chart",
    "planning.service-queue",
    "planning.open-roles",
    "planning.month-overview",
    "planning.preparation",
    "planning.todo",
  ]);
  for (const id of planningIds) {
    assert.ok(planningDashboardRegistry.get(id));
  }

  const authPlanningIds = [
    "auth.next-service",
    "auth.next-event",
    "auth.event-details",
    "auth.upcoming-activity",
    "auth.schedule-chart",
    "auth.service-queue",
    "auth.open-roles",
    "auth.month-overview",
    "auth.preparation",
    "auth.todo",
  ];
  for (const id of authPlanningIds) {
    const def = authDashboardRegistry.get(id);
    assert.ok(def, `missing Auth catalog widget: ${id}`);
    assert.ok(
      isWidgetEligible(def, {
        permissions: ["service.access", "agenda.access"],
        apps: [
          { id: "auth", status: "live", accessible: true },
          { id: "music", status: "live", accessible: true },
        ],
      }),
      `widget ${id} should be eligible when service.access and agenda.access are granted`,
    );
  }
  assert.equal(authDashboardWidgets.length >= authPlanningIds.length, true);
});

test("every catalog widget carries selector metadata", () => {
  for (const definition of [...authDashboardWidgets, ...planningDashboardWidgets]) {
    assert.ok(definition.title.trim(), `${definition.id} is missing a title`);
    assert.ok(definition.description.trim(), `${definition.id} is missing a description`);
    assert.ok(definition.group?.trim(), `${definition.id} is missing a selector group`);
  }
});

test("buildNextServiceWidgetData merges Planning rich fields with Auth setlist, count, and following", () => {
  const data = buildNextServiceWidgetData(sampleServices, sampleEvents, { now });
  assert.ok(data);
  assert.equal(data.id, "svc-1");
  assert.equal(data.status, "draft");
  assert.equal(data.startTime, "10:00");
  assert.equal(data.location, "Main Sanctuary");
  assert.equal(data.elementCount, 7);
  assert.equal(data.songCount, 6);
  assert.equal(data.totalDurationSeconds, 1830);
  assert.equal(data.responsibilityCount, 2);
  assert.equal(data.assignedResponsibilityCount, 1);
  assert.equal(data.upcomingCount, 2);
  assert.equal(data.setlistSongs.length, 5);
  assert.equal(data.setlistSongs[0]?.title, "Amazing Grace");
  assert.equal(data.setlistSongs[4]?.title, "Holy Forever");
  assert.deepEqual(data.following, {
    id: "svc-2",
    name: "Midweek Prayer",
    dateKey: "2026-12-17",
    startTime: null,
  });

  const metadataOnly = buildNextServiceWidgetData(
    [{ id: "svc-meta", name: "Meta Service", date: "2026-12-20", elementCount: 4, hasSongs: true }],
    [],
    { setlistSongs: [{ id: "s1", title: "Custom Song" }], now },
  );
  assert.ok(metadataOnly);
  assert.equal(metadataOnly.status, null);
  assert.equal(metadataOnly.elementCount, 4);
  assert.equal(metadataOnly.songCount, null);
  assert.equal(metadataOnly.totalDurationSeconds, null);
  assert.equal(metadataOnly.setlistSongs.length, 1);

  assert.equal(buildNextServiceWidgetData([], [], { now }), null);
});

test("other planning widget data builders compute populated and empty states accurately", () => {
  const nextEvent = buildNextEventWidgetData(sampleEvents, now);
  assert.equal(nextEvent?.id, "ev-1");
  assert.equal(nextEvent?.openResponsibilityCount, 1);
  assert.equal(buildNextEventWidgetData([], now), null);

  const eventDetails = buildEventDetailsWidgetData(
    sampleEvents,
    sampleDefinitions,
    sampleMembers,
    sampleTeams,
    now,
  );
  assert.equal(eventDetails?.id, "ev-1");
  assert.deepEqual(eventDetails?.responsibilities[0], {
    id: "r-assign-1",
    label: "Worship Lead",
    assignees: ["Worship Band", "Sarah Chen"],
  });
  assert.deepEqual(eventDetails?.responsibilities[1], {
    id: "r-assign-2",
    label: "Sound Engineer",
    assignees: [],
  });
  assert.equal(buildEventDetailsWidgetData([], [], [], [], now), null);

  const activities = buildUpcomingActivityWidgetData(sampleEvents, sampleServices, now);
  assert.deepEqual(
    activities.map((item) => item.id),
    ["event:ev-1", "event:ev-2", "service:svc-2"],
  );
  assert.equal(buildUpcomingActivityWidgetData([], [], now).length, 0);

  const chart = buildScheduleChartWidgetData(sampleEvents, sampleServices, 6, now);
  assert.equal(chart.hasActivity, true);
  assert.equal(chart.weeks[0]?.events, 2);
  assert.equal(chart.weeks[0]?.services, 0);
  assert.equal(chart.weeks[1]?.services, 1);
  assert.equal(buildScheduleChartWidgetData([], [], 6, now).hasActivity, false);

  const queue = buildServiceQueueWidgetData(
    sampleServices,
    sampleServices.length ? sampleEvents : [],
    now,
  );
  assert.deepEqual(
    queue.map((item) => item.id),
    ["svc-1", "svc-2"],
  );

  const openRoles = buildOpenRolesWidgetData(sampleEvents, sampleDefinitions, now);
  assert.equal(openRoles.length, 2);
  assert.equal(openRoles[0]?.roleLabel, "Sound Engineer");

  const month = buildMonthOverviewWidgetData(sampleEvents, sampleServices, now);
  assert.deepEqual(month, {
    eventsCount: 2,
    servicesCount: 2,
    openRolesCount: 2,
    totalCount: 3,
  });

  const prep = buildPreparationWidgetData(sampleServices, sampleEvents, now);
  assert.equal(prep?.id, "svc-1");
  assert.equal(prep?.songCount, 6);
  assert.equal(prep?.assignedResponsibilityCount, 1);
  assert.equal(buildPreparationWidgetData([], [], now), null);
});

const nextServiceLabels = {
  title: "Next service",
  today: "Today",
  tomorrow: "Tomorrow",
  inDays: (count: number) => `In ${count} days`,
  draft: "Draft",
  published: "Published",
  assignmentCount: (assigned: number, total: number) => `${assigned} of ${total} assigned`,
  upcomingCount: (count: number) => `${count} scheduled`,
  serviceItems: "Service items",
  itemCount: (count: number) => `${count} items`,
  songs: "Songs",
  duration: "Planned duration",
  durationMinutes: (minutes: number) => `${minutes} min`,
  location: "Location",
  setlistPreview: "Setlist",
  followingService: (name: string, date: string) => `Next: ${name} (${date})`,
  openService: "Open service",
  continuePreparing: "Continue preparing",
  emptyTitle: "No upcoming services",
  emptyDescription: "Create a service",
  loadError: "Could not load",
  retry: "Retry",
};

test("NextServiceWidget renders populated, compact, loading, error+retry, and empty states", () => {
  const data = buildNextServiceWidgetData(sampleServices, sampleEvents, { now });
  const populated = renderToStaticMarkup(
    createElement(NextServiceWidget, {
      instance: instance("planning.next-service", 6, 4),
      data,
      locale: "en-US",
      labels: nextServiceLabels,
      actions: {
        openService: { label: "Open service", href: "/org/services/svc-1" },
        openFollowing: { label: "Midweek Prayer", href: "/org/services/svc-2" },
      },
    }),
  );
  assert.match(populated, /Sunday Morning Worship/);
  assert.match(populated, /2 scheduled/);
  assert.match(populated, /1 of 2 assigned/);
  assert.match(populated, /Amazing Grace/);
  assert.match(populated, /Main Sanctuary/);
  assert.match(populated, /31 min/);
  assert.match(populated, /Midweek Prayer/);

  const compact = renderToStaticMarkup(
    createElement(NextServiceWidget, {
      instance: instance("auth.next-service", 4, 1),
      data,
      locale: "en-US",
      labels: nextServiceLabels,
      actions: { openService: { label: "Open service", href: "/org/services/svc-1" } },
    }),
  );
  assert.match(compact, /In 3 days/);
  assert.match(compact, /Sunday Morning Worship/);

  const loading = renderToStaticMarkup(
    createElement(NextServiceWidget, {
      instance: instance("planning.next-service"),
      data: null,
      loading: true,
      locale: "en-US",
      labels: nextServiceLabels,
    }),
  );
  assert.match(loading, /aria-busy="true"/);

  const errored = renderToStaticMarkup(
    createElement(NextServiceWidget, {
      instance: instance("planning.next-service"),
      data: null,
      error: true,
      onRetry: () => {},
      locale: "en-US",
      labels: nextServiceLabels,
    }),
  );
  assert.match(errored, /role="alert"/);
  assert.match(errored, /Retry/);

  const empty = renderToStaticMarkup(
    createElement(NextServiceWidget, {
      instance: instance("planning.next-service"),
      data: null,
      locale: "en-US",
      labels: nextServiceLabels,
      actions: { createService: { label: "Create service", onClick: () => {} } },
    }),
  );
  assert.match(empty, /No upcoming services/);
  assert.match(empty, /Create service/);
});

test("all remaining shared Planning widgets render populated and empty/error states cleanly", () => {
  const nextEventHtml = renderToStaticMarkup(
    createElement(NextEventWidget, {
      instance: instance("planning.next-event"),
      data: buildNextEventWidgetData(sampleEvents, now),
      locale: "en-US",
      labels: {
        title: "Next event",
        today: "Today",
        tomorrow: "Tomorrow",
        responsibilityCount: (count) => `${count} responsibilities`,
        openRoleChip: (count) => `${count} open`,
        linkedService: "Linked service",
        openEvent: "Open event",
        emptyTitle: "No events",
        emptyDescription: "Create an event",
        loadError: "Load error",
        retry: "Retry",
      },
      actions: { openEvent: { label: "Open event", href: "/org/events/ev-1" } },
    }),
  );
  assert.match(nextEventHtml, /Band Rehearsal/);
  assert.match(nextEventHtml, /Main Hall/);

  const eventDetailsHtml = renderToStaticMarkup(
    createElement(EventDetailsWidget, {
      instance: instance("planning.event-details"),
      data: buildEventDetailsWidgetData(
        sampleEvents,
        sampleDefinitions,
        sampleMembers,
        sampleTeams,
        now,
      ),
      locale: "en-US",
      labels: {
        title: "Event details",
        today: "Today",
        tomorrow: "Tomorrow",
        serviceAssignments: "Assignments",
        fallbackRoleLabel: "Assigned",
        noAssignment: "Unassigned",
        openEvent: "Open event",
        emptyTitle: "No events",
        emptyDescription: "Create an event",
        loadError: "Load error",
        retry: "Retry",
      },
    }),
  );
  assert.match(eventDetailsHtml, /Worship Band, Sarah Chen/);
  assert.match(eventDetailsHtml, /Sound Engineer/);

  const activityHtml = renderToStaticMarkup(
    createElement(UpcomingActivityWidget, {
      instance: instance("planning.upcoming-activity"),
      items: buildUpcomingActivityWidgetData(sampleEvents, sampleServices, now),
      locale: "en-US",
      labels: {
        title: "Upcoming activity",
        nextUp: "Next up",
        laterItems: "Later",
        today: "Today",
        tomorrow: "Tomorrow",
        activityEvent: "Event",
        activityService: "Service",
        draft: "Draft",
        published: "Published",
        openRoleChip: (count) => `${count} open`,
        itemCount: (count) => `${count} items`,
        upcomingCount: (count) => `${count} upcoming`,
        upcomingMore: (count) => `${count} more`,
        openService: "Open service",
        continuePreparing: "Continue preparing",
        openEvent: "Open event",
        nothingElseScheduled: "Nothing else",
        nothingElseScheduledDescription: "Caught up",
        emptyTitle: "Nothing scheduled",
        emptyDescription: "Add one",
        loadError: "Load error",
        retry: "Retry",
      },
    }),
  );
  assert.match(activityHtml, /Band Rehearsal/);
  assert.match(activityHtml, /Midweek Prayer/);

  const chartEmptyHtml = renderToStaticMarkup(
    createElement(ScheduleChartWidget, {
      instance: instance("planning.schedule-chart"),
      data: buildScheduleChartWidgetData([], [], 6, now),
      locale: "en-US",
      labels: {
        title: "Schedule cadence",
        eventsSeries: "Events",
        servicesSeries: "Services",
        range: (count) => `Next ${count} weeks`,
        emptyTitle: "No activity",
        emptyDescription: "Add events or services",
        loadError: "Load error",
        retry: "Retry",
      },
    }),
  );
  assert.match(chartEmptyHtml, /No activity/);

  const queueHtml = renderToStaticMarkup(
    createElement(ServiceQueueWidget, {
      instance: instance("planning.service-queue"),
      items: buildServiceQueueWidgetData(sampleServices, sampleEvents, now),
      locale: "en-US",
      labels: {
        title: "Service queue",
        today: "Today",
        tomorrow: "Tomorrow",
        draft: "Draft",
        published: "Published",
        emptyTitle: "No services",
        emptyDescription: "Create one",
        loadError: "Load error",
        retry: "Retry",
      },
    }),
  );
  assert.match(queueHtml, /Sunday Morning Worship/);
  assert.match(queueHtml, /Midweek Prayer/);

  const openRolesHtml = renderToStaticMarkup(
    createElement(OpenRolesWidget, {
      instance: instance("planning.open-roles"),
      items: buildOpenRolesWidgetData(sampleEvents, sampleDefinitions, now),
      locale: "en-US",
      labels: {
        title: "Unfilled assignments",
        today: "Today",
        tomorrow: "Tomorrow",
        openRoleCount: (count) => `${count} open`,
        fallbackRoleLabel: "Assigned",
        emptyTitle: "All filled",
        emptyDescription: "Everyone assigned",
        loadError: "Load error",
        retry: "Retry",
      },
    }),
  );
  assert.match(openRolesHtml, /2 open/);
  assert.match(openRolesHtml, /Sound Engineer/);

  const monthHtml = renderToStaticMarkup(
    createElement(MonthOverviewWidget, {
      instance: instance("planning.month-overview", 4, 2),
      data: buildMonthOverviewWidgetData(sampleEvents, sampleServices, now),
      labels: {
        title: "Next 30 days",
        next30Days: "Scheduled activity",
        monthEvents: "Events",
        monthServices: "Services",
        openRoles: "Open roles",
        totalCount: (count) => `${count} total`,
        emptyTitle: "Nothing scheduled",
        emptyDescription: "Add one",
        loadError: "Load error",
        retry: "Retry",
      },
    }),
  );
  assert.match(monthHtml, /3 total/);

  const prepHtml = renderToStaticMarkup(
    createElement(PreparationWidget, {
      instance: instance("planning.preparation", 4, 3),
      data: buildPreparationWidgetData(sampleServices, sampleEvents, now),
      locale: "en-US",
      labels: {
        title: "Preparation",
        today: "Today",
        tomorrow: "Tomorrow",
        draft: "Draft",
        published: "Published",
        songs: "Songs",
        serviceItems: "Items",
        duration: "Duration",
        durationMinutes: (minutes) => `${minutes} min`,
        assignmentCoverage: "Responsibilities assigned",
        noServiceAssignments: "None",
        openService: "Open service",
        continuePreparing: "Continue preparing",
        emptyTitle: "No services",
        emptyDescription: "Create one",
        loadError: "Load error",
        retry: "Retry",
      },
    }),
  );
  assert.match(prepHtml, /Sunday Morning Worship/);
  assert.match(prepHtml, /1\/2/);

  const todoHtml = renderToStaticMarkup(
    createElement(TodoWidget, {
      instance: {
        ...instance("planning.todo"),
        data: { items: [{ id: "t1", title: "Print chord sheets", done: false }] },
      },
      labels: {
        defaultTitle: "Todo",
        rename: "Rename",
        taskProgress: (c, t) => `${c}/${t}`,
        titleLabel: "Title",
        saveTitle: "Save",
        taskPlaceholder: "Add",
        addTask: "Add",
        markDone: "Done",
        markUndone: "Undone",
        deleteTask: "Delete",
        noTasks: "Empty",
        emptyHint: "Add one",
      },
    }),
  );
  assert.match(todoHtml, /Print chord sheets/);
});

test("shared loading and error primitives render accessible skeletons and retry controls", () => {
  const rowsHtml = renderToStaticMarkup(
    createElement(WidgetLoadingRows, { count: 2, avatar: true }),
  );
  assert.match(rowsHtml, /aria-busy="true"/);
  assert.match(rowsHtml, /rounded-full/);

  for (const variant of ["bar", "area", "donut"] as const) {
    const chartHtml = renderToStaticMarkup(createElement(WidgetLoadingChart, { variant }));
    assert.match(chartHtml, /aria-busy="true"/);
  }

  const statsHtml = renderToStaticMarkup(
    createElement(WidgetLoadingStats, { count: 4, columns: 2 }),
  );
  assert.match(statsHtml, /aria-busy="true"/);
  assert.match(statsHtml, /grid-cols-2/);

  const errorHtml = renderToStaticMarkup(
    createElement(WidgetDataError, {
      message: "Could not load",
      retryLabel: "Try again",
      onRetry: () => {},
    }),
  );
  assert.match(errorHtml, /role="alert"/);
  assert.match(errorHtml, /Try again/);
});
