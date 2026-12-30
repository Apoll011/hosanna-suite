// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Folder, Song } from "@hosanna/workspace-data/types";
import { canDropSelectionOnFolderTarget } from "../../src/lib/explorerDrop.js";

function makeFolder(id: string, parentId: string | null = null): Folder {
  return {
    id,
    name: id,
    parentId,
    color: "default",
    icon: "default",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function makeSong(id: string, folderId: string | null = null): Song {
  return {
    id,
    title: id,
    artist: "",
    content: "",
    folderId,
    path: "",
    tags: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("canDropSelectionOnFolderTarget", () => {
  const folders = [
    makeFolder("parent", null),
    makeFolder("child", "parent"),
    makeFolder("grandchild", "child"),
    makeFolder("sibling", "parent"),
  ];
  const songs = [
    makeSong("root-song", null),
    makeSong("parent-song", "parent"),
    makeSong("child-song", "child"),
  ];

  it("accepts single and multiple songs for folders and root", () => {
    assert.equal(
      canDropSelectionOnFolderTarget(
        { folderIds: [], songIds: ["child-song"] },
        "sibling",
        folders,
        songs,
      ),
      true,
    );
    assert.equal(
      canDropSelectionOnFolderTarget(
        { folderIds: [], songIds: ["child-song", "parent-song"] },
        null,
        folders,
        songs,
      ),
      true,
    );
  });

  it("rejects empty selections or songs already in the target folder", () => {
    assert.equal(
      canDropSelectionOnFolderTarget({ folderIds: [], songIds: [] }, "parent", folders, songs),
      false,
    );
    assert.equal(
      canDropSelectionOnFolderTarget(
        { folderIds: [], songIds: ["parent-song"] },
        "parent",
        folders,
        songs,
      ),
      false,
    );
    assert.equal(
      canDropSelectionOnFolderTarget(
        { folderIds: [], songIds: ["root-song"] },
        null,
        folders,
        songs,
      ),
      false,
    );
  });

  it("accepts mixed selections when at least one item would move", () => {
    assert.equal(
      canDropSelectionOnFolderTarget(
        { folderIds: [], songIds: ["parent-song", "child-song"] },
        "parent",
        folders,
        songs,
      ),
      true,
    );
  });

  it("rejects moving a folder into itself or one of its descendants", () => {
    assert.equal(
      canDropSelectionOnFolderTarget(
        { folderIds: ["child"], songIds: [] },
        "child",
        folders,
        songs,
      ),
      false,
    );
    assert.equal(
      canDropSelectionOnFolderTarget(
        { folderIds: ["child"], songIds: [] },
        "grandchild",
        folders,
        songs,
      ),
      false,
    );
  });

  it("accepts moving a folder to another parent or root", () => {
    assert.equal(
      canDropSelectionOnFolderTarget(
        { folderIds: ["child"], songIds: [] },
        "sibling",
        folders,
        songs,
      ),
      true,
    );
    assert.equal(
      canDropSelectionOnFolderTarget({ folderIds: ["child"], songIds: [] }, null, folders, songs),
      true,
    );
  });
});
