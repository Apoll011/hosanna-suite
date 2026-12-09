import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Song } from "@hosanna/workspace-data/types";
import { sortSongs, type SongSearchRank } from "../../src/lib/songSort";

function makeSong(overrides: Partial<Song> & { id: string; title: string }): Song {
  return {
    artist: "",
    content: "",
    path: "",
    tags: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function ranks(entries: Array<[string, number, number]>): Map<string, SongSearchRank> {
  return new Map(entries.map(([id, score, index]) => [id, { score, index }]));
}

describe("sortSongs", () => {
  const titleMatch = makeSong({
    id: "title",
    title: "Amazing Grace",
    artist: "Zeta",
    song_number: 400,
  });
  const lyricMatch = makeSong({
    id: "lyrics",
    title: "How Sweet the Sound",
    artist: "Alpha",
    song_number: 1,
  });
  const rankMap = ranks([
    ["title", 2400, 0],
    ["lyrics", 180, 1],
  ]);

  it("keeps relevance order even when the song number would rank the lyric match first", () => {
    const result = sortSongs([titleMatch, lyricMatch], "relevance", "asc", rankMap);

    assert.deepEqual(
      result.map((song) => song.id),
      ["title", "lyrics"],
    );
  });

  it("lets an explicit artist sort override relevance", () => {
    const result = sortSongs([titleMatch, lyricMatch], "artist", "asc", rankMap);

    assert.deepEqual(
      result.map((song) => song.id),
      ["lyrics", "title"],
    );
  });

  it("respects explicit ascending order", () => {
    const result = sortSongs([titleMatch, lyricMatch], "number", "asc", rankMap);

    assert.deepEqual(
      result.map((song) => song.id),
      ["lyrics", "title"],
    );
  });

  it("falls back to song number when there is no relevance ranking", () => {
    const result = sortSongs([titleMatch, lyricMatch], "relevance", "asc");

    assert.deepEqual(
      result.map((song) => song.id),
      ["lyrics", "title"],
    );
  });
});
