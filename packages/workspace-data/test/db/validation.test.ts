// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { HosanaDatabase } from "@hosanna/workspace-data/db/database";
import {
  ForeignKeyError,
  HierarchyCycleError,
  RequiredFieldError,
  SchemaValidationError,
  UniqueConstraintError,
  computeFolderSongPaths,
  computeSongPath,
  validateAgendaEventRules,
  validateBatchSongs,
  validateCollectionRules,
  validateFolderRename,
  validateFolderRules,
  validateServiceRules,
  validateSongMove,
  validateSongRules,
} from "@hosanna/workspace-data/db/validation";

type Folder = {
  id: string;
  name: string;
  parentId?: string | null;
  isDeleted?: boolean;
  _deleted?: boolean;
};

type Song = {
  id: string;
  title: string;
  path: string;
  folderId?: string | null;
  isDeleted?: boolean;
  _deleted?: boolean;
  artist?: string;
  content?: string;
  tags?: string[];
  collectionIds?: string[];
  createdAt?: string;
};

function fakeDatabase(seed: { folders?: Folder[]; songs?: Song[] } = {}) {
  const folders = [...(seed.folders ?? [])];
  const songs = [...(seed.songs ?? [])];
  const folderReads: string[] = [];
  const songReads: string[] = [];
  const songQueries: Array<Record<string, unknown>> = [];
  const findRows = (selector: Record<string, unknown>) =>
    songs.filter((song) => {
      for (const [key, condition] of Object.entries(selector)) {
        if (
          condition &&
          typeof condition === "object" &&
          "$ne" in condition &&
          (condition as { $ne: unknown }).$ne === true
        ) {
          if (song[key as keyof Song] === true) return false;
        } else if (song[key as keyof Song] !== condition) {
          return false;
        }
      }
      return true;
    });

  const db = {
    folders: {
      findOne(id: string) {
        folderReads.push(id);
        return { exec: async () => folders.find((folder) => folder.id === id) ?? null };
      },
    },
    songs: {
      findOne(id: string) {
        songReads.push(id);
        return { exec: async () => songs.find((song) => song.id === id) ?? null };
      },
      find(query: { selector?: Record<string, unknown> }) {
        const selector = query.selector ?? {};
        songQueries.push(selector);
        return { exec: async () => findRows(selector) };
      },
      getAllRaw() {
        return songs;
      },
    },
  } as unknown as HosanaDatabase;
  return { db, folders, songs, folderReads, songReads, songQueries };
}

describe("song paths and song rules", () => {
  it("uses explicit paths, root paths, and active folder names", async () => {
    const { db, folderReads } = fakeDatabase({ folders: [{ id: "f1", name: "Choir" }] });
    assert.equal(await computeSongPath(db, " Grace ", null), "Grace.pro");
    assert.equal(await computeSongPath(db, "Grace", null, " custom/path "), "custom/path");
    assert.equal(await computeSongPath(db, " Grace ", "f1"), "Choir/Grace.pro");
    assert.equal(
      await computeSongPath(db, "Grace", "f1", undefined, "New Name"),
      "New Name/Grace.pro",
    );
    assert.deepEqual(folderReads, ["f1"]);
  });

  it("rejects missing or soft-deleted folders when calculating paths", async () => {
    for (const folder of [
      undefined,
      { id: "f1", name: "Trash", isDeleted: true },
      { id: "f1", name: "Trash", _deleted: true },
    ]) {
      const { db } = fakeDatabase({ folders: folder ? [folder] : [] });
      await assert.rejects(computeSongPath(db, "Song", "f1"), (error: unknown) => {
        if (!(error instanceof ForeignKeyError)) return false;
        assert.equal(error.relation, "folder");
        assert.equal(error.foreignId, "f1");
        return true;
      });
    }
  });

  it("validates required song titles, path uniqueness, and update self-exclusion", async () => {
    const { db } = fakeDatabase({ songs: [{ id: "existing", title: "Song", path: "Song.pro" }] });
    await assert.rejects(validateSongRules(db, { title: "   " }), RequiredFieldError);
    await assert.rejects(validateSongRules(db, { title: "Song" }), (error: unknown) => {
      if (!(error instanceof UniqueConstraintError)) return false;
      assert.deepEqual(error.fields, ["orgId", "path"]);
      assert.equal(error.targetValue, "Song.pro");
      assert.match(error.message, /root level/);
      return true;
    });
    assert.deepEqual(await validateSongRules(db, { id: "existing", title: "Song" }), {
      path: "Song.pro",
      folderId: null,
    });
    assert.deepEqual(
      await validateSongRules(db, { title: "Custom", path: "Custom/Explicit.pro", folderId: null }),
      { path: "Custom/Explicit.pro", folderId: null },
    );
  });

  it("computes only changed active song paths in a renamed folder", async () => {
    const { db, songQueries } = fakeDatabase({
      songs: [
        { id: "one", title: "One", path: "Old/One.pro", folderId: "f1" },
        { id: "same", title: "Same", path: "New/Same.pro", folderId: "f1" },
        {
          id: "deleted",
          title: "Deleted",
          path: "Old/Deleted.pro",
          folderId: "f1",
          _deleted: true,
        },
      ],
    });
    const changed = await computeFolderSongPaths(db, "f1", { folderNameOverride: "New" });
    assert.deepEqual(
      changed.map(({ doc, newPath }) => [doc.id, newPath]),
      [["one", "New/One.pro"]],
    );
    assert.deepEqual(songQueries[0], {
      folderId: "f1",
      isDeleted: { $ne: true },
      _deleted: { $ne: true },
    });
  });
});

