// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  detectSongbookBackupFile,
  isSongbookBackupObject,
  looksLikeSongbookBackupFile,
  parseSongbookBackupFile,
  parseSongbookBackupJson,
  parseSongbookBackupJsonAsync,
  summarizeSongbookSetlists,
} from "../../../../src/lib/import/songbook/parse.js";
import { SONGBOOK_UNFILED_ID } from "../../../../src/lib/import/songbook/types.js";

const encodeBackup = (value: unknown, prefix = "SongbookPro export\n") =>
  `${prefix}${JSON.stringify(value)}`;

function song(overrides: Record<string, unknown> = {}) {
  return {
    Id: 1,
    Name: "Amazing Grace",
    Author: "John Newton",
    Content: "[G]Amazing grace",
    ...overrides,
  };
}

describe("parseSongbookBackupJson", () => {
  it("strips a BOM and preamble, filters deleted rows, and sorts folders", () => {
    const parsed = parseSongbookBackupJson(
      encodeBackup(
        {
          folders: [
            { Id: 2, Name: "Zulu", Order: 2 },
            { Id: 3, Name: "Deleted", Order: 0, Deleted: true },
            { Id: 1, Name: "Alpha", Order: 1 },
            { Id: 4, Name: "Also Alpha", Order: 1 },
            null,
          ],
          songs: [song(), song({ Id: 2, Deleted: true }), { Id: "bad" }],
        },
        "\uFEFFBackup version 3\n",
      ),
      "archive.sbpbackup",
    );
    assert.equal(parsed.sourceLabel, "archive.sbpbackup");
    assert.deepEqual(
      parsed.folders.map(({ id, name }) => [id, name]),
      [
        [1, "Alpha"],
        [4, "Also Alpha"],
        [2, "Zulu"],
      ],
    );
    assert.deepEqual(
      parsed.songs.map(({ id }) => id),
      [1],
    );
  });

  it("normalizes aliases, defaults, JSON arrays, and duration fallbacks", () => {
    const parsed = parseSongbookBackupJson(
      encodeBackup({
        songs: [
          song({
            Name: "  ",
            Author: "  ",
            _folders: '[1,2,"3",null]',
            _tags: '[" praise ","",5,"Hymn"]',
            SongNumber: 0,
            Duration: 0,
            Duration2: 94,
            Key: 23,
            KeyShift: -2,
            TempoInt: 88,
            TimeSig: " 6/8 ",
            ModifiedDateTime: "2026-01-01",
            Url: " https://youtu.be/abc ",
          }),
        ],
      }),
    );
    assert.deepEqual(parsed.songs[0], {
      id: 1,
      syncId: null,
      name: "Untitled",
      subTitle: "",
      author: "",
      content: "[G]Amazing grace",
      key: 23,
      keyShift: -2,
      capo: 0,
      tempo: 88,
      timeSig: "6/8",
      copyright: "",
      notes: "",
      songNumber: null,
      sectionOrder: "",
      url: "https://youtu.be/abc",
      durationSeconds: 94,
      tags: ["praise", "Hymn"],
      folderIds: [1, 2],
      deleted: false,
      modifiedAt: "2026-01-01",
    });
  });

  it("supports lower-case object keys and ignores malformed array fields", () => {
    const parsed = parseSongbookBackupJson(
      encodeBackup({
        folders: [{ id: 4, name: " ", order: "bad" }],
        songs: [
          song({
            Id: 5,
            name: "  Lower case  ",
            content: "{title: Lower}",
            folders: "{bad",
            tags: '{"not":"an array"}',
            duration: "invalid",
            duration2: 0,
            key: "C",
            songNumber: 6,
            deleted: false,
          }),
        ],
      }),
    );
    assert.deepEqual(parsed.folders, [{ id: 4, name: "Setlist 4", order: 0, deleted: false }]);
    assert.equal(parsed.songs[0]?.name, "Lower case");
    assert.deepEqual(parsed.songs[0]?.folderIds, []);
    assert.deepEqual(parsed.songs[0]?.tags, []);
    assert.equal(parsed.songs[0]?.durationSeconds, 0);
    assert.equal(parsed.songs[0]?.key, null);
    assert.equal(parsed.songs[0]?.songNumber, 6);
  });

  it("rejects missing JSON, malformed JSON, invalid roots, and backups without live songs", () => {
    assert.throws(() => parseSongbookBackupJson("backup has no object"), /JSON not found/);
    assert.throws(() => parseSongbookBackupJson("{broken"), SyntaxError);
    assert.throws(() => parseSongbookBackupJson("null"), /JSON not found/);
    assert.throws(() => parseSongbookBackupJson(encodeBackup({ folders: [] })), /No songs found/);
    assert.throws(
      () => parseSongbookBackupJson(encodeBackup({ songs: [song({ Deleted: true })] })),
      /No songs found/,
    );
  });
});

describe("parseSongbookBackupJsonAsync", () => {
  it("reports initial, periodic, and final progress while omitting deleted or invalid songs", async () => {
    const progress: Array<{ phase: string; done: number; total: number }> = [];
    const songs = Array.from({ length: 105 }, (_, index) =>
      index === 4 ? song({ Id: index + 1, Deleted: true }) : song({ Id: index + 1 }),
    );
    const parsed = await parseSongbookBackupJsonAsync(
      encodeBackup({ folders: [], songs }),
      "large backup",
      (value) => progress.push(value),
    );
    assert.equal(parsed.sourceLabel, "large backup");
    assert.equal(parsed.songs.length, 104);
    assert.deepEqual(progress[0], { phase: "processing", done: 0, total: 1 });
    assert.deepEqual(
      progress.find((item) => item.done === 100),
      {
        phase: "processing",
        done: 100,
        total: 105,
      },
    );
    assert.deepEqual(progress.at(-1), { phase: "processing", done: 105, total: 105 });
  });

  it("rejects a JSON root that does not contain usable songs", async () => {
    await assert.rejects(
      parseSongbookBackupJsonAsync(encodeBackup({ songs: [{ nope: true }] })),
      /No songs found/,
    );
  });
});

