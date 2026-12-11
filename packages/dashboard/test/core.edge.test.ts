// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  EMPTY_LAYOUT,
  addWidget,
  beginDashboardDraft,
  buildDefaultLayout,
  cancelDashboardDraft,
  commitDashboardDraft,
  createValidatedPersistence,
  createWidgetRegistry,
  deserializeLayout,
  isWidgetEligible,
  loadOrCreateDashboard,
  mergeNewEligibleWidgets,
  mobileOrder,
  normalizeLayout,
  removeWidget,
  serializeLayout,
  updateWidget,
  type DashboardContext,
  type DashboardLayout,
  type DashboardPersistence,
  type WidgetDefinition,
} from "../src/core/index.js";

const authApp = { id: "auth", status: "live", accessible: true };

function widget(overrides: Partial<WidgetDefinition> = {}): WidgetDefinition {
  return {
    id: "auth.recent",
    app: "auth",
    title: "recent.title",
    description: "recent.description",
    icon: "clock",
    minSize: { w: 2, h: 1 },
    defaultSize: { w: 4, h: 2 },
    maxSize: { w: 8, h: 6 },
    defaultFor: [{ role: "owner", priority: 10 }],
    ...overrides,
  };
}

const ownerContext: DashboardContext = {
  permissions: [],
  orgRole: "owner",
  apps: [authApp],
};

function layout(overrides: Partial<DashboardLayout> = {}): DashboardLayout {
  return { version: 1, items: [], hidden: [], seen: [], ...overrides };
}

describe("widget registry validation", () => {
  it("rejects blank widget ids, apps, titles, and descriptions", () => {
    assert.throws(() => createWidgetRegistry([widget({ id: "   " })]), /non-empty/);
    assert.throws(() => createWidgetRegistry([widget({ app: "" })]), /non-empty/);
    assert.throws(() => createWidgetRegistry([widget({ title: "  " })]), /non-empty/);
    assert.throws(() => createWidgetRegistry([widget({ description: "" })]), /non-empty/);
  });

  it("rejects non-positive, fractional, and oversized grid units", () => {
    for (const size of [
      { w: 0, h: 1 },
      { w: 1, h: 0 },
      { w: 1.5, h: 1 },
      { w: 1, h: -1 },
      { w: 13, h: 1 },
    ]) {
      assert.throws(
        () => createWidgetRegistry([widget({ minSize: size, defaultSize: size })]),
        /positive integer grid units|12-column grid/,
      );
    }
  });

  it("rejects inconsistent min, default, and max size constraints", () => {
    assert.throws(
      () =>
        createWidgetRegistry([widget({ minSize: { w: 5, h: 2 }, defaultSize: { w: 4, h: 2 } })]),
      /12-column grid/,
    );
    assert.throws(
      () =>
        createWidgetRegistry([widget({ minSize: { w: 2, h: 3 }, defaultSize: { w: 4, h: 2 } })]),
      /12-column grid/,
    );
    assert.throws(
      () =>
        createWidgetRegistry([widget({ maxSize: { w: 3, h: 2 }, defaultSize: { w: 4, h: 2 } })]),
      /12-column grid/,
    );
    assert.throws(
      () =>
        createWidgetRegistry([widget({ maxSize: { w: 4, h: 3 }, defaultSize: { w: 4, h: 4 } })]),
      /12-column grid/,
    );
  });

  it("exposes definitions in order and resolves by id", () => {
    const first = widget({ id: "a.one" });
    const second = widget({ id: "b.two", app: "b" });
    const registry = createWidgetRegistry([first], [second]);
    assert.deepEqual(registry.list(), [first, second]);
    assert.equal(registry.get("b.two"), second);
    assert.equal(registry.get("missing"), undefined);
  });
});

