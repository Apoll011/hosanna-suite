import assert from "node:assert/strict";
import { test } from "node:test";
import { resolvePlanningBreadcrumbs } from "../src/routes/breadcrumbs";
import {
  isRoutePreloaded,
  planningPreloadRoute,
  prefetchQueue,
} from "../src/routes/routePreloader";
import { DEFAULT_PLANNING_SETTINGS, planningSettings } from "../src/lib/planningSettings";
import {
  defineAppSettingsScope,
  getAppSettings,
  getPersonalSettings,
  registerAppSettingsScope,
} from "@hosanna/auth";
import {
  canEditPlanningSettingsTab,
  isPlanningSettingsTabDisabled,
  resolvePlanningSettingsTab,
} from "../src/utils/settingsAccess";
import { planningEventPath, planningHomePath } from "../src/routes/routePaths";

test("Planning home resolves to the organization dashboard", () => {
  assert.equal(planningHomePath("sample-church"), "/sample-church/home");
  assert.equal(planningEventPath("sample-church", "event-1"), "/sample-church/events/event-1");
});

test("Planning route preloader recognizes its main page destinations", () => {
  assert.equal(planningPreloadRoute("/org/home"), "home");
  assert.equal(planningPreloadRoute("/org/calendar"), "calendar");
  assert.equal(planningPreloadRoute("/org/events"), "events");
  assert.equal(planningPreloadRoute("/org/events/event-1"), "event-detail");
  assert.equal(planningPreloadRoute("/org/events/event-1?tab=details"), "event-detail");
  assert.equal(planningPreloadRoute("/org/services"), "services");
  assert.equal(planningPreloadRoute("/org/services/service-1"), "service-detail");
  assert.equal(planningPreloadRoute("/org/services/service-1?edit=true"), "service-detail");
  assert.equal(planningPreloadRoute("/org/analytics"), "analytics");
  assert.equal(planningPreloadRoute("/org/analytics?tab=setlist"), "analytics");
  assert.equal(planningPreloadRoute("/org/trash?from=services"), "trash");
  assert.equal(planningPreloadRoute("/org/settings"), "settings");
  assert.equal(planningPreloadRoute("/org/assignments"), null);
  assert.equal(planningPreloadRoute("/org/folders"), null);
});

test("Planning service breadcrumbs start at Home and navigate to ancestors", () => {
  const visited: string[] = [];
  const breadcrumbs = resolvePlanningBreadcrumbs({
    route: { kind: "service", id: "service-1", label: "Sunday" },
    labels: {
      home: "Home",
      calendar: "Calendar",
      events: "Events",
      services: "Services",
      analytics: "Analytics",
      trash: "Trash",
      settings: "Settings",
      missingService: "Service not found",
      missingEvent: "Event not found",
    },
    paths: {
      home: "/sample-church/home",
      calendar: "/sample-church/calendar",
      events: "/sample-church/events",
      services: "/sample-church/services",
      analytics: "/sample-church/analytics",
      trash: "/sample-church/trash",
      settings: "/sample-church/settings",
    },
    homePath: "/sample-church/home",
    navigate: (path) => visited.push(path),
  });

  assert.deepEqual(
    breadcrumbs.map(({ label, current }) => ({ label, current: Boolean(current) })),
    [
      { label: "Home", current: false },
      { label: "Services", current: false },
      { label: "Sunday", current: true },
    ],
  );
  breadcrumbs[0]?.onSelect?.();
  breadcrumbs[1]?.onSelect?.();
  assert.deepEqual(visited, ["/sample-church/home", "/sample-church/services"]);
});

test("Planning event detail breadcrumbs retain Events as the parent", () => {
  const breadcrumbs = resolvePlanningBreadcrumbs({
    route: { kind: "event", id: "event-1", label: "Christmas Eve", parent: "events" },
    labels: {
      home: "Home",
      calendar: "Calendar",
      events: "Events",
      services: "Services",
      analytics: "Analytics",
      trash: "Trash",
      settings: "Settings",
      missingService: "Service not found",
      missingEvent: "Event not found",
    },
    paths: {
      home: "/sample-church/home",
      calendar: "/sample-church/calendar",
      events: "/sample-church/events",
      services: "/sample-church/services",
      analytics: "/sample-church/analytics",
      trash: "/sample-church/trash",
      settings: "/sample-church/settings",
    },
    homePath: "/sample-church/home",
    navigate: () => {},
  });

  assert.deepEqual(
    breadcrumbs.map(({ label, current }) => ({ label, current: Boolean(current) })),
    [
      { label: "Home", current: false },
      { label: "Events", current: false },
      { label: "Christmas Eve", current: true },
    ],
  );

  const calendarCrumbs = resolvePlanningBreadcrumbs({
    route: { kind: "event", id: "event-1", label: "Christmas Eve", parent: "calendar" },
    labels: {
      home: "Home",
      calendar: "Calendar",
      events: "Events",
      services: "Services",
      analytics: "Analytics",
      trash: "Trash",
      settings: "Settings",
      missingService: "Service not found",
      missingEvent: "Event not found",
    },
    paths: {
      home: "/sample-church/home",
      calendar: "/sample-church/calendar",
      events: "/sample-church/events",
      services: "/sample-church/services",
      analytics: "/sample-church/analytics",
      trash: "/sample-church/trash",
      settings: "/sample-church/settings",
    },
    homePath: "/sample-church/home",
    navigate: () => {},
  });

  assert.deepEqual(
    calendarCrumbs.map(({ label }) => label),
    ["Home", "Calendar", "Christmas Eve"],
  );
});

