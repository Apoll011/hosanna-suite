// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import type { Song } from "@hosanna/workspace-data/types";
import { injectChordProDirective } from "../../src/lib/libraryHealth/autoFixes/chordProMeta";
import { extractYouTubeVideoId } from "../../src/lib/libraryHealth/autoFixes/youtubeId";
import { keyAutoFix } from "../../src/lib/libraryHealth/autoFixes/key";
import { durationAutoFix } from "../../src/lib/libraryHealth/autoFixes/duration";
import {
  extractZipTextFile,
  isZipBuffer,
} from "../../src/lib/import/songbook/zip";
import {
  buildHosannaExportDocument,
  downloadHosannaExport,
  exportSelectionFromDatabase,
  formatExportFilename,
} from "../../src/lib/export/hosannaExport";
import {
  computeLibraryActivity,
  computeRepertoireInsights,
} from "../../src/lib/studioInsights/compute";
import { youtubeApi } from "@hosanna/workspace-data/api/youtube";
import { createLocalImportSink } from "../../src/lib/import/sink";

const originalUrl = globalThis.URL;
const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");

afterEach(() => {
  mock.restoreAll();
  globalThis.URL = originalUrl;
  if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
  else delete (globalThis as { document?: unknown }).document;
});

function song(overrides: Partial<Song> = {}): Song {
  return {
    id: "song-1",
    title: "Amazing Grace",
    artist: "John Newton",
    content: "{title: Amazing Grace}\n{C: Verse}\n[C]Amazing [G]grace",
    path: "",
    tags: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("chordpro directive injection", () => {
  it("inserts after leading directives and before content", () => {
    assert.equal(
      injectChordProDirective("{title: T}\n{artist: A}\n\n[G]x", "duration", "3:45"),
      "{title: T}\n{artist: A}\n{duration: 3:45}\n\n[G]x",
    );
    assert.equal(
      injectChordProDirective("[G]x", "key", "G"),
      "{key: G}\n[G]x",
    );
    assert.equal(
      injectChordProDirective("\n[G]x", "key", "G"),
      "{key: G}\n\n[G]x",
    );
  });

  it("is case-insensitive and never duplicates an existing directive", () => {
    const content = "{Duration: 2:00}\n[G]x";
    assert.equal(injectChordProDirective(content, "duration", "3:45"), content);
    assert.equal(injectChordProDirective("{key:G}\n[G]x", "key", "C"), "{key:G}\n[G]x");
  });
});

describe("youtube id extraction", () => {
  it("accepts bare ids and every supported URL form", () => {
    assert.equal(extractYouTubeVideoId("dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(extractYouTubeVideoId(" https://youtu.be/dQw4w9WgXcQ "), "dQw4w9WgXcQ");
    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/watch?feature=x&v=dQw4w9WgXcQ"),
      "dQw4w9WgXcQ",
    );
    assert.equal(
      extractYouTubeVideoId("https://youtube.com/embed/dQw4w9WgXcQ"),
      "dQw4w9WgXcQ",
    );
    assert.equal(
      extractYouTubeVideoId("https://youtube.com/shorts/dQw4w9WgXcQ"),
      "dQw4w9WgXcQ",
    );
    assert.equal(
      extractYouTubeVideoId("https://youtube.com/live/dQw4w9WgXcQ"),
      "dQw4w9WgXcQ",
    );
    assert.equal(
      extractYouTubeVideoId("https://youtube.com/v/dQw4w9WgXcQ"),
      "dQw4w9WgXcQ",
    );
  });

  it("rejects empty and malformed values", () => {
    for (const value of ["", "   ", "too-short", "https://vimeo.com/123", "https://youtu.be/x"]) {
      assert.equal(extractYouTubeVideoId(value), null, value);
    }
  });
});

describe("key auto fix", () => {
  it("detects keys from chord content and injects the directive", () => {
    const input = song({ content: "{title: T}\n[C]Amazing [G]grace [Am]sweet" });
    assert.equal(keyAutoFix.canFix(input), true);
    const result = keyAutoFix.apply(input) as { content: string };
    assert.match(result.content, /\{key: [A-G][a-z]?#?\}/);
  });

  it("refuses songs that already have a key or no detectable key", () => {
    assert.equal(keyAutoFix.canFix(song({ content: "{key: G}\n[G]x" })), false);
    assert.equal(keyAutoFix.apply(song({ content: "{key: G}\n[G]x" })), null);
    assert.equal(keyAutoFix.canFix(song({ content: "plain lyrics" })), false);
    assert.equal(keyAutoFix.apply(song({ content: "plain lyrics" })), null);
  });
});

describe("duration auto fix", () => {
  it("needs youtube metadata and a missing duration", () => {
    assert.equal(durationAutoFix.canFix(song({ content: "{youtube: dQw4w9WgXcQ}" })), true);
    assert.equal(
      durationAutoFix.canFix(song({ content: "{youtube: dQw4w9WgXcQ}\n{duration: 3:00}" })),
      false,
    );
    assert.equal(durationAutoFix.canFix(song({ content: "no metadata" })), false);
  });

  it("fills the duration from the API and ignores failures", async () => {
    const content = "{title: T}\n{youtube: dQw4w9WgXcQ}\n[C]x";
    mock.method(youtubeApi, "getDuration", async () => ({ duration: "4:35" }));
    const result = (await durationAutoFix.apply(song({ content }))) as { content: string };
    assert.match(result.content, /\{duration: 4:35\}/);

    mock.method(youtubeApi, "getDuration", async () => ({ duration: "" }));
    assert.equal(await durationAutoFix.apply(song({ content })), null);

    mock.method(youtubeApi, "getDuration", async () => {
      throw new Error("offline");
    });
    assert.equal(await durationAutoFix.apply(song({ content })), null);
    assert.equal(await durationAutoFix.apply(song({ content: "{youtube: nope}" })), null);
    assert.equal(
      await durationAutoFix.apply(song({ content: "{youtube: dQw4w9WgXcQ}\n{duration: 1:00}" })),
      null,
    );
  });
});

function buildZip(entries: Array<{ name: string; data: Uint8Array; compression?: number }>) {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const header = new Uint8Array(30 + name.length + entry.data.length);
    const view = new DataView(header.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(8, entry.compression ?? 0, true);
    view.setUint32(18, entry.data.length, true);
    view.setUint32(22, entry.data.length, true);
    view.setUint16(26, name.length, true);
    header.set(name, 30);
    header.set(entry.data, 30 + name.length);
    chunks.push(header);
  }
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out.buffer;
}

describe("songbook zip extraction", () => {
  const encoder = new TextEncoder();

  it("recognizes zip buffers", () => {
    const buffer = buildZip([{ name: "a.txt", data: encoder.encode("a") }]);
    assert.equal(isZipBuffer(buffer), true);
    assert.equal(isZipBuffer(new ArrayBuffer(3)), false);
    assert.equal(isZipBuffer(new TextEncoder().encode("nope").buffer as ArrayBuffer), false);
  });

  it("prefers a named file and falls back to the first text file", async () => {
    const buffer = buildZip([
      { name: "backup/readme.txt", data: encoder.encode("README") },
      { name: "backup/songs.json", data: encoder.encode("[]") },
    ]);
    assert.equal(await extractZipTextFile(buffer, ["songs.json"]), "[]");
    assert.equal(await extractZipTextFile(buffer, ["missing.json"]), "README");

    const empty = buildZip([{ name: "backup/songs.json", data: encoder.encode("{}") }]);
    assert.equal(await extractZipTextFile(empty, ["missing.txt"]), null);
  });

  it("skips unsupported compression methods and truncated entries", async () => {
    const unsupported = buildZip([
      { name: "first.json", data: encoder.encode("bad"), compression: 99 },
      { name: "songs.json", data: encoder.encode("good") },
    ]);
    assert.equal(await extractZipTextFile(unsupported, ["songs.json"]), "good");

    const truncated = buildZip([{ name: "songs.json", data: encoder.encode("good") }]);
    const shortened = truncated.slice(0, truncated.byteLength - 2);
    assert.equal(await extractZipTextFile(shortened, ["songs.json"]), null);
  });

  it("inflates deflate-raw entries when supported", async () => {
    const raw = encoder.encode("compressed text");
    const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
    const buffer = buildZip([{ name: "songs.json", data: compressed, compression: 8 }]);
    assert.equal(await extractZipTextFile(buffer, ["songs.json"]), "compressed text");
  });

  it("explains when deflate is unavailable", async () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "DecompressionStream");
    if (!descriptor?.configurable) return;
    delete (globalThis as { DecompressionStream?: unknown }).DecompressionStream;
    try {
      const buffer = buildZip([
        { name: "songs.json", data: new Uint8Array([1, 2, 3]), compression: 8 },
      ]);
      await assert.rejects(
        () => extractZipTextFile(buffer, ["songs.json"]),
        /cannot decompress/,
      );
    } finally {
      Object.defineProperty(globalThis, "DecompressionStream", descriptor);
    }
  });
});

describe("hosanna export edges", () => {
  it("filters deleted rows and detaches parents outside the selection", () => {
    const doc = buildHosannaExportDocument({
      orgId: "org-1",
      exportedAt: "2026-01-01T00:00:00.000Z",
      selectedFolderIds: ["folder-child"],
      folders: [
        { id: "folder-parent", name: "Parent", deleted: true },
        { id: "folder-child", name: "Child", parentId: "folder-parent", color: "#fff" },
      ],
      songs: [
        {
          id: "song-1",
          title: "A",
          artist: "",
          folderId: "folder-child",
          content: "[G]x",
          tags: ["Grace", ""],
          song_number: 3,
          updatedAt: "2026-01-01",
        },
        { id: "deleted", title: "B", artist: "", content: "", _deleted: true },
        { id: "outside", title: "C", artist: "", folderId: "missing", content: "" },
      ],
      collections: [],
    });

    assert.deepEqual(doc.folders, [
      { id: "folder-child", name: "Child", parentId: null, color: "#fff" },
    ]);
    assert.deepEqual(
      doc.songs.map((entry) => entry.id),
      ["song-1"],
    );
    assert.equal(doc.songs[0]!.folderId, "folder-child");
    assert.deepEqual(doc.songs[0]!.tags, ["Grace", ""]);
    assert.equal(doc.songs[0]!.song_number, 3);
  });

  it("keeps only existing songs from selected collections and dedupes ids", () => {
    const doc = buildHosannaExportDocument({
      selectedCollectionIds: ["c1", "c1", "missing"],
      folders: [],
      songs: [
        { id: "s1", title: "One", artist: "A", content: "" },
        { id: "s2", title: "Two", artist: "B", content: "" },
      ],
      collections: [
        {
          id: "c1",
          name: "Collection",
          description: null,
          songIds: ["s1", "missing", "s1", "s2"],
          color: "blue",
        },
      ],
    });

    assert.equal(doc.collections.length, 1);
    assert.deepEqual(doc.collections[0]!.songIds, ["s1", "s2"]);
    assert.equal("description" in doc.collections[0]!, false);
    assert.deepEqual(doc.songs.map((entry) => entry.id).sort(), ["s1", "s2"]);
  });

  it("formats filenames, downloads JSON, and reads the database", () => {
    assert.equal(
      formatExportFilename(new Date(2026, 2, 4)),
      "hosanna-export-2026-03-04.json",
    );

    const created: Array<{ href: string; download: string; clicked: boolean; removed: boolean }> = [];
    const appended: unknown[] = [];
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        body: {
          appendChild: (node: unknown) => appended.push(node),
        },
        createElement: () => {
          const anchor = {
            href: "",
            download: "",
            clicked: false,
            removed: false,
            click() {
              anchor.clicked = true;
            },
            remove() {
              anchor.removed = true;
            },
          };
          created.push(anchor);
          return anchor;
        },
      },
    });
    (globalThis as { URL: typeof URL }).URL = {
      createObjectURL: () => "blob:export",
      revokeObjectURL: () => {},
    } as unknown as typeof URL;

    const doc = buildHosannaExportDocument({ folders: [], songs: [], collections: [] });
    downloadHosannaExport(doc, "custom.json");
    assert.equal(created[0]!.href, "blob:export");
    assert.equal(created[0]!.download, "custom.json");
    assert.equal(created[0]!.clicked, true);
    assert.equal(created[0]!.removed, true);
    assert.equal(appended.length, 1);

    const fromDb = exportSelectionFromDatabase(
      {
        folders: { getAllRaw: () => [] },
        songs: { getAllRaw: () => [{ id: "s1", title: "A", artist: "", content: "" }] },
        collections: { getAllRaw: () => [] },
      } as never,
      { selectedSongIds: ["s1"], orgId: "org-1" },
    );
    assert.equal(fromDb.songs.length, 1);
    assert.equal(fromDb.source.orgId, "org-1");
  });
});