describe("folder and collection rules", () => {
  it("validates folder names and permits name-free partial patches", async () => {
    const { db } = fakeDatabase();
    await assert.rejects(validateFolderRules(db, { name: "  " }), RequiredFieldError);
    await validateFolderRules(db, {}, { partial: true });
    await assert.rejects(validateFolderRules(db, {}, { partial: false }), RequiredFieldError);
    await validateFolderRules(db, { name: "Folder", parentId: null });
  });

  it("rejects self-parenting, missing parents, and moving a parent under a descendant", async () => {
    const { db } = fakeDatabase({
      folders: [
        { id: "parent", name: "Parent" },
        { id: "child", name: "Child", parentId: "parent" },
      ],
    });
    await assert.rejects(
      validateFolderRules(db, { id: "parent", name: "Parent", parentId: "parent" }),
      HierarchyCycleError,
    );
    await assert.rejects(
      validateFolderRules(db, { id: "parent", name: "Parent", parentId: "missing" }),
      ForeignKeyError,
    );
    await assert.rejects(
      validateFolderRules(db, { id: "parent", name: "Parent", parentId: "child" }),
      HierarchyCycleError,
    );
    await validateFolderRules(db, { id: "child", name: "Renamed", parentId: "parent" });
  });

  it("stops walking a pre-existing cyclic hierarchy without looping forever", async () => {
    const { db, folderReads } = fakeDatabase({
      folders: [
        { id: "a", name: "A", parentId: "b" },
        { id: "b", name: "B", parentId: "a" },
      ],
    });
    await validateFolderRules(db, { id: "outside", name: "Outside", parentId: "a" });
    assert.deepEqual(folderReads, ["a", "b"]);
  });

  it("validates collection names", async () => {
    await assert.rejects(
      validateCollectionRules(fakeDatabase().db, { name: "  " }),
      RequiredFieldError,
    );
    await validateCollectionRules(fakeDatabase().db, { name: "Collection" });
  });

  it("validates folder rename existence, recalculated paths, and conflict targets", async () => {
    const missing = fakeDatabase();
    await assert.rejects(validateFolderRename(missing.db, "missing", "New"), ForeignKeyError);

    const valid = fakeDatabase({
      folders: [{ id: "f1", name: "Old" }],
      songs: [{ id: "s1", title: "Song", path: "Old/Song.pro", folderId: "f1" }],
    });
    const renamed = await validateFolderRename(valid.db, "f1", " New ");
    assert.equal(renamed.folderDoc.name, "Old");
    assert.deepEqual(
      renamed.songsToUpdate.map(({ newPath }) => newPath),
      ["New/Song.pro"],
    );

    const conflict = fakeDatabase({
      folders: [{ id: "f1", name: "Old" }],
      songs: [
        { id: "s1", title: "Song", path: "Old/Song.pro", folderId: "f1" },
        { id: "s2", title: "Song", path: "New/Song.pro" },
      ],
    });
    await assert.rejects(validateFolderRename(conflict.db, "f1", "New"), UniqueConstraintError);
  });
});

