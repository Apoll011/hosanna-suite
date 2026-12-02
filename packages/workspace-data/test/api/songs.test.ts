// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { configureApiClient } from "@hosanna/workspace-data/api/http";
import { parseSong, songsApi } from "@hosanna/workspace-data/api/songs";
import type { Folder, GetSongsParams, Song } from "@hosanna/workspace-data/types";

const originalWindow = globalThis.window;
const originalDocument = globalThis.document;

afterEach(() => {
  mock.restoreAll();
  globalThis.window = originalWindow;
  globalThis.document = originalDocument;
});

function song(overrides: Partial<Song> = {}): Song {
  return {
    id: "song-1",
    title: "",
    artist: "",
    content: "{title: ChordPro title}\n{artist: ChordPro artist}\n[C]line",
    path: "",
    tags: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

describe("parseSong", () => {
  it("uses ChordPro metadata as fallback and resolves a folder by folderId", () => {
    const folders: Folder[] = [
      { id: "folder-1", name: "Choir" },
      { id: "folder-2", name: "Archive" },
    ];
    const parsed = parseSong(song({ folderId: "folder-1" }), folders);
    assert.equal(parsed.title, "ChordPro title");
    assert.equal(parsed.artist, "ChordPro artist");
    assert.equal(parsed.folder, "Choir");
    assert.equal(parsed.fileName, "song.chopro");
    assert.equal(parsed.metadata.title, "ChordPro title");
    assert.equal(parsed.metadata.artist, "ChordPro artist");
  });

  it("prefers API fields over parsed metadata and derives folder/file from path", () => {
    const parsed = parseSong(
      song({
        title: "API title",
        artist: "API artist",
        path: "Hymns/Grace.pro",
      }),
    );
    assert.equal(parsed.title, "API title");
    assert.equal(parsed.artist, "API artist");
    assert.equal(parsed.folder, "Hymns");
    assert.equal(parsed.fileName, "Grace.pro");
  });

  it("uses a supplied folder list only when the folderId matches", () => {
    const parsed = parseSong(song({ folderId: "missing", path: "Path/Fallback.pro" }), [
      { id: "another", name: "Different" },
    ]);
    assert.equal(parsed.folder, "");
    assert.equal(parsed.fileName, "Fallback.pro");

    const noPath = parseSong(song({ folderId: "missing" }), []);
    assert.equal(noPath.folder, "");
  });

  it("builds safe fallback filenames for missing paths and titles", () => {
    assert.equal(parseSong(song({ title: " A/B\\C " })).fileName, " A_B_C .chopro");
    assert.equal(parseSong(song({ title: "", content: "" })).title, "Sem Título");
    assert.equal(parseSong(song({ title: "", content: "" })).fileName, "song.chopro");
  });
});

describe("songsApi fetch integration", () => {
  it("serializes list filters and fills missing response pagination defaults", async () => {
    let requestUrl = "";
    let request: Request | undefined;
    mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
      request = input instanceof Request ? input : new Request(input, init);
      requestUrl = request.url;
      return Response.json({ songs: [{ id: "song-1" }] });
    });
    configureApiClient("https://api.example.test/");
    const params = {
      search: "Amazing Grace",
      folder: "root",
      tag: "worship",
      page: 2,
      limit: 10,
      key: "C",
      searchFields: { title: true, artist: true, content: false, tags: false },
    } satisfies GetSongsParams;
    const result = await songsApi.getSongs(params);

    const url = new URL(requestUrl);
    assert.equal(url.origin, "https://api.example.test");
    assert.equal(url.pathname, "/songs");
    assert.equal(url.searchParams.get("search"), "Amazing Grace");
    assert.equal(url.searchParams.get("folder"), "root");
    assert.equal(url.searchParams.get("page"), "2");
    assert.equal(url.searchParams.get("limit"), "10");
    assert.equal(url.searchParams.get("key"), "C");
    assert.equal(
      url.searchParams.get("searchFields"),
      '{"title":true,"artist":true,"content":false,"tags":false}',
    );
    assert.equal(request?.credentials, "include");
    assert.deepEqual(result, { songs: [{ id: "song-1" }], total: 0, page: 1, totalPages: 0 });
  });

  it("parses batch creation response arrays and object envelopes", async () => {
    const responses = [
      Response.json([{ id: "one" }, { id: "two" }]),
      Response.json({ created: [{ id: "three" }], count: 5 }),
      Response.json({ created: [{ id: "four" }] }),
    ];
    mock.method(globalThis, "fetch", async () => responses.shift() ?? Response.json([]));
    configureApiClient("https://api.example.test");
    assert.deepEqual(await songsApi.createSongsBatch([{ title: "one" }]), {
      created: [{ id: "one" }, { id: "two" }],
      count: 2,
    });
    assert.deepEqual(await songsApi.createSongsBatch([{ title: "three" }]), {
      created: [{ id: "three" }],
      count: 5,
    });
    assert.deepEqual(await songsApi.createSongsBatch([{ title: "four" }]), {
      created: [{ id: "four" }],
      count: 1,
    });
  });

  it("defaults batch tag response fields and throws typed errors for HTTP failures", async () => {
    const responses = [
      Response.json({}),
      Response.json(
        { error: { message: "Song missing", code: "SONG_NOT_FOUND" } },
        { status: 404 },
      ),
    ];
    mock.method(globalThis, "fetch", async () => responses.shift() ?? Response.json({}));
    configureApiClient("https://api.example.test");
    assert.deepEqual(await songsApi.updateBatchTags({ songIds: ["id"], tags: ["worship"] }), {
      success: true,
      count: 0,
    });
    await assert.rejects(songsApi.getSongById("missing"), (error: unknown) => {
      assert.equal(error instanceof Error, true);
      assert.equal((error as Error).message, "Song missing");
      assert.equal((error as { status: number }).status, 404);
      return true;
    });
  });

  it("handles 204 delete responses and passes import job endpoints through", async () => {
    const requests: string[] = [];
    mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
      const url = input instanceof Request ? input.url : String(input);
      requests.push(url);
      if (requests.length === 1) {
        return new Response(null, { status: 204 });
      }
      return Response.json({ id: "job", status: "queued", steps: [] });
    });
    configureApiClient("https://api.example.test");
    await songsApi.deleteSong("song-id");
    assert.deepEqual(await songsApi.createImportJob({ sourceType: "photo", imageBase64: "abc" }), {
      id: "job",
      status: "queued",
      steps: [],
    });
    assert.deepEqual(await songsApi.getImportJob("job"), {
      id: "job",
      status: "queued",
      steps: [],
    });
    assert.deepEqual(await songsApi.cancelImportJob("job"), {
      id: "job",
      status: "queued",
      steps: [],
    });
    assert.ok(requests.some((url) => url.endsWith("/songs/song-id")));
    assert.ok(requests.some((url) => url.endsWith("/songs/import/jobs")));
    assert.ok(requests.some((url) => url.endsWith("/songs/import/jobs/job")));
  });

  it("downloads a ChordPro blob with a normalized extension and cleans up its URL", async () => {
    const removed: unknown[] = [];
    let clicked = false;
    let assigned: string | undefined;
    let filename: string | undefined;
    const anchor = {
      set href(value: string) {
        assigned = value;
      },
      set download(value: string) {
        filename = value;
      },
      click() {
        clicked = true;
      },
    };
    globalThis.document = {
      createElement: () => anchor,
      body: {
        appendChild: () => {},
        removeChild: (node: unknown) => removed.push(node),
      },
    } as unknown as Document;
    globalThis.window = {
      URL: {
        createObjectURL: () => "blob:download",
        revokeObjectURL: (url: string) => removed.push(url),
      },
    } as unknown as Window & typeof globalThis;
    mock.method(
      globalThis,
      "fetch",
      async () => new Response(new Blob(["content"]), { status: 200 }),
    );
    configureApiClient("https://api.example.test");
    await songsApi.downloadSong("song-1", "song-name");
    assert.equal(assigned, "blob:download");
    assert.equal(filename, "song-name.pro");
    assert.equal(clicked, true);
    assert.deepEqual(removed, ["blob:download", anchor]);
  });
});