describe("studio insights edges", () => {
  it("returns zeroed repertoire insights for an empty library", () => {
    const insights = computeRepertoireInsights([]);
    assert.equal(insights.songCount, 0);
    assert.equal(insights.averageTempo, null);
    assert.equal(insights.averageChordCount, 0);
    assert.equal(insights.averageSectionCount, 0);
    assert.equal(insights.tempoBuckets.length, 5);
    assert.ok(insights.coverage.every((entry) => entry.count === 0));
  });

  it("buckets tempos and counts coverage fields", () => {
    const insights = computeRepertoireInsights([
      song({ id: "1", content: "{key: G}\n{tempo: 60}\n{capo: 2}\n[G]x" }),
      song({ id: "2", content: "{tempo: 80}\n[C]x" }),
      song({ id: "3", content: "{tempo: 120}\n[D]x" }),
      song({ id: "4", content: "{tempo: 160}\n[E]x" }),
      song({
        id: "5",
        content: "{youtube: dQw4w9WgXcQ}\n{duration: 3:00}\n{song_number: 12}\n[F]x",
        artist: "",
        tags: ["Hymn", " hymn ", ""],
      }),
      song({ id: "6", content: "no metadata", tags: ["worship"], artist: "  " }),
    ]);

    assert.equal(insights.songCount, 6);
    assert.equal(insights.keylessCount, 1);
    assert.equal(insights.unknownArtistCount, 2);
    assert.deepEqual(
      insights.tempoBuckets.map((bucket) => bucket.id),
      ["slow", "moderate", "upbeat", "fast", "unknown"],
    );
    assert.deepEqual(
      insights.tempoBuckets.map((bucket) => bucket.count),
      [1, 1, 1, 1, 2],
    );
    assert.equal(insights.averageTempo, 105);
    assert.deepEqual(
      insights.tags.map((tag) => [tag.label, tag.count]),
      [
        ["hymn", 2],
        ["worship", 1],
      ],
    );
    const coverage = new Map(insights.coverage.map((entry) => [entry.id, entry.count]));
    assert.equal(coverage.get("key"), 5);
    assert.equal(coverage.get("capo"), 1);
    assert.equal(coverage.get("youtube"), 1);
    assert.equal(coverage.get("duration"), 1);
    assert.equal(coverage.get("songNumber"), 1);
  });

  it("tracks library activity, stale songs, and invalid timestamps", () => {
    const now = new Date("2026-06-15T12:00:00.000Z");
    const insights = computeLibraryActivity(
      [
        song({
          id: "new",
          createdAt: "2026-06-10T00:00:00.000Z",
          updatedAt: "2026-06-14T00:00:00.000Z",
        }),
        song({
          id: "stale",
          createdAt: "2025-01-01T00:00:00.000Z",
          updatedAt: "2025-01-01T00:00:00.000Z",
        }),
        song({ id: "invalid", createdAt: "nope", updatedAt: "also-nope" }),
      ],
      now,
    );

    assert.equal(insights.months.length, 6);
    assert.equal(insights.addedLast30, 1);
    assert.equal(insights.updatedLast30, 1);
    assert.equal(insights.staleCount, 1);
    assert.equal(insights.recentlyUpdated[0]!.id, "new");
    assert.equal(insights.recentlyAdded[0]!.id, "new");
    assert.equal(insights.recentlyUpdated.length, 2);
    assert.ok((insights.averageAgeDays ?? 0) > 0);

    const empty = computeLibraryActivity([], now);
    assert.equal(empty.averageAgeDays, null);
    assert.equal(empty.recentlyUpdated.length, 0);
  });
});

