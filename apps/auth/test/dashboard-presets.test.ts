import assert from "node:assert/strict";
import { test } from "node:test";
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
