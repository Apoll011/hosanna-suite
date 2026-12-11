import assert from "node:assert/strict";
import { test } from "node:test";
import { listMissingWidgetRenderers } from "@hosanna/dashboard/react";
import { isWidgetEligible, normalizeLayout } from "@hosanna/dashboard/core";
import { authDashboardRegistry, authDashboardRenderers } from "../components/dashboard/registry";
import { dashboardPresetsForRoles, buildAuthDashboardPreset } from "../lib/dashboard/presets";

test("owner, admin, and member each have three starting dashboards", () => {
  for (const [roles, role] of [
    [["owner"], "owner"],
    [["org.admin"], "admin"],
    [["org.member"], "member"],
  ] as const) {
    const presets = dashboardPresetsForRoles(roles);
    assert.equal(presets.length, 3);
    assert.ok(presets.every((preset) => preset.role === role));
  }
});

const allPermissions = [
  "service.access",
  "song.access",
  "collection.access",
  "folder.access",
  "agenda.access",
  "billing.access",
  "library.health",
  "notification.sent",
];

const apps = [
  { id: "auth", status: "live" as const, accessible: true },
  { id: "music", status: "live" as const, accessible: true },
];

test("every role dashboard preset builds a valid non-overlapping layout", () => {
  for (const roles of [["owner"], ["org.admin"], ["org.member"]] as const) {
    const context = {
      permissions: allPermissions,
      orgRole: roles[0],
      roles,
      apps,
    };
    for (const preset of dashboardPresetsForRoles(roles)) {
      const layout = buildAuthDashboardPreset(preset, context);
      assert.equal(layout.items.length, preset.widgets.length, preset.id);
      for (const [index, item] of layout.items.entries()) {
        for (const other of layout.items.slice(index + 1)) {
          const overlaps =
            item.x < other.x + other.w &&
            item.x + item.w > other.x &&
            item.y < other.y + other.h &&
            item.y + item.h > other.y;
          assert.equal(overlaps, false, `${item.widget} overlaps ${other.widget}`);
        }
      }
    }
  }
});

test("retired widget instances are removed from saved dashboard layouts", () => {
  assert.equal(authDashboardRegistry.get("music.collection-checklist"), undefined);
  const layout = normalizeLayout(
    {
      version: 1,
      items: [
        { instanceId: "retired", widget: "music.collection-checklist", x: 0, y: 0, w: 4, h: 3 },
        { instanceId: "active", widget: "auth.profile", x: 0, y: 3, w: 4, h: 3 },
      ],
      hidden: ["music.collection-checklist"],
      seen: ["music.collection-checklist", "auth.profile"],
    },
    authDashboardRegistry,
  );
  assert.deepEqual(
    layout.items.map((item) => item.widget),
    ["auth.profile"],
  );
  assert.deepEqual(layout.hidden, []);
  assert.deepEqual(layout.seen, ["auth.profile"]);
});

test("every widget in authDashboardRegistry has a renderer and exposes all 10 Planning widgets", () => {
  assert.deepEqual(listMissingWidgetRenderers(authDashboardRegistry, authDashboardRenderers), []);
  const context = {
    permissions: allPermissions,
    orgRole: "owner",
    roles: ["owner"],
    apps,
  };
  for (const id of [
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
  ]) {
    const def = authDashboardRegistry.get(id);
    assert.ok(def, `missing widget definition ${id}`);
    assert.ok(authDashboardRenderers[id], `missing renderer ${id}`);
    assert.equal(isWidgetEligible(def, context), true, `${id} should be eligible`);
  }
});