describe("local import sink", () => {
  it("creates folders and collections with stable key maps", async () => {
    const folders: Array<Record<string, unknown>> = [];
    const collections: Array<Record<string, unknown>> = [];
    const sink = createLocalImportSink(
      Promise.resolve({
        folders: {
          insert: async (row: Record<string, unknown>) => {
            folders.push(row);
          },
        },
        collections: {
          insert: async (row: Record<string, unknown>) => {
            collections.push(row);
          },
        },
        songs: { bulkInsert: async () => ({ success: [], error: [] }) },
      } as never),
    );

    assert.equal((await sink.ensureFolders([])).size, 0);
    assert.equal((await sink.ensureCollections([])).size, 0);

    const folderMap = await sink.ensureFolders([
      { key: "a", name: " Hymns ", parentId: "parent" },
      { key: "b", name: "Songs" },
    ]);
    assert.equal(folderMap.size, 2);
    assert.equal(folders.length, 2);
    assert.equal(folders[0]!.name, "Hymns");
    assert.equal(folders[0]!.parentId, "parent");
    assert.equal(folders[1]!.parentId, null);

    const collectionMap = await sink.ensureCollections([{ key: "c", name: " Set " }]);
    assert.equal(collectionMap.size, 1);
    assert.equal(collections[0]!.name, "Set");
    assert.equal(collections[0]!.description, null);
    assert.deepEqual(collections[0]!.songIds, []);

    assert.deepEqual(await sink.createSongsBatch([]), { created: [], failed: 0 });
  });
});
