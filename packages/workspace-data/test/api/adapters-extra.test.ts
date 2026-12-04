// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { aiApi } from "@hosanna/workspace-data/api/ai";
import { authApiBaseUrl, authApiFetch } from "@hosanna/workspace-data/api/authApi";
import { foldersApi } from "@hosanna/workspace-data/api/folders";
import { configureApiClient } from "@hosanna/workspace-data/api/http";
import { notificationsApi } from "@hosanna/workspace-data/api/notifications";
import { servicesApi } from "@hosanna/workspace-data/api/services";
import { parseSong, songsApi } from "@hosanna/workspace-data/api/songs";
import { syncApi } from "@hosanna/workspace-data/api/sync";
import { youtubeApi } from "@hosanna/workspace-data/api/youtube";
import type { Folder, Song } from "@hosanna/workspace-data/types";

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");

afterEach(() => {
  mock.restoreAll();
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else delete (globalThis as { window?: unknown }).window;
  if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
  else delete (globalThis as { document?: unknown }).document;
});

const requests: Request[] = [];

function installApi(responses: Response[], identityBaseURL?: string) {
  requests.length = 0;
  mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init);
    requests.push(request);
    return responses.shift() ?? Response.json({});
  });
  configureApiClient("https://api.example.test/", { identityBaseURL });
}

function reset() {
  requests.length = 0;
}

const folder: Folder = { id: "folder-1", name: "Hymns", parentId: null };
const song: Song = {
  id: "song-1",
  title: "Amazing Grace",
  artist: "John Newton",
  content: "{title: Amazing Grace}\n[G]Amazing grace",
  path: "Hymns/Amazing Grace.pro",
  tags: ["grace"],
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
};

describe("AI adapter", () => {
  it("loads settings, confirms actions, and streams chat", async () => {
    installApi([
      Response.json({ provider: "openai" }),
      Response.json({ confirmed: true }),
      Response.json({ confirmed: "yes" }),
      new Response("stream", { status: 200 }),
    ]);

    assert.deepEqual(await aiApi.getSettings(), { provider: "openai" });
    assert.deepEqual(await aiApi.confirmAction({ action: "delete_song", id: "s1" }), {
      confirmed: true,
    });
    assert.deepEqual(await aiApi.confirmAction({ action: "delete_song", id: "s1" }), {
      confirmed: true,
    });

    const response = await aiApi.streamChat({
      messages: [{ id: "m1", role: "user", parts: [{ type: "text", text: "hi" }] }],
      context: { kind: "song_editor", route: "/songs/1" },
      locale: "en",
    });
    assert.equal(await response.text(), "stream");
    const body = JSON.parse(await requests[3]!.text()) as Record<string, unknown>;
    assert.equal(body.appId, "music");
    assert.deepEqual(body.context, { kind: "song_editor", route: "/songs/1" });
  });

  it("uses the planning app and surfaces stream errors", async () => {
    installApi([
      Response.json({ error: { message: "Denied", code: "FORBIDDEN" } }, { status: 403 }),
    ]);
    await assert.rejects(() => aiApi.streamChat({ messages: [], appId: "planning" }), /Denied/);
  });
});

describe("identity API fetch", () => {
  it("requires configuration and builds identity URLs", () => {
    configureApiClient("https://api.example.test");
    assert.throws(() => authApiBaseUrl(), /Identity API URL not configured/);

    configureApiClient("https://api.example.test", {
      identityBaseURL: "https://auth.example.test/",
    });
    assert.equal(authApiBaseUrl(), "https://auth.example.test/api");
  });

  it("sends JSON headers and parses success and 204 responses", async () => {
    installApi(
      [Response.json({ ok: true }), new Response(null, { status: 204 })],
      "https://auth.example.test/",
    );

    assert.deepEqual(await authApiFetch("/notifications", { method: "POST", body: "{}" }), {
      ok: true,
    });
    const request = requests[0]!;
    assert.equal(request.headers.get("Accept"), "application/json");
    assert.equal(request.headers.get("Content-Type"), "application/json");
    assert.equal(request.url, "https://auth.example.test/api/notifications");

    assert.equal(await authApiFetch("health"), undefined);
    assert.equal(requests[1]!.url, "https://auth.example.test/api/health");
  });

  it("normalizes error messages from string, nested, and plain bodies", async () => {
    installApi(
      [
        Response.json({ error: "Nope" }, { status: 400 }),
        Response.json({ error: { message: "Missing" } }, { status: 404 }),
        Response.json({ message: "Plain" }, { status: 500 }),
        new Response("not json", { status: 502 }),
      ],
      "https://auth.example.test",
    );

    await assert.rejects(() => authApiFetch("/a"), /Nope/);
    await assert.rejects(() => authApiFetch("/b"), /Missing/);
    await assert.rejects(() => authApiFetch("/c"), /Plain/);
    await assert.rejects(() => authApiFetch("/d"), /Request failed \(502\)/);
  });
});