describe("SongbookPro file detection and import", () => {
  it("recognizes supported names and content-sniffs generic text and JSON files", async () => {
    assert.equal(looksLikeSongbookBackupFile(new File([], "DATAFILE.TXT")), true);
    assert.equal(looksLikeSongbookBackupFile(new File([], "export.SBPBACKUP")), true);
    assert.equal(looksLikeSongbookBackupFile(new File([], "backup.sbpbackup.json")), true);
    assert.equal(looksLikeSongbookBackupFile(new File([], "song.txt")), false);

    const content = encodeBackup({ songs: [song()], folders: [] });
    assert.equal(await detectSongbookBackupFile(new File([content], "unknown.txt")), true);
    assert.equal(
      await detectSongbookBackupFile(
        new File(['{"folders":[],"songs":[{"name":"Song","content":"x"}]}'], "unknown.json"),
      ),
      true,
    );
    assert.equal(await detectSongbookBackupFile(new File(["nothing here"], "unknown.txt")), false);
    assert.equal(await detectSongbookBackupFile(new File(["{}"], "image.png")), false);
  });

  it("parses text files and reports read and parse progress", async () => {
    const events: Array<{ phase: string; done: number; total: number; label?: string }> = [];
    const content = encodeBackup({ folders: [], songs: [song()] });
    const parsed = await parseSongbookBackupFile(new File([content], "datafile.txt"), (progress) =>
      events.push(progress),
    );
    assert.equal(parsed.sourceLabel, "datafile.txt");
    assert.equal(parsed.songs[0]?.id, 1);
    assert.equal(
      events.some((event) => event.phase === "reading"),
      true,
    );
    assert.equal(
      events.some((event) => event.phase === "processing"),
      true,
    );
    assert.equal(events[0]?.label, "datafile.txt");
  });

  it("parses uncompressed zip local entries and prefers the requested basename", async () => {
    const archive = zipLocalEntries([
      ["folder/other.txt", "fallback"],
      ["nested/datafile.txt", encodeBackup({ folders: [], songs: [song()] })],
    ]);
    assert.equal(await detectSongbookBackupFile(new File([archive], "archive.sbpbackup")), true);
    const parsed = await parseSongbookBackupFile(new File([archive], "archive.sbpbackup"));
    assert.equal(parsed.sourceLabel, "archive.sbpbackup");
    assert.equal(parsed.songs[0]?.name, "Amazing Grace");
  });
});

describe("SongbookPro object recognition and setlist summaries", () => {
  it("requires a song array and recognizable song fields", () => {
    assert.equal(isSongbookBackupObject(null), false);
    assert.equal(isSongbookBackupObject({ songs: [] }), false);
    assert.equal(isSongbookBackupObject({ songs: ["not a song"] }), false);
    assert.equal(isSongbookBackupObject({ songs: [{ name: "Song", content: "text" }] }), false);
    assert.equal(
      isSongbookBackupObject({ folders: [], songs: [{ name: "Song", content: "text" }] }),
      true,
    );
    assert.equal(
      isSongbookBackupObject({ songs: [{ Name: "Song", Content: "text", _folders: [] }] }),
      true,
    );
  });

  it("counts unique folder memberships, unfiled songs, and missing setlists", () => {
    const parsed = parseSongbookBackupJson(
      encodeBackup({
        folders: [{ Id: 1, Name: "Known" }],
        songs: [
          song({ Id: 1, _folders: [1, 1, 99] }),
          song({ Id: 2, _folders: [] }),
          song({ Id: 3, _folders: [99] }),
        ],
      }),
    );
    assert.deepEqual(summarizeSongbookSetlists(parsed), [
      { id: 1, name: "Known", songCount: 1 },
      { id: 99, name: "Setlist 99", songCount: 2 },
      { id: SONGBOOK_UNFILED_ID, name: "Unfiled", songCount: 1 },
    ]);
  });
});

function zipLocalEntries(entries: Array<[string, string]>): ArrayBuffer {
  const encoded = entries.map(([name, content]) => {
    const nameBytes = new TextEncoder().encode(name);
    const contentBytes = new TextEncoder().encode(content);
    const header = new Uint8Array(30);
    const view = new DataView(header.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(6, 0, true);
    view.setUint16(8, 0, true);
    view.setUint32(18, contentBytes.length, true);
    view.setUint32(22, contentBytes.length, true);
    view.setUint16(26, nameBytes.length, true);
    const row = new Uint8Array(header.length + nameBytes.length + contentBytes.length);
    row.set(header);
    row.set(nameBytes, header.length);
    row.set(contentBytes, header.length + nameBytes.length);
    return row;
  });
  const total = encoded.reduce((sum, row) => sum + row.length, 0);
  const archive = new Uint8Array(total);
  let offset = 0;
  for (const row of encoded) {
    archive.set(row, offset);
    offset += row.length;
  }
  return archive.buffer;
}
