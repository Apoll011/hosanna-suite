import assert from "node:assert/strict";
import { test } from "node:test";
import type { ParsedSong } from "../src/types";
import {
  filterSearchableSongsWithLiqe,
  parseDurationToSeconds,
  parsedSongToSearchableSong,
} from "../src/search";

const parsedSong: ParsedSong = {
  id: "song-1",
  title: "Amazing Grace",
  artist: "John Newton",
  content: "[G]Amazing grace",
  path: "Hymns/Amazing Grace.pro",
  tags: ["hymn"],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  folder: "Hymns",
  fileName: "Amazing Grace.pro",
  metadata: { key: "G", tempo: "72", duration: "3:45", year: "1779" },
};

test("song search projection preserves searchable metadata", () => {
  const searchable = parsedSongToSearchableSong(parsedSong);

  assert.equal(searchable.title, "Amazing Grace");
  assert.equal(searchable.folder, "Hymns");
  assert.equal(searchable.duration, 225);
  assert.equal(searchable.year, 1779);
  assert.equal(searchable.tempo, 72);
  assert.deepEqual(filterSearchableSongsWithLiqe([searchable], "title:Grace"), [searchable]);
});

test("duration parsing rejects empty and malformed values", () => {
  assert.equal(parseDurationToSeconds(undefined), undefined);
  assert.equal(parseDurationToSeconds("1:02:15"), 3735);
  assert.equal(parseDurationToSeconds("bad"), undefined);
});
