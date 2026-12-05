import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ParsedSong } from "../src/types";
import {
  filterSearchableSongsWithLiqe,
  parseDurationToSeconds,
  parsedSongToSearchableSong,
} from "../src/search";

describe("parseDurationToSeconds edges", () => {
  it("handles whitespace, raw seconds, and three-part clocks", () => {
    assert.equal(parseDurationToSeconds("   "), undefined);
    assert.equal(parseDurationToSeconds(" 90 "), 90);
    assert.equal(parseDurationToSeconds("1:02:15"), 3735);
    assert.equal(parseDurationToSeconds("0:00:00"), 0);
  });

  it("rejects malformed and unsupported shapes", () => {
    assert.equal(parseDurationToSeconds("1:2:3:4"), undefined);
    assert.equal(parseDurationToSeconds("1:xx"), undefined);
    assert.equal(parseDurationToSeconds(":"), undefined);
  });
});

describe("parsedSongToSearchableSong edges", () => {
  const base: ParsedSong = {
    id: "song-1",
    title: "",
    artist: "",
    content: "",
    path: "",
    tags: [] as string[],
    createdAt: "",
    updatedAt: "",
    folder: "",
    fileName: "song.pro",
    metadata: {},
  };

  it("prefers metadata and parses numeric fields", () => {
    const searchable = parsedSongToSearchableSong({
      ...base,
      metadata: {
        title: "Meta title",
        artist: "Meta artist",
        subtitle: "Sub",
        composer: "Composer",
        lyricist: "Lyricist",
        year: "1999",
        tempo: "88",
        songNumber: "42",
        album: "Album",
        key: "D",
        originalKey: "C",
        time: "4/4",
        capo: "2",
        ccli: "123",
        duration: "2:30",
        youtube: "https://youtu.be/x",
      },
    });

    assert.equal(searchable.title, "Meta title");
    assert.equal(searchable.artist, "Meta artist");
    assert.equal(searchable.subtitle, "Sub");
    assert.equal(searchable.composer, "Composer");
    assert.equal(searchable.lyricist, "Lyricist");
    assert.equal(searchable.year, 1999);
    assert.equal(searchable.tempo, 88);
    assert.equal(searchable.number, 42);
    assert.equal(searchable.album, "Album");
    assert.equal(searchable.key, "D");
    assert.equal(searchable.originalKey, "C");
    assert.equal(searchable.time, "4/4");
    assert.equal(searchable.capo, "2");
    assert.equal(searchable.ccli, "123");
    assert.equal(searchable.duration, 150);
    assert.equal(searchable.youtube, "https://youtu.be/x");
  });

  it("omits invalid numbers and tolerates missing optional fields", () => {
    const searchable = parsedSongToSearchableSong({
      ...base,
      title: "Title",
      artist: "Artist",
      song_number: null,
      tags: null as unknown as string[],
      metadata: { year: "not-a-year", tempo: "fast", songNumber: "nope", duration: "bad" },
    });

    assert.equal(searchable.title, "Title");
    assert.equal(searchable.artist, "Artist");
    assert.equal(searchable.year, undefined);
    assert.equal(searchable.tempo, undefined);
    assert.equal(searchable.number, undefined);
    assert.equal(searchable.duration, undefined);
    assert.deepEqual(searchable.tags, []);
    assert.equal(searchable.folder, "");
    assert.equal(searchable.subtitle, undefined);
  });
});

describe("filterSearchableSongsWithLiqe edges", () => {
  const songs = [
    {
      id: "s1",
      title: "Amazing Grace",
      artist: "John Newton",
      content: "Amazing grace how sweet",
      path: "Hymns/Grace.pro",
      tags: ["hymn", "grace"],
      folder: "Hymns",
      key: "G",
    },
    {
      id: "s2",
      title: "Holy",
      artist: "Other",
      content: "Holy holy",
      path: "Songs/Holy.pro",
      tags: ["worship"],
      folder: "Songs",
    },
  ];

  it("returns a copy for an empty query", () => {
    const result = filterSearchableSongsWithLiqe(songs, "   ");
    assert.deepEqual(result, songs);
    assert.notEqual(result, songs);
  });

  it("uses liqe syntax when valid", () => {
    assert.deepEqual(
      filterSearchableSongsWithLiqe(songs, "artist:Newton").map((song) => song.id),
      ["s1"],
    );
  });

  it("falls back to substring matching for invalid syntax", () => {
    assert.deepEqual(
      filterSearchableSongsWithLiqe(songs, "(").map((song) => song.id),
      [],
    );
    assert.deepEqual(
      filterSearchableSongsWithLiqe(songs, "worship").map((song) => song.id),
      ["s2"],
    );
    assert.deepEqual(
      filterSearchableSongsWithLiqe(songs, "HYMNS").map((song) => song.id),
      ["s1"],
    );
    assert.deepEqual(
      filterSearchableSongsWithLiqe(songs, "G").map((song) => song.id),
      ["s1", "s2"],
    );
  });
});