describe("widget eligibility", () => {
  it("requires a live accessible owning app", () => {
    const definition = widget();
    assert.equal(isWidgetEligible(definition, { ...ownerContext, apps: [] }), false);
    assert.equal(
      isWidgetEligible(definition, {
        ...ownerContext,
        apps: [{ id: "auth", status: "coming_soon", accessible: true }],
      }),
      false,
    );
    assert.equal(
      isWidgetEligible(definition, {
        ...ownerContext,
        apps: [{ id: "auth", status: "live", accessible: false }],
      }),
      false,
    );
    assert.equal(
      isWidgetEligible(definition, {
        ...ownerContext,
        apps: [{ id: "auth", status: "live" }],
      }),
      true,
    );
  });

  it("honours the enabled switch and every required permission", () => {
    assert.equal(isWidgetEligible(widget({ enabled: false }), ownerContext), false);
    const restricted = widget({ requires: ["billing.read", "billing.write"] });
    assert.equal(isWidgetEligible(restricted, ownerContext), false);
    assert.equal(
      isWidgetEligible(restricted, {
        ...ownerContext,
        permissions: ["billing.read"],
      }),
      false,
    );
    assert.equal(
      isWidgetEligible(restricted, {
        ...ownerContext,
        permissions: ["billing.read", "billing.write", "extra"],
      }),
      true,
    );
  });
});

describe("layout normalization edge cases", () => {
  const registry = createWidgetRegistry([widget()]);

  it("returns an empty layout for non-object input", () => {
    for (const input of [null, undefined, 1, "layout", true, []]) {
      const result = normalizeLayout(input, registry);
      assert.deepEqual(result.items, []);
      assert.deepEqual(result.hidden, []);
      assert.deepEqual(result.seen, []);
      assert.equal(result.version, EMPTY_LAYOUT.version);
    }
  });

  it("drops malformed items, duplicate ids, and duplicate singletons", () => {
    const result = normalizeLayout(
      {
        version: 1,
        hidden: [],
        seen: [],
        items: [
          null,
          [],
          { widget: "auth.recent" },
          { instanceId: "", widget: "auth.recent" },
          { instanceId: "one" },
          { instanceId: "one", widget: "auth.recent", x: 0, y: 0, w: 4, h: 2 },
          { instanceId: "one", widget: "auth.recent", x: 1, y: 1, w: 4, h: 2 },
        ],
      },
      createWidgetRegistry([widget({ singleton: true })]),
    );
    assert.deepEqual(
      result.items.map((item) => item.instanceId),
      ["one"],
    );
  });

  it("floors numeric fields, clamps negatives, and keeps unknown widgets", () => {
    const result = normalizeLayout(
      {
        version: 1,
        hidden: [],
        seen: [],
        items: [
          {
            instanceId: "future",
            widget: "future.widget",
            x: -5,
            y: -2.9,
            w: 2.7,
            h: Number.POSITIVE_INFINITY,
          },
          {
            instanceId: "known",
            widget: "auth.recent",
            x: 99,
            y: "3",
            w: 99,
            h: 99,
          },
        ],
      },
      registry,
    );
    const future = result.items.find((item) => item.instanceId === "future")!;
    assert.deepEqual([future.x, future.y, future.w, future.h], [0, 0, 2, 1]);
    const known = result.items.find((item) => item.instanceId === "known")!;
    assert.deepEqual([known.x, known.y, known.w, known.h], [4, 0, 8, 6]);
  });

  it("resolves collisions by pushing items down and sorts by position", () => {
    const result = normalizeLayout(
      {
        version: 1,
        hidden: [],
        seen: [],
        items: [
          { instanceId: "b", widget: "auth.recent", x: 0, y: 0, w: 12, h: 2 },
          { instanceId: "a", widget: "auth.recent", x: 0, y: 0, w: 6, h: 2 },
        ],
      },
      registry,
    );
    assert.deepEqual(
      result.items.map((item) => [item.instanceId, item.x, item.y]),
      [
        ["a", 0, 0],
        ["b", 0, 2],
      ],
    );
    assert.deepEqual(
      mobileOrder(result).map((item) => item.instanceId),
      ["a", "b"],
    );
  });

  it("deduplicates hidden and seen while dropping non-strings", () => {
    const result = normalizeLayout(
      {
        version: 1,
        items: [],
        hidden: ["a", "a", 1, null, "b"],
        seen: ["c", "c", {}, "d"],
      },
      registry,
    );
    assert.deepEqual(result.hidden, ["a", "b"]);
    assert.deepEqual(result.seen, ["c", "d"]);
  });

  it("normalizes versions below the current one and preserves newer ones", () => {
    assert.equal(normalizeLayout({ version: 0, items: [] }, registry).version, 1);
    assert.equal(normalizeLayout({ version: 9, items: [] }, registry).version, 9);
    assert.equal(normalizeLayout({ version: 1.9, items: [] }, registry).version, 1);
    assert.equal(normalizeLayout({ version: Number.NaN, items: [] }, registry).version, 1);
  });

  it("keeps unknown top-level and instance fields", () => {
    const result = normalizeLayout(
      {
        version: 1,
        items: [
          {
            instanceId: "x",
            widget: "auth.recent",
            x: 0,
            y: 0,
            w: 4,
            h: 2,
            extra: { keep: true },
          },
        ],
        hidden: [],
        seen: [],
        custom: "yes",
      },
      registry,
    );
    assert.equal(result.custom, "yes");
    assert.deepEqual(result.items[0]?.extra, { keep: true });
  });

  it("round trips and falls back to an empty layout for corrupt JSON", () => {
    const normalized = normalizeLayout(
      {
        version: 1,
        items: [{ instanceId: "x", widget: "auth.recent", x: 0, y: 0, w: 4, h: 2 }],
        hidden: [],
        seen: [],
      },
      registry,
    );
    assert.deepEqual(deserializeLayout(serializeLayout(normalized), registry), normalized);
    for (const text of ["", "{", "null", "[]", '"layout"']) {
      const result = deserializeLayout(text, registry);
      assert.deepEqual(result.items, []);
    }
  });

  it("orders mobile items by y, x, then instance id", () => {
    const result = mobileOrder(
      layout({
        items: [
          { instanceId: "z", widget: "w", x: 0, y: 1, w: 1, h: 1 },
          { instanceId: "b", widget: "w", x: 1, y: 0, w: 1, h: 1 },
          { instanceId: "a", widget: "w", x: 1, y: 0, w: 1, h: 1 },
          { instanceId: "c", widget: "w", x: 0, y: 0, w: 1, h: 1 },
        ],
      }),
    );
    assert.deepEqual(
      result.map((item) => item.instanceId),
      ["c", "a", "b", "z"],
    );
  });
});

