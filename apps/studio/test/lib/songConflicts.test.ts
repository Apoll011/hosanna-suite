import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clearSongConflict,
  publishSongConflict,
  subscribeSongConflict,
  type SongConflict,
} from "../../src/lib/songConflicts";
import type { Song } from "@hosanna/workspace-data/types";

function conflict(id: string, content: string): SongConflict {
  const song = { id, content } as Song;
  return { local: song, server: song };
}

describe("song conflict queue", () => {
  it("keeps conflicts for multiple songs until each is explicitly resolved", () => {
    const snapshots: SongConflict[][] = [];
    const unsubscribe = subscribeSongConflict((items) => snapshots.push(items));

    publishSongConflict(conflict("song-a", "mine-a"));
    publishSongConflict(conflict("song-b", "mine-b"));
    clearSongConflict("song-a");

    assert.deepEqual(
      snapshots.at(-1)?.map(({ server }) => server.id),
      ["song-b"],
    );
    assert.equal(snapshots.at(-1)?.[0]?.local.content, "mine-b");
    unsubscribe();
    clearSongConflict("song-b");
  });
});
