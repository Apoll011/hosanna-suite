import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildPlanningDashboardPreset,
  movePlanningWidget,
  readTodoItems,
} from "../src/utils/dashboardModel";

test("each Planning dashboard preset has its own composition and personal todo list", () => {
  const presets = ["service-first", "event-first", "timeline-first"] as const;
  for (const preset of presets) {
    const layout = buildPlanningDashboardPreset(preset);
    assert.ok(layout.items.some((item) => item.widget === "planning.todo"));
    assert.ok(!layout.items.some((item) => item.widget === "planning.event-attendance"));
    assert.equal(new Set(layout.items.map((item) => item.instanceId)).size, layout.items.length);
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

test("keyboard ordering preserves each widget instance and supports boundaries", () => {
  const layout = buildPlanningDashboardPreset("service-first");
  const moved = movePlanningWidget(layout, layout.items[1]!.instanceId, "up");
  assert.equal(moved.items[0]?.instanceId, layout.items[1]?.instanceId);
  assert.equal(movePlanningWidget(layout, layout.items[0]!.instanceId, "up"), layout);
  assert.equal(movePlanningWidget(layout, layout.items.at(-1)!.instanceId, "down"), layout);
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
