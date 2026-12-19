import assert from "node:assert/strict";
import test from "node:test";
import { gridstackLayout } from "../src/adapters/gridstack/layout.js";
import { applyWidgetGeometry, normalizeLayout, type DashboardLayout } from "../src/core/index.js";
import { authDashboardRegistry } from "../src/catalogs/auth.js";
import { planningDashboardRegistry } from "../src/catalogs/planning.js";

const layout: DashboardLayout = {
  version: 1,
  hidden: [],
  seen: ["one", "two", "three"],
  items: [
    { instanceId: "one", widget: "auth.favorites", x: 0, y: 0, w: 4, h: 2 },
    { instanceId: "two", widget: "auth.app-launcher", x: 4, y: 0, w: 8, h: 3 },
    { instanceId: "three", widget: "auth.todo", x: 0, y: 3, w: 4, h: 3 },
  ],
};

function itemIds(value: DashboardLayout): string[] {
  return value.items.map((item) => item.instanceId);
}

function item(value: DashboardLayout, instanceId: string) {
  return value.items.find((candidate) => candidate.instanceId === instanceId)!;
}

test("grid changes update only the reported nodes and keep every other widget", () => {
  const moved = gridstackLayout([{ id: "two", x: 0, y: 3, w: 6, h: 4 }], layout);
  assert.deepEqual(itemIds(moved), ["one", "two", "three"]);
  assert.deepEqual(
    [item(moved, "two").x, item(moved, "two").y, item(moved, "two").w, item(moved, "two").h],
    [0, 3, 6, 4],
  );
  assert.deepEqual(item(moved, "one"), item(layout, "one"));
  assert.deepEqual(item(moved, "three"), item(layout, "three"));
});

test("repeated moves and resizes preserve the complete collection and saved geometry", () => {
  let current = gridstackLayout([{ id: "one", x: 8, y: 0, w: 4, h: 2 }], layout);
  current = gridstackLayout([{ id: "three", x: 0, y: 3, w: 6, h: 5 }], current);
  current = gridstackLayout(
    [
      { id: "one", x: 8, y: 6, w: 4, h: 3 },
      { id: "three", x: 0, y: 3, w: 6, h: 4 },
    ],
    current,
  );
  assert.deepEqual(itemIds(current), ["one", "two", "three"]);
  assert.deepEqual(
    [
      item(current, "one").x,
      item(current, "one").y,
      item(current, "one").w,
      item(current, "one").h,
    ],
    [8, 6, 4, 3],
  );
  assert.deepEqual(
    [
      item(current, "three").x,
      item(current, "three").y,
      item(current, "three").w,
      item(current, "three").h,
    ],
    [0, 3, 6, 4],
  );
  const saved = normalizeLayout(current, authDashboardRegistry);
  assert.deepEqual(new Set(itemIds(saved)), new Set(["one", "two", "three"]));
  assert.deepEqual(
    [item(saved, "one").x, item(saved, "one").y, item(saved, "one").w, item(saved, "one").h],
    [8, 6, 4, 3],
  );
});

test("unknown grid nodes are ignored instead of replacing the layout", () => {
  const changed = gridstackLayout([{ id: "missing", x: 0, y: 0, w: 2, h: 2 }], layout);
  assert.equal(changed, layout);
});

for (const [name, registry] of [
  ["Auth", authDashboardRegistry],
  ["Planning", planningDashboardRegistry],
] as const) {
  test(`${name} editor merges geometry into the full draft and saves every widget`, () => {
    const full: DashboardLayout = {
      version: 1,
      hidden: [],
      seen: registry.list().map((definition) => definition.id),
      items: registry.list().map((definition, index) => ({
        instanceId: `${definition.id}:1`,
        widget: definition.id,
        x: index % 2 === 0 ? 0 : 6,
        y: index * 2,
        ...definition.defaultSize,
      })),
    };
    const visible = { ...full, items: full.items.slice(0, 2) };
    let changed = gridstackLayout(
      [{ id: visible.items[0]!.instanceId, x: 6, y: 4, w: 6, h: 2 }],
      visible,
    );
    changed = gridstackLayout(
      [{ id: visible.items[1]!.instanceId, x: 0, y: 6, w: 4, h: 2 }],
      changed,
    );
    const merged = applyWidgetGeometry(full, changed.items);
    assert.equal(merged.items.length, full.items.length);
    assert.deepEqual(itemIds(merged), itemIds(full));
    assert.deepEqual(
      [
        item(merged, visible.items[0]!.instanceId).x,
        item(merged, visible.items[0]!.instanceId).y,
        item(merged, visible.items[0]!.instanceId).w,
        item(merged, visible.items[0]!.instanceId).h,
      ],
      [6, 4, 6, 2],
    );
    const saved = normalizeLayout(merged, registry);
    assert.equal(saved.items.length, full.items.length);
    assert.deepEqual(new Set(itemIds(saved)), new Set(itemIds(full)));
  });
}
