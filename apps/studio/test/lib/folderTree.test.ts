// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Folder } from "@hosanna/workspace-data/types";
import {
  buildFolderTree,
  computeDisabledMoveFolderIds,
  getCyclicFolderIds,
  getFolderAncestors,
  getFolderDescendantIds,
} from "../../src/lib/folderTree.js";

function makeFolder(id: string, parentId: string | null = null, name = id): Folder {
  return {
    id,
    name,
    parentId,
    color: "default",
    icon: "default",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("studio folderTree helpers", () => {
  it("builds valid nested folders and ancestors", () => {
    const folders = [
      makeFolder("root-1", null, "Root"),
      makeFolder("child-1", "root-1", "Child"),
      makeFolder("leaf-1", "child-1", "Leaf"),
    ];

    const tree = buildFolderTree(folders);
    assert.equal(tree.length, 1);
    assert.equal(tree[0].folder.id, "root-1");
    assert.equal(tree[0].children[0].folder.id, "child-1");
    assert.equal(tree[0].children[0].children[0].folder.id, "leaf-1");

    const ancestors = getFolderAncestors("leaf-1", folders);
    assert.deepEqual(
      ancestors.map((f) => f.id),
      ["root-1", "child-1", "leaf-1"],
    );

    const descendants = getFolderDescendantIds("root-1", folders);
    assert.deepEqual([...descendants], ["root-1", "child-1", "leaf-1"]);
    assert.equal(getCyclicFolderIds(folders).size, 0);
  });

  it("handles two-node cycles without crashing or hanging", () => {
    const folders = [
      makeFolder("a", "b", "MCP Loop Demo - A"),
      makeFolder("b", "a", "MCP Loop Demo - B"),
      makeFolder("safe", null, "Safe"),
    ];

    const tree = buildFolderTree(folders);
    assert.deepEqual(
      tree.map((n) => n.folder.id),
      ["safe"],
    );

    const cyclic = getCyclicFolderIds(folders);
    assert.deepEqual([...cyclic].sort(), ["a", "b"]);

    const disabled = computeDisabledMoveFolderIds(["a"], folders);
    assert.deepEqual([...disabled].sort(), ["a", "b"]);

    const ancestors = getFolderAncestors("a", folders);
    assert.deepEqual(
      ancestors.map((f) => f.id),
      ["b", "a"],
    );
  });

  it("handles deeper cycles and descendants of cycles safely", () => {
    const folders = [
      makeFolder("a", "c"),
      makeFolder("b", "a"),
      makeFolder("c", "b"),
      makeFolder("d", "a"),
      makeFolder("ok", null),
    ];

    const cyclic = getCyclicFolderIds(folders);
    assert.deepEqual([...cyclic].sort(), ["a", "b", "c", "d"]);

    const disabled = computeDisabledMoveFolderIds(["a"], folders);
    assert.deepEqual([...disabled].sort(), ["a", "b", "c", "d"]);

    const ancestors = getFolderAncestors("d", folders);
    assert.equal(ancestors.length, 4);
  });

  it("handles repeated folder references without duplicate traversal", () => {
    const dupA = makeFolder("a", null, "A");
    const dupB = makeFolder("b", "a", "B");
    const folders = [dupA, dupA, dupB, dupB];

    const tree = buildFolderTree(folders);
    assert.equal(tree.length, 1);
    assert.equal(tree[0].children.length, 1);
    assert.equal(tree[0].children[0].folder.id, "b");
  });
});