describe("folder adapter edges", () => {
  it("handles missing flat folders and parentless creates", async () => {
    reset();
    installApi([Response.json(null), Response.json(folder)]);
    assert.deepEqual(await foldersApi.getFlatFolders(), []);
    assert.deepEqual(await foldersApi.createFolder("Hymns"), folder);
    assert.deepEqual(JSON.parse(await requests[1]!.text()), { name: "Hymns" });
  });

  it("normalizes delete-content counts and keeps provided values", async () => {
    reset();
    installApi([
      Response.json({ deletedSongs: 3 }),
      Response.json({}),
      Response.json({ movedSongs: 2 }),
      Response.json(null),
    ]);
    assert.deepEqual(await foldersApi.deleteFolderAndSongs("f1"), { deletedSongs: 3 });
    assert.deepEqual(await foldersApi.deleteFolderAndSongs("f1"), { deletedSongs: 0 });
    assert.deepEqual(await foldersApi.deleteFolderAndMoveSongsToRoot("f1"), { movedSongs: 2 });
    assert.deepEqual(await foldersApi.deleteFolderAndMoveSongsToRoot("f1"), { movedSongs: 0 });
  });
});

describe("service adapter edges", () => {
  it("defaults missing services to an empty list", async () => {
    installApi([Response.json(null)]);
    assert.deepEqual(await servicesApi.getServices(true), []);
    assert.equal(new URL(requests[0]!.url).searchParams.get("archived"), "true");
  });
});

