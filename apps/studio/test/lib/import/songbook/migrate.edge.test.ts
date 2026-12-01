// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  convertSongbookCommentSections,
  migrateSongbookSongToChordPro,
  sanitizePathSegment,
  songbookKeyToChordPro,
  uniqueSongPath,
} from "../../../../src/lib/import/songbook/migrate.js";
import type { SongbookSong } from "../../../../src/lib/import/songbook/types.js";

function song(overrides: Partial<SongbookSong> = {}): SongbookSong {
  return {
    id: 1,
    syncId: null,
    name: "Amazing Grace",
    subTitle: "",
    author: "John Newton",
    content: "[G]Amazing grace",
    key: 0,
    keyShift: 0,
    capo: 0,
    tempo: 0,
    timeSig: "",
    copyright: "",
    notes: "",
    songNumber: null,
    sectionOrder: "",
    url: "",
    durationSeconds: 0,
    tags: [],
    folderIds: [],
    deleted: false,
    modifiedAt: null,
    ...overrides,
  };
}

describe("SongbookPro key migration", () => {
  it("maps every major and minor key and rejects invalid numbers", () => {
    assert.deepEqual(
      Array.from({ length: 12 }, (_, key) => songbookKeyToChordPro(key)),
      ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"],
    );
    assert.deepEqual(
      Array.from({ length: 12 }, (_, index) => songbookKeyToChordPro(index + 12)),
      ["Cm", "Dbm", "Dm", "Ebm", "Em", "Fm", "Gbm", "Gm", "Abm", "Am", "Bbm", "Bm"],
    );
    for (const value of [null, undefined, -1, 24, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.equal(songbookKeyToChordPro(value), null, String(value));
    }
  });
});

describe("SongbookPro section conversion", () => {
  it("classifies localized, accented, numbered and unknown section labels", () => {
    const output = convertSongbookCommentSections(
      [
        "{c: Verso 1}",
        "Verse line",
        "{comment: Pré-refrão}",
        "Build line",
        "{c: Refrão}",
        "Chorus",
        "{c: Unknown Segment}",
        "Other",
      ].join("\r\n"),
    );
    assert.match(output, /\{start_of_verse: Verso 1\}/);
    assert.match(output, /\{end_of_verse\}/);
    assert.match(output, /\{start_of_bridge: Pré-refrão\}/);
    assert.match(output, /\{start_of_chorus: Refrão\}/);
    assert.match(output, /\{start_of_part: Unknown Segment\}/);
    assert.match(output, /\{end_of_part\}/);
    assert.equal(output.includes("\r"), false);
  });

  it("expands shorthand tabs even when there are no comment sections", () => {
    assert.equal(
      convertSongbookCommentSections("  {sot}\r\nriff\r\n{eot}  "),
      "{start_of_tab}\nriff\n{end_of_tab}",
    );
    assert.equal(convertSongbookCommentSections("  plain text  "), "plain text");
  });

  it("ignores empty comment labels and escapes braces in section names", () => {
    const output = convertSongbookCommentSections("{c: }\n\n{c: Bridge {1}}\nline");
    assert.equal(output.includes("{start_of_part: Part}"), false);
    assert.match(output, /\{start_of_bridge: Bridge 1\}/);
    assert.equal(output.match(/\{end_of_bridge\}/g)?.length, 1);
  });
});

describe("SongbookPro song migration", () => {
  it("adds missing metadata, converts sections, notes, tags, and YouTube IDs", () => {
    const result = migrateSongbookSongToChordPro(
      song({
        name: "  Grace {Amazing} ",
        author: "  Ada  ",
        subTitle: "  Live  ",
        content: "{c: Verse 1}\n[G]line\n{sot}\ntab\n{eot}",
        key: 10,
        keyShift: -2,
        capo: 3,
        tempo: 96,
        timeSig: " 6/8 ",
        copyright: "  Public domain ",
        notes: " note {aside} ",
        songNumber: 18,
        sectionOrder: "verse chorus",
        url: "https://youtu.be/video-123",
        durationSeconds: 240,
        tags: [" hymn ", "", "hymn"],
      }),
    );
    assert.equal(result.title, "Grace {Amazing}");
    assert.equal(result.artist, "Ada");
    assert.equal(result.song_number, 18);
    assert.deepEqual(result.tags, ["SongbookPro", "hymn"]);
    for (const directive of [
      "{title: Grace Amazing}",
      "{subtitle: Live}",
      "{artist: Ada}",
      "{key: Bb}",
      "{capo: 3}",
      "{tempo: 96}",
      "{time: 6/8}",
      "{copyright: Public domain}",
      "{song_number: 18}",
      "{meta: section_order verse chorus}",
      "{keyshift: -2}",
      "{duration: 240}",
      "{youtube: video-123}",
      "{start_of_verse: Verse 1}",
      "{start_of_tab}",
      "{end_of_tab}",
      "{comment: note aside}",
    ]) {
      assert.ok(result.content.includes(directive), directive);
    }
  });

  it("does not duplicate directives already present and maps invalid URLs to source metadata", () => {
    const result = migrateSongbookSongToChordPro(
      song({
        content: "{title: Existing}\n{artist: Original}\n{key: F}",
        key: 0,
        url: "not a URL",
        notes: "",
      }),
    );
    assert.equal(result.content.includes("{title: Amazing Grace}"), false);
    assert.equal(result.content.includes("{artist: John Newton}"), false);
    assert.equal(result.content.includes("{key: C}"), false);
    assert.ok(result.content.includes("{meta: source_url not a URL}"));
    assert.equal(result.content.includes("{comment:"), false);
  });

  it("uses fallback names and omits nonpositive optional metadata", () => {
    const result = migrateSongbookSongToChordPro(
      song({
        name: " ",
        author: "",
        key: null,
        capo: 0,
        tempo: 0,
        songNumber: null,
        durationSeconds: 0,
      }),
    );
    assert.equal(result.title, "Untitled");
    assert.equal(result.artist, "Vários");
    assert.equal(result.content.includes("{key:"), false);
    assert.equal(result.content.includes("{capo:"), false);
    assert.equal(result.content.includes("{tempo:"), false);
    assert.equal(result.content.includes("{duration:"), false);
  });
});

describe("song path safety", () => {
  it("replaces slash characters and supplies an empty-name fallback", () => {
    assert.equal(sanitizePathSegment("  Gospel/Choir\\Songs  "), "Gospel_Choir_Songs");
    assert.equal(sanitizePathSegment("   "), "Untitled");
  });

  it("adds the first free numbered suffix and handles paths without extensions", () => {
    const seen = new Set(["folder/song.pro", "folder/song (2).pro"]);
    assert.equal(uniqueSongPath("folder/song.pro", seen), "folder/song (3).pro");
    assert.equal(uniqueSongPath("folder/no-extension", seen), "folder/no-extension");
    assert.equal(uniqueSongPath("folder/no-extension", seen), "folder/no-extension (2).pro");
  });
});
