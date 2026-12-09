// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isSingleClickOpen,
  resolveExplorerCheckboxToggle,
  resolveExplorerItemClick,
} from "../../src/lib/explorerSelection";
import { DEFAULT_STUDIO_SETTINGS, studioSettingsScope } from "../../src/lib/studioSettings";

describe("studioSettings open behavior defaults", () => {
  it("defaults explorerOpenBehavior to single click", () => {
    assert.equal(DEFAULT_STUDIO_SETTINGS.explorerOpenBehavior, "single");
    assert.equal(studioSettingsScope.defaults.explorerOpenBehavior, "single");
  });

  it("migrates flat root explorerOpenBehavior into the studio scope", () => {
    const migrated = studioSettingsScope.migrateFromRoot?.({
      explorerOpenBehavior: "double",
    });
    assert.deepEqual(migrated, { explorerOpenBehavior: "double" });
  });
});

describe("resolveExplorerItemClick", () => {
  const orderedIds = ["a", "b", "c", "d"];

  it("opens on plain click in single-click mode", () => {
    assert.equal(isSingleClickOpen("single"), true);
    assert.equal(isSingleClickOpen(undefined), true);

    const outcome = resolveExplorerItemClick({
      id: "b",
      orderedIds,
      selectedIds: new Set(["a"]),
      lastClickedId: "a",
      openBehavior: "single",
      ctrlOrMeta: false,
      shiftKey: false,
    });
    assert.deepEqual(outcome, { type: "open", id: "b" });
  });

  it("selects on plain click in double-click mode", () => {
    assert.equal(isSingleClickOpen("double"), false);

    const outcome = resolveExplorerItemClick({
      id: "b",
      orderedIds,
      selectedIds: new Set(["a"]),
      lastClickedId: "a",
      openBehavior: "double",
      ctrlOrMeta: false,
      shiftKey: false,
    });
    assert.equal(outcome.type, "select");
    if (outcome.type === "select") {
      assert.deepEqual(Array.from(outcome.selectedIds), ["b"]);
      assert.equal(outcome.lastClickedId, "b");
    }
  });

  it("toggles selection on Ctrl/Meta+click in single-click mode without opening", () => {
    const first = resolveExplorerItemClick({
      id: "b",
      orderedIds,
      selectedIds: new Set(["a"]),
      lastClickedId: "a",
      openBehavior: "single",
      ctrlOrMeta: true,
      shiftKey: false,
    });
    assert.equal(first.type, "select");
    if (first.type === "select") {
      assert.deepEqual(Array.from(first.selectedIds), ["a", "b"]);
    }

    const second = resolveExplorerItemClick({
      id: "a",
      orderedIds,
      selectedIds: new Set(["a", "b"]),
      lastClickedId: "b",
      openBehavior: "single",
      ctrlOrMeta: true,
      shiftKey: false,
    });
    assert.equal(second.type, "select");
    if (second.type === "select") {
      assert.deepEqual(Array.from(second.selectedIds), ["b"]);
    }
  });

  it("selects range on Shift+click in single-click mode without opening even without prior anchor", () => {
    const noAnchor = resolveExplorerItemClick({
      id: "b",
      orderedIds,
      selectedIds: new Set(),
      lastClickedId: null,
      openBehavior: "single",
      ctrlOrMeta: false,
      shiftKey: true,
    });
    assert.equal(noAnchor.type, "select");
    if (noAnchor.type === "select") {
      assert.deepEqual(Array.from(noAnchor.selectedIds), ["b"]);
      assert.equal(noAnchor.lastClickedId, "b");
    }

    const withAnchor = resolveExplorerItemClick({
      id: "d",
      orderedIds,
      selectedIds: new Set(["b"]),
      lastClickedId: "b",
      openBehavior: "single",
      ctrlOrMeta: false,
      shiftKey: true,
    });
    assert.equal(withAnchor.type, "select");
    if (withAnchor.type === "select") {
      assert.deepEqual(Array.from(withAnchor.selectedIds), ["b", "c", "d"]);
      assert.equal(withAnchor.lastClickedId, "d");
    }
  });
});

describe("resolveExplorerCheckboxToggle", () => {
  const orderedIds = ["a", "b", "c", "d"];

  it("adds and removes items independently without clearing existing selections", () => {
    const added = resolveExplorerCheckboxToggle({
      id: "c",
      orderedIds,
      selectedIds: new Set(["a"]),
      lastClickedId: "a",
      shiftKey: false,
    });
    assert.deepEqual(Array.from(added.selectedIds), ["a", "c"]);
    assert.equal(added.lastClickedId, "c");

    const removed = resolveExplorerCheckboxToggle({
      id: "a",
      orderedIds,
      selectedIds: added.selectedIds,
      lastClickedId: added.lastClickedId,
      shiftKey: false,
    });
    assert.deepEqual(Array.from(removed.selectedIds), ["c"]);
  });

  it("adds a range on Shift+checkbox toggle", () => {
    const ranged = resolveExplorerCheckboxToggle({
      id: "d",
      orderedIds,
      selectedIds: new Set(["b"]),
      lastClickedId: "b",
      shiftKey: true,
    });
    assert.deepEqual(Array.from(ranged.selectedIds), ["b", "c", "d"]);
    assert.equal(ranged.lastClickedId, "d");
  });
});