describe("widget configuration normalization", () => {
  it("applies defaults, keeps unknown keys, and normalizes versions", () => {
    const definition = widget({
      config: {
        version: 2,
        defaults: { limit: 5, density: "comfortable" },
        schema: {
          fields: {
            limit: { type: "number", min: 1, max: 25 },
            density: { type: "string", enum: ["comfortable", "compact"] },
          },
        },
        migrations: [
          { from: 0, to: 1, renameFields: { count: "limit" } },
          { from: 1, to: 2, defaults: { density: "compact" } },
        ],
      },
    });
    const registry = createWidgetRegistry([definition]);
    const result = normalizeLayout(
      {
        version: 1,
        items: [
          {
            instanceId: "cfg",
            widget: definition.id,
            x: 0,
            y: 0,
            w: 4,
            h: 2,
            config: { count: 8, future: true },
            configVersion: 0,
          },
        ],
        hidden: [],
        seen: [],
      },
      registry,
    );
    const item = result.items[0]!;
    assert.deepEqual(item.config, { limit: 8, density: "compact", future: true });
    assert.equal(item.configVersion, 2);
  });

  it("resets invalid values to defaults or removes fields without defaults", () => {
    const definition = widget({
      config: {
        version: 1,
        defaults: { limit: 5, density: "comfortable" },
        schema: {
          fields: {
            limit: { type: "number", min: 1, max: 25 },
            density: { type: "string", enum: ["comfortable", "compact"] },
            flag: { type: "boolean" },
            label: { type: "string" },
          },
        },
      },
    });
    const registry = createWidgetRegistry([definition]);
    const result = normalizeLayout(
      {
        version: 1,
        items: [
          {
            instanceId: "cfg",
            widget: definition.id,
            x: 0,
            y: 0,
            w: 4,
            h: 2,
            config: { limit: 99, density: "wide", flag: "yes", label: 7, extra: 1 },
          },
        ],
        hidden: [],
        seen: [],
      },
      registry,
    );
    assert.deepEqual(result.items[0]?.config, { limit: 5, density: "comfortable", extra: 1 });
  });

  it("accepts config versions newer than the definition without rewriting them", () => {
    const definition = widget({
      config: { version: 1, defaults: { mode: "a" } },
    });
    const registry = createWidgetRegistry([definition]);
    const result = normalizeLayout(
      {
        version: 1,
        items: [
          {
            instanceId: "cfg",
            widget: definition.id,
            x: 0,
            y: 0,
            w: 4,
            h: 2,
            config: { mode: "future" },
            configVersion: 4,
          },
        ],
        hidden: [],
        seen: [],
      },
      registry,
    );
    assert.deepEqual(result.items[0]?.config, { mode: "future" });
    assert.equal(result.items[0]?.configVersion, 4);
  });

  it("copies raw config when the widget has no config definition", () => {
    const registry = createWidgetRegistry([widget()]);
    const config = { anything: true };
    const result = normalizeLayout(
      {
        version: 1,
        items: [{ instanceId: "x", widget: "auth.recent", x: 0, y: 0, w: 4, h: 2, config }],
        hidden: [],
        seen: [],
      },
      registry,
    );
    assert.deepEqual(result.items[0]?.config, { anything: true });
    assert.notEqual(result.items[0]?.config, config);
  });
});