describe("song move and service/event rules", () => {
  it("validates source songs, target folders, and destination uniqueness", async () => {
    const { db } = fakeDatabase({
      folders: [{ id: "f1", name: "Worship" }],
      songs: [
        { id: "s1", title: "Song", path: "Song.pro" },
        { id: "s2", title: "Song", path: "Worship/Song.pro" },
      ],
    });
    await assert.rejects(validateSongMove(db, "missing", null), ForeignKeyError);
    await assert.rejects(validateSongMove(db, "s1", "missing"), ForeignKeyError);
    await assert.rejects(validateSongMove(db, "s1", "f1"), UniqueConstraintError);
    const moved = await validateSongMove(db, "s1", null, "custom.pro");
    assert.equal(moved.songDoc.id, "s1");
    assert.equal(moved.newPath, "custom.pro");
  });

  it("allows partial service updates, validates full names, and checks dates", () => {
    assert.throws(() => validateServiceRules({ name: "  " }), RequiredFieldError);
    validateServiceRules({}, { partial: true });
    assert.throws(
      () => validateServiceRules({ name: "Service", date: "not-a-date" }),
      (error: unknown) => error instanceof SchemaValidationError && error.code === "INVALID_DATE",
    );
    validateServiceRules({ name: "Service", date: new Date("2026-10-01").toISOString() });
  });

  it("validates required agenda event fields and time/date formats", () => {
    const valid = {
      title: "Sunday service",
      date: "2026-10-01",
      type: "Service",
      time: "10:30",
      durationMinutes: 0,
    };
    assert.throws(() => validateAgendaEventRules({ ...valid, title: " " }), RequiredFieldError);
    assert.throws(
      () => validateAgendaEventRules({ ...valid, date: "2026-1-1" }),
      SchemaValidationError,
    );
    assert.throws(
      () => validateAgendaEventRules({ ...valid, date: "2026-02-31" }),
      SchemaValidationError,
    );
    assert.doesNotThrow(() => validateAgendaEventRules({ ...valid, date: "2024-02-29" }));
    assert.throws(() => validateAgendaEventRules({ ...valid, type: "" }), RequiredFieldError);
    assert.throws(
      () => validateAgendaEventRules({ ...valid, time: "24:00" }),
      SchemaValidationError,
    );
    assert.throws(
      () => validateAgendaEventRules({ ...valid, time: "12:60" }),
      SchemaValidationError,
    );
    assert.throws(
      () => validateAgendaEventRules({ ...valid, time: "9:30" }),
      SchemaValidationError,
    );
    assert.throws(
      () => validateAgendaEventRules({ ...valid, durationMinutes: -1 }),
      RequiredFieldError,
    );
    assert.throws(
      () => validateAgendaEventRules({ ...valid, durationMinutes: Number.NaN }),
      RequiredFieldError,
    );
    assert.throws(
      () => validateAgendaEventRules({ ...valid, durationMinutes: Number.POSITIVE_INFINITY }),
      RequiredFieldError,
    );
    assert.doesNotThrow(() => validateAgendaEventRules(valid));
  });
});

describe("batch song validation", () => {
  it("normalizes songs, reuses folder reads, and reports progress", async () => {
    const { db, folderReads } = fakeDatabase({
      folders: [{ id: "f1", name: "Worship" }],
    });
    const progress: Array<[number, number]> = [];
    const result = await validateBatchSongs(
      db,
      [
        { id: "a", title: " Song A ", folderId: "f1", artist: "Artist" },
        { id: "b", title: "Song B", folderId: "f1", collectionIds: ["c1"] },
      ],
      { onProgress: (done, total) => progress.push([done, total]) },
    );
    assert.deepEqual(folderReads, ["f1"]);
    assert.deepEqual(
      result.map(({ path, folderId }) => [path, folderId]),
      [
        ["Worship/Song A.pro", "f1"],
        ["Worship/Song B.pro", "f1"],
      ],
    );
    assert.equal(result[0]?.artist, "Artist");
    assert.deepEqual(result[1]?.collectionIds, ["c1"]);
    assert.deepEqual(progress, [
      [1, 2],
      [2, 2],
    ]);
  });

  it("rejects blank titles, missing folders, and duplicate paths in input or database", async () => {
    const blank = fakeDatabase();
    await assert.rejects(validateBatchSongs(blank.db, [{ title: "  " }]), RequiredFieldError);

    const missingFolder = fakeDatabase();
    await assert.rejects(
      validateBatchSongs(missingFolder.db, [{ title: "Song", folderId: "gone" }]),
      ForeignKeyError,
    );

    const duplicateInput = fakeDatabase();
    await assert.rejects(
      validateBatchSongs(duplicateInput.db, [{ title: "Same" }, { title: "Same" }]),
      UniqueConstraintError,
    );

    const duplicateDatabase = fakeDatabase({
      songs: [{ id: "existing", title: "Song", path: "Song.pro" }],
    });
    await assert.rejects(
      validateBatchSongs(duplicateDatabase.db, [{ title: "Song" }]),
      UniqueConstraintError,
    );
  });
});