test("Planning route preloader registers all routes for idle prefetch", () => {
  assert.equal(prefetchQueue.length, 10);
  assert.equal(isRoutePreloaded("/org/calendar"), false);
  assert.equal(isRoutePreloaded("/org/unknown"), false);
});

test("Planning settings scope defaults and updates local preferences", () => {
  assert.deepEqual(DEFAULT_PLANNING_SETTINGS, {
    sidebarCollapsed: false,
    showEventsInSidebar: true,
    calendarView: "month",
    weekStartsOn: 1,
    autoCreateEventOnServiceCreate: false,
    dashboardLayouts: {},
    dashboardPresets: {},
  });
  planningSettings.setKey("sidebarCollapsed", true);
  assert.equal(planningSettings.get().sidebarCollapsed, true);
  planningSettings.setKey("sidebarCollapsed", false);
  planningSettings.setKey("showEventsInSidebar", false);
  assert.equal(planningSettings.get().showEventsInSidebar, false);
  planningSettings.setKey("showEventsInSidebar", true);
  planningSettings.setKey("calendarView", "week");
  assert.equal(planningSettings.get().calendarView, "week");
  planningSettings.setKey("calendarView", "month");
  planningSettings.setKey("weekStartsOn", 0);
  assert.equal(planningSettings.get().weekStartsOn, 0);
  planningSettings.setKey("weekStartsOn", 1);
});

test("Planning settings scope does not leak into other apps", () => {
  const other = defineAppSettingsScope({
    id: "planning.test.other",
    defaults: { sidebarCollapsed: false },
  });
  registerAppSettingsScope(other);

  planningSettings.setKey("sidebarCollapsed", true);
  assert.equal(getAppSettings(other).sidebarCollapsed, false);
  assert.equal(getPersonalSettings().apps?.planning?.sidebarCollapsed, true);
  planningSettings.setKey("sidebarCollapsed", false);
  planningSettings.setKey("weekStartsOn", 0);
  assert.equal((getAppSettings(other) as Record<string, unknown>).weekStartsOn, undefined);
  assert.equal(getPersonalSettings().apps?.planning?.weekStartsOn, 0);
  planningSettings.setKey("weekStartsOn", 1);
});

test("Planning settings tabs enforce role and connection scope", () => {
  assert.equal(canEditPlanningSettingsTab("services", { canManage: false }), false);
  assert.equal(canEditPlanningSettingsTab("eventTypes", { canManage: false }), false);
  assert.equal(canEditPlanningSettingsTab("responsibilities", { canManage: false }), false);
  assert.equal(canEditPlanningSettingsTab("services", { canManage: true }), true);
  assert.equal(canEditPlanningSettingsTab("app", { canManage: false }), true);
  assert.equal(canEditPlanningSettingsTab("features", { canManage: false }), true);
  assert.equal(canEditPlanningSettingsTab("about", { canManage: false }), true);

  assert.equal(isPlanningSettingsTabDisabled("services", { online: false }), true);
  assert.equal(isPlanningSettingsTabDisabled("eventTypes", { online: false }), true);
  assert.equal(isPlanningSettingsTabDisabled("app", { online: false }), false);
  assert.equal(isPlanningSettingsTabDisabled("services", { online: true }), false);
});

test("Planning settings resolves unknown or unavailable tabs to the app tab", () => {
  assert.equal(resolvePlanningSettingsTab(null, { canManage: true, online: true }), "app");
  assert.equal(resolvePlanningSettingsTab("nope", { canManage: true, online: true }), "app");
  assert.equal(
    resolvePlanningSettingsTab("services", { canManage: true, online: true }),
    "services",
  );
  assert.equal(resolvePlanningSettingsTab("services", { canManage: true, online: false }), "app");
  assert.equal(
    resolvePlanningSettingsTab("responsibilities", { canManage: false, online: true }),
    "responsibilities",
  );
});