describe("default layouts", () => {
  it("uses the full role list when provided and ignores orgRole", () => {
    const registry = createWidgetRegistry([
      widget({ id: "role.owner", defaultFor: [{ role: "owner", priority: 1 }] }),
      widget({ id: "role.member", defaultFor: [{ role: "member", priority: 1 }] }),
    ]);
    assert.deepEqual(
      buildDefaultLayout(
        { ...ownerContext, roles: ["member"], orgRole: "owner" },
        registry,
      ).items.map((item) => item.widget),
      ["role.member"],
    );
    assert.deepEqual(
      buildDefaultLayout({ ...ownerContext, roles: [], orgRole: "owner" }, registry).items,
      [],
    );
  });

  it("picks the highest priority role and breaks ties by widget id", () => {
    const registry = createWidgetRegistry([
      widget({
        id: "b.widget",
        defaultFor: [
          { role: "owner", priority: 5 },
          { role: "admin", priority: 9 },
        ],
      }),
      widget({
        id: "a.widget",
        defaultFor: [
          { role: "owner", priority: 5 },
          { role: "admin", priority: 9 },
        ],
      }),
      widget({ id: "c.widget", defaultFor: [{ role: "admin", priority: 8 }] }),
    ]);
    const result = buildDefaultLayout({ ...ownerContext, roles: ["owner", "admin"] }, registry);
    assert.deepEqual(
      result.items.map((item) => item.widget),
      ["a.widget", "b.widget", "c.widget"],
    );
    assert.deepEqual(result.seen, ["a.widget", "b.widget", "c.widget"]);
  });

  it("packs widgets into the twelve-column grid without overlap", () => {
    const registry = createWidgetRegistry([
      widget({ id: "a", defaultSize: { w: 8, h: 2 }, maxSize: { w: 12, h: 2 } }),
      widget({ id: "b", defaultSize: { w: 8, h: 2 }, maxSize: { w: 12, h: 2 } }),
      widget({ id: "c", defaultSize: { w: 4, h: 2 }, maxSize: { w: 4, h: 2 } }),
    ]);
    const result = buildDefaultLayout(ownerContext, registry);
    assert.deepEqual(
      result.items.map((item) => [item.widget, item.x, item.y]),
      [
        ["a", 0, 0],
        ["c", 8, 0],
        ["b", 0, 2],
      ],
    );
  });

  it("clones default configuration per instance", () => {
    const definition = widget({
      config: { defaults: { nested: { value: 1 } } },
    });
    const registry = createWidgetRegistry([definition]);
    const first = buildDefaultLayout(ownerContext, registry);
    (first.items[0]!.config!.nested as { value: number }).value = 99;
    const second = buildDefaultLayout(ownerContext, registry);
    assert.deepEqual(second.items[0]?.config, { nested: { value: 1 } });
  });
});

