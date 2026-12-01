// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildSongbookImportPlan } from "../../../../src/lib/import/songbook/plan.js";
import { parseSongbookBackupJson } from "../../../../src/lib/import/songbook/parse.js";

const doc = parseSongbookBackupJson(
  `SongbookPro\n${JSON.stringify({
    folders: [
      { Id: 1, Name: "Worship/Team", Order: 1 },
      { Id: 2, Name: "Advent", Order: 2 },
      { Id: 3, Name: "Empty", Order: 3 },
    ],
    songs: [
      { Id: 1, Name: "Grace", Author: "Ada", Content: "[C]Grace", _folders: [1, 2] },
      { Id: 2, Name: "Grace", Author: "Ada", Content: "[G]Grace", _folders: [1] },
      { Id: 3, Name: "Unfiled", Author: "Guest", Content: "Line" },
      { Id: 4, Name: "Other", Author: "Guest", Content: "Line", _folders: [99] },
    ],
  })}`,
);

describe("SongbookPro import planning", () => {
  it("returns an empty plan and counts all source songs as skipped when nothing is selected", () => {
    assert.deepEqual(
      buildSongbookImportPlan(doc, { selectedSetlistIds: [], alsoCreateCollections: true }),
      {
        alsoCreateCollections: true,
        folders: [],
        collections: [],
        songs: [],
        skipped: 4,
      },
    );
  });

  it("ignores selections without songs and skips songs outside selected setlists", () => {
    const plan = buildSongbookImportPlan(doc, {
      selectedSetlistIds: [3, 404],
      alsoCreateCollections: true,
    });
    assert.deepEqual(plan.folders, []);
    assert.deepEqual(plan.collections, []);
    assert.deepEqual(plan.songs, []);
    assert.equal(plan.skipped, 4);
  });

  it("plans folder and collection memberships, preserves selection order, and creates unique paths", () => {
    const plan = buildSongbookImportPlan(doc, {
      selectedSetlistIds: [2, 1],
      alsoCreateCollections: true,
    });
    assert.deepEqual(plan.folders, [
      { key: "setlist:2", name: "Advent" },
      { key: "setlist:1", name: "Worship/Team" },
    ]);
    assert.deepEqual(plan.collections, plan.folders);
    assert.equal(plan.skipped, 2);
    assert.deepEqual(
      plan.songs.map(({ path, folderKey, collectionKeys }) => [path, folderKey, collectionKeys]),
      [
        ["Worship_Team/Grace.pro", "setlist:1", ["setlist:1", "setlist:2"]],
        ["Worship_Team/Grace (2).pro", "setlist:1", ["setlist:1"]],
      ],
    );
    assert.deepEqual(plan.songs[0], {
      title: "Grace",
      artist: "Ada",
      content: expectContent(doc, 1),
      tags: ["SongbookPro"],
      song_number: null,
      path: "Worship_Team/Grace.pro",
      folderKey: "setlist:1",
      collectionKeys: ["setlist:1", "setlist:2"],
      createdAt: undefined,
    });
  });

  it("omits collection references when the collection option is disabled", () => {
    const plan = buildSongbookImportPlan(doc, {
      selectedSetlistIds: [1, 2, 0],
      alsoCreateCollections: false,
    });
    assert.deepEqual(plan.collections, []);
    assert.equal(plan.songs.length, 3);
    assert.ok(plan.songs.every((song) => song.collectionKeys.length === 0));
    assert.equal(
      plan.songs.find((song) => song.folderKey === "setlist:0")?.path,
      "Unfiled/Unfiled.pro",
    );
  });

  it("does not create collections for stale selected setlists", () => {
    const plan = buildSongbookImportPlan(doc, {
      selectedSetlistIds: [1, 404],
      alsoCreateCollections: true,
    });
    assert.deepEqual(plan.collections, [{ key: "setlist:1", name: "Worship/Team" }]);
    assert.equal(plan.songs.length, 2);
    assert.equal(plan.skipped, 2);
  });
});

function expectContent(source: typeof doc, id: number): string {
  const song = source.songs.find((item) => item.id === id)!;
  return `{title: ${song.name}}\n{artist: ${song.author}}\n\n${song.content}\n`;
}
