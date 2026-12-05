import assert from "node:assert/strict";
import { test } from "node:test";
import { planningDashboardRegistry } from "@hosanna/dashboard/catalogs/planning";
import { buildPlanningDashboardPreset, readTodoItems } from "../src/utils/dashboardModel";

test("each Planning dashboard preset has its own composition and personal todo list", () => {
  const presets = ["service-first", "event-first", "timeline-first"] as const;
  for (const preset of presets) {
    const layout = buildPlanningDashboardPreset(preset);
    assert.ok(layout.items.some((item) => item.widget === "planning.todo"));
    assert.ok(layout.items.some((item) => item.widget === "planning.schedule-chart"));
    assert.ok(layout.items.some((item) => item.widget === "planning.month-overview"));
    assert.ok(layout.items.length >= 8);
    assert.ok(!layout.items.some((item) => item.widget === "planning.event-attendance"));
    assert.equal(new Set(layout.items.map((item) => item.instanceId)).size, layout.items.length);
    for (const [index, item] of layout.items.entries()) {
      assert.ok(planningDashboardRegistry.get(item.widget), `unknown widget: ${item.widget}`);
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
  assert.notDeepEqual(
    buildPlanningDashboardPreset("service-first").items.map((item) => item.widget),
    buildPlanningDashboardPreset("event-first").items.map((item) => item.widget),
  );
  assert.notDeepEqual(
    buildPlanningDashboardPreset("event-first").items.map((item) => item.widget),
    buildPlanningDashboardPreset("timeline-first").items.map((item) => item.widget),
  );
});

test("todo data parser ignores malformed entries", () => {
  assert.deepEqual(
    readTodoItems({
      items: [
        { id: "one", title: "Prepare", done: false },
        { id: "bad", title: "Missing done" },
        null,
      ],
    }),
    [{ id: "one", title: "Prepare", done: false }],
  );
});