describe("merging newly eligible widgets", () => {
  const registry = createWidgetRegistry([
    widget({ id: "auth.known" }),
    widget({ id: "auth.hidden" }),
    widget({ id: "auth.singleton", singleton: true }),
    widget({ id: "auth.optional", defaultFor: undefined }),
    widget({ id: "billing.widget", requires: ["billing.read"] }),
  ]);
  const context: DashboardContext = {
    permissions: [],
    orgRole: "owner",
    apps: [authApp, { id: "billing", status: "live" }],
  };

  it("adds eligible widgets below existing content and records seen ids", () => {
    const result = mergeNewEligibleWidgets(
      layout({
        items: [{ instanceId: "known", widget: "auth.known", x: 0, y: 4, w: 4, h: 2 }],
        seen: ["auth.known"],
        hidden: ["auth.hidden"],
      }),
      context,
      registry,
    );
    assert.deepEqual(
      result.items.map((item) => [item.instanceId, item.y]),
      [
        ["known", 4],
        ["auth.singleton:introduced", 6],
      ],
    );
    assert.deepEqual(result.seen, ["auth.known", "auth.hidden", "auth.singleton", "auth.optional"]);
  });

  it("skips singletons that already exist and never duplicates seen widgets", () => {
    const result = mergeNewEligibleWidgets(
      layout({
        items: [{ instanceId: "custom", widget: "auth.singleton", x: 0, y: 0, w: 4, h: 2 }],
        seen: [],
      }),
      context,
      registry,
    );
    assert.equal(result.items.filter((item) => item.widget === "auth.singleton").length, 1);
    assert.deepEqual(
      result.items.map((item) => item.widget),
      ["auth.singleton", "auth.known", "auth.hidden"],
    );
    assert.deepEqual(result.seen, ["auth.known", "auth.hidden", "auth.singleton", "auth.optional"]);
  });
});

describe("layout operations", () => {
  const registry = createWidgetRegistry([
    widget({ id: "auth.one" }),
    widget({ id: "auth.single", singleton: true }),
  ]);

  it("adds widgets below occupied space and refuses unknown or duplicate singletons", () => {
    const base = layout({
      items: [{ instanceId: "one", widget: "auth.one", x: 0, y: 0, w: 4, h: 2 }],
    });
    assert.equal(addWidget(base, "missing", registry, "x"), base);
    const second = addWidget(base, "auth.one", registry, "two");
    assert.deepEqual(
      second.items.map((item) => [item.instanceId, item.x, item.y]),
      [
        ["one", 0, 0],
        ["two", 0, 2],
      ],
    );
    const added = addWidget(base, "auth.single", registry, "single");
    assert.deepEqual(
      added.items.map((item) => [item.instanceId, item.x, item.y]),
      [
        ["one", 0, 0],
        ["single", 0, 2],
      ],
    );
    assert.equal(addWidget(added, "auth.single", registry, "again"), added);
  });

  it("removes by instance id and leaves unknown ids untouched", () => {
    const base = layout({
      items: [
        { instanceId: "a", widget: "auth.one", x: 0, y: 0, w: 4, h: 2 },
        { instanceId: "b", widget: "auth.one", x: 4, y: 0, w: 4, h: 2 },
      ],
    });
    const removed = removeWidget(base, "a");
    assert.deepEqual(
      removed.items.map((item) => item.instanceId),
      ["b"],
    );
    assert.deepEqual(removeWidget(base, "missing"), base);
  });

  it("patches positions without allowing widget or instance identity changes", () => {
    const base = layout({
      items: [{ instanceId: "a", widget: "auth.one", x: 0, y: 0, w: 4, h: 2 }],
    });
    const updated = updateWidget(
      base,
      "a",
      { x: 6, y: 3, w: 3, h: 1, instanceId: "hijack", widget: "auth.single" },
      registry,
    );
    assert.deepEqual(updated.items[0], {
      instanceId: "a",
      widget: "auth.one",
      x: 6,
      y: 3,
      w: 3,
      h: 1,
    });
    assert.deepEqual(updateWidget(base, "missing", { x: 1 }, registry), base);
  });
});