describe("song parsing and adapters", () => {
  it("derives file names and folders from paths and folder ids", () => {
    const parsed = parseSong({ ...song, folderId: "folder-1" }, [folder]);
    assert.equal(parsed.folder, "Hymns");
    assert.equal(parsed.fileName, "Amazing Grace.pro");

    const deep = parseSong({ ...song, folderId: null, path: "Worship/Hymns/Grace.pro" });
    assert.equal(deep.folder, "Worship/Hymns");
    assert.equal(deep.fileName, "Grace.pro");

    const noPath = parseSong({ ...song, path: "", title: "Amazing/Grace", folderId: "missing" }, [
      folder,
    ]);
    assert.equal(noPath.folder, "");
    assert.equal(noPath.fileName, "Amazing_Grace.chopro");

    const fromMetadata = parseSong({ ...song, path: "", title: "" });
    assert.equal(fromMetadata.title, "Amazing Grace");

    const empty = parseSong({ ...song, path: "", title: "", content: "" });
    assert.equal(empty.fileName, "song.chopro");
    assert.equal(empty.title, "Sem Título");
  });

  it("forwards song list query options", async () => {
    installApi([
      Response.json({
        songs: [song],
        total: 1,
        page: 2,
        totalPages: 3,
      }),
    ]);
    const result = await songsApi.getSongs({
      search: "grace",
      folder: "folder-1",
      key: "G",
      tag: "hymn",
      searchFields: { title: true, artist: false, content: true, tags: false },
      page: 2,
      limit: 10,
      sortBy: "title",
      sortOrder: "desc",
    });
    const url = new URL(requests[0]!.url);
    assert.equal(url.searchParams.get("key"), "G");
    assert.equal(
      url.searchParams.get("searchFields"),
      JSON.stringify({ title: true, artist: false, content: true, tags: false }),
    );
    assert.equal(result.songs.length, 1);
    assert.equal(result.page, 2);
  });

  it("normalizes array and object batch-create responses", async () => {
    installApi([
      Response.json([song]),
      Response.json({ created: [song], count: 1 }),
      Response.json({ created: [song] }),
      Response.json({}),
    ]);
    assert.deepEqual(await songsApi.createSongsBatch([{ title: "A" }]), {
      created: [song],
      count: 1,
    });
    assert.deepEqual(await songsApi.createSongsBatch([{ title: "A" }]), {
      created: [song],
      count: 1,
    });
    assert.deepEqual(await songsApi.createSongsBatch([{ title: "A" }]), {
      created: [song],
      count: 1,
    });
    assert.deepEqual(await songsApi.createSongsBatch([{ title: "A" }]), {
      created: [],
      count: 0,
    });
  });

  it("creates, reads, updates, and cancels import jobs", async () => {
    installApi([
      Response.json({ id: "job" }),
      Response.json({ id: "job" }),
      Response.json({ id: "job" }),
    ]);
    assert.equal(
      (await songsApi.createImportJob({ sourceType: "photo", imageBase64: "abc" })).id,
      "job",
    );
    assert.equal((await songsApi.getImportJob("job")).id, "job");
    assert.equal((await songsApi.cancelImportJob("job")).id, "job");
  });

  it("downloads songs with a .pro suffix through a temporary link", async () => {
    installApi([Response.json({ hello: "world" })]);
    const created: Array<{ href: string; download: string; clicked: boolean }> = [];
    const appended: unknown[] = [];
    const body = {
      appendChild: (node: unknown) => appended.push(node),
      removeChild: (node: unknown) => appended.push(node),
    };
    const documentStub = {
      body,
      createElement: () => {
        const link = {
          href: "",
          download: "",
          clicked: false,
          click() {
            link.clicked = true;
          },
        };
        created.push(link);
        return link;
      },
    };
    const windowStub = {
      URL: {
        createObjectURL: () => "blob:url",
        revokeObjectURL: () => {},
      },
    };
    Object.defineProperty(globalThis, "document", { configurable: true, value: documentStub });
    Object.defineProperty(globalThis, "window", { configurable: true, value: windowStub });

    await songsApi.downloadSong("song-1", "Grace");
    assert.equal(created[0]!.href, "blob:url");
    assert.equal(created[0]!.download, "Grace.pro");
    assert.equal(created[0]!.clicked, true);
    assert.equal(appended.length, 2);

    installApi([Response.json({})]);
    await songsApi.downloadSong("song-1", "Grace.pro");
    assert.equal(created[1]!.download, "Grace.pro");
  });

  it("relies on batch-tag defaults when the response is sparse", async () => {
    installApi([Response.json({})]);
    assert.deepEqual(
      await songsApi.updateBatchTags({ songIds: ["s1"], tags: ["a"], mode: "append" }),
      { success: true, count: 0 },
    );
  });
});

describe("sync and YouTube adapters", () => {
  it("reads sync status and duration responses", async () => {
    installApi([
      Response.json({ versionHash: "v1" }),
      Response.json({ videoId: "abc", duration: "3:01" }),
    ]);
    assert.equal((await syncApi.getStatus()).versionHash, "v1");
    assert.equal((await youtubeApi.getDuration("abc")).duration, "3:01");
    assert.equal(new URL(requests[1]!.url).searchParams.get("url"), "abc");
  });
});

describe("notification adapter", () => {
  it("creates notifications and summarizes batch delivery", async () => {
    installApi(
      [
        Response.json({ ok: true }),
        Response.json({ ok: true }),
        Response.json({ error: "denied" }, { status: 403 }),
      ],
      "https://auth.example.test",
    );

    assert.deepEqual(await notificationsApi.create({ type: "t", title: "Hello" }), { ok: true });

    const result = await notificationsApi.send({
      type: "service_updated",
      title: "Service moved",
      href: "/services/1",
      data: { shared: "1" },
      recipients: [
        { userId: "u1", data: { extra: "2" } },
        { userId: "u2", description: "Custom" },
      ],
    });
    assert.equal(result.sent, 1);
    assert.deepEqual(result.succeededUserIds, ["u1"]);
    assert.equal(result.failed[0]!.userId, "u2");
    assert.match(result.failed[0]!.error, /denied/);

    const firstBody = JSON.parse(await requests[1]!.text()) as Record<string, unknown>;
    assert.deepEqual(firstBody.push, { data: { shared: "1", extra: "2" } });
    assert.equal(firstBody.href, "/services/1");
    const secondBody = JSON.parse(await requests[2]!.text()) as Record<string, unknown>;
    assert.equal(secondBody.description, "Custom");
    assert.equal(secondBody.href, "/services/1");
  });
});