describe("persistence helpers", () => {
  const registry = createWidgetRegistry([widget()]);
  const savedLayout = layout({
    items: [{ instanceId: "saved", widget: "auth.recent", x: 2, y: 1, w: 4, h: 2 }],
    seen: ["auth.recent"],
  });

  it("normalizes loads and saves through the validated wrapper", async () => {
    const writes: unknown[] = [];
    const persistence: DashboardPersistence = {
      load: async () => ({
        version: 1,
        items: [{ instanceId: "raw", widget: "auth.recent", x: 1.8, y: "2", w: 99, h: 0 }],
        hidden: [],
        seen: [],
      }),
      save: async (_organizationId, value) => {
        writes.push(value);
      },
    };
    const validated = createValidatedPersistence(persistence, registry);
    const loaded = await validated.load("org");
    assert.deepEqual([loaded?.items[0]?.x, loaded?.items[0]?.y], [1, 0]);
    await validated.save("org", layout({ items: [] }));
    assert.deepEqual(writes, [layout({ items: [] })]);
  });

  it("returns null from validated load when nothing is stored", async () => {
    const validated = createValidatedPersistence(
      { load: async () => null, save: async () => {} },
      registry,
    );
    assert.equal(await validated.load("org"), null);
  });

  it("creates and stores a default layout when nothing exists", async () => {
    const store = new Map<string, unknown>();
    const persistence: DashboardPersistence = {
      load: async (id) => store.get(id) ?? null,
      save: async (id, value) => {
        store.set(id, value);
      },
    };
    const result = await loadOrCreateDashboard({
      organizationId: "org",
      context: ownerContext,
      persistence,
      registry,
    });
    assert.equal(result.items[0]?.widget, "auth.recent");
    assert.deepEqual(store.get("org"), result);
  });

  it("merges new widgets and only saves when the normalized layout changes", async () => {
    let saves = 0;
    const persistence: DashboardPersistence = {
      load: async () => savedLayout,
      save: async () => {
        saves += 1;
      },
    };
    const result = await loadOrCreateDashboard({
      organizationId: "org",
      context: ownerContext,
      persistence,
      registry,
    });
    assert.equal(result.items.length, 1);
    assert.equal(saves, 0);

    const growingRegistry = createWidgetRegistry([widget(), widget({ id: "auth.new" })]);
    await loadOrCreateDashboard({
      organizationId: "org",
      context: ownerContext,
      persistence,
      registry: growingRegistry,
    });
    assert.equal(saves, 1);
  });

  it("clones drafts deeply and makes cancel independent of later edits", () => {
    const base = layout({
      items: [
        {
          instanceId: "a",
          widget: "auth.recent",
          x: 0,
          y: 0,
          w: 4,
          h: 2,
          config: { nested: { value: 1 } },
        },
      ],
    });
    const draft = beginDashboardDraft(base);
    assert.notEqual(draft.saved, base);
    assert.notEqual(draft.saved.items[0], base.items[0]);
    assert.notEqual(draft.draft.items[0]?.config, base.items[0]?.config);
    (draft.draft.items[0]!.config!.nested as { value: number }).value = 9;
    const cancelled = cancelDashboardDraft(draft);
    assert.equal((cancelled.items[0]?.config?.nested as { value: number }).value, 1);
    (cancelled.items[0]!.config!.nested as { value: number }).value = 7;
    assert.equal(
      (cancelDashboardDraft(draft).items[0]?.config?.nested as { value: number }).value,
      1,
    );
  });

  it("normalizes and writes a committed draft exactly once", async () => {
    const writes: DashboardLayout[] = [];
    const persistence: DashboardPersistence = {
      load: async () => null,
      save: async (_id, value) => {
        writes.push(value);
      },
    };
    const draft = layout({
      items: [{ instanceId: "a", widget: "auth.recent", x: -5, y: 2, w: 99, h: 0 }],
    });
    const committed = await commitDashboardDraft({
      organizationId: "org",
      draft,
      persistence,
      registry,
    });
    assert.equal(writes.length, 1);
    assert.deepEqual([committed.items[0]?.x, committed.items[0]?.w], [0, 8]);
    assert.deepEqual(writes[0], committed);
  });
});
