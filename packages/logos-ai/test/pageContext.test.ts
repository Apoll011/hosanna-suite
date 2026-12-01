/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { aiContextBridge } from "../src/core/bridge/contextBridge.ts";
import { EXCERPT_MAX, buildPageContext, contextKey } from "../src/core/bridge/pageContext.ts";
import type { PageContextSnapshot } from "../src/types/index.ts";

const view = (name: string) => () => name;
const empty = () => "";

beforeEach(() => {
  aiContextBridge.setSong(null);
  aiContextBridge.setService(null);
  aiContextBridge.setExplorer(null);
});

describe("buildPageContext song editor", () => {
  it("keeps the full excerpt and bridge metadata", () => {
    aiContextBridge.setSong({
      songId: "bridge-song",
      title: "Amazing",
      artist: "Ada",
      content: "{title: Amazing}",
      updatedAt: "2024-01-01",
      folderId: "f1",
    });
    assert.deepEqual(
      buildPageContext("/acme/songs/s1", "/acme", { id: "s1" }, view("song-editor")),
      {
        kind: "song_editor",
        route: "/acme/songs/s1",
        songId: "s1",
        title: "Amazing",
        artist: "Ada",
        updatedAt: "2024-01-01",
        folderId: "f1",
        contentExcerpt: "{title: Amazing}",
        contentTruncated: undefined,
      },
    );
  });

  it("falls back to bridge ids and explorer folder", () => {
    aiContextBridge.setSong({
      songId: "bridge-song",
      title: "T",
      content: "",
      folderId: null,
    });
    aiContextBridge.setExplorer({ folderId: "explorer-folder" });
    const ctx = buildPageContext("/acme/songs/ignored", "/acme", {}, view("song-editor"));
    assert.equal(ctx.songId, "bridge-song");
    assert.equal(ctx.folderId, "explorer-folder");
    assert.equal(ctx.contentExcerpt, undefined);
  });

  it("omits the excerpt when content is disabled", () => {
    aiContextBridge.setSong({ songId: "s1", title: "T", content: "x".repeat(200) });
    const ctx = buildPageContext(
      "/acme/songs/s1",
      "/acme",
      { id: "s1" },
      view("song-editor"),
      false,
    );
    assert.equal(ctx.contentExcerpt, undefined);
    assert.equal(ctx.contentTruncated, undefined);
  });

  it("truncates exactly above the excerpt limit", () => {
    aiContextBridge.setSong({
      songId: "s1",
      title: "T",
      content: "a".repeat(EXCERPT_MAX),
    });
    const exact = buildPageContext("/songs/s1", "/acme", { id: "s1" }, view("song-editor"));
    assert.equal(exact.contentExcerpt?.length, EXCERPT_MAX);
    assert.equal(exact.contentTruncated, undefined);

    aiContextBridge.setSong({
      songId: "s1",
      title: "T",
      content: `${"a".repeat(EXCERPT_MAX)}b`,
    });
    const over = buildPageContext("/songs/s1", "/acme", { id: "s1" }, view("song-editor"));
    assert.equal(over.contentExcerpt?.length, EXCERPT_MAX);
    assert.equal(over.contentTruncated, true);
    assert.equal(over.contentExcerpt?.endsWith("b"), false);
  });

  it("works without a mounted song bridge", () => {
    const ctx = buildPageContext("/songs/s1", "/acme", { id: "s1" }, view("song-editor"));
    assert.equal(ctx.songId, "s1");
    assert.equal(ctx.title, undefined);
    assert.equal(ctx.folderId, null);
    assert.equal(ctx.contentExcerpt, undefined);
  });
});

describe("buildPageContext service editor", () => {
  it("summarizes elements and serializes the editor snapshot", () => {
    aiContextBridge.setService({
      serviceId: "svc-bridge",
      title: "Sunday",
      date: "2024-02-02",
      notes: "n",
      updatedAt: "2024-01-01",
      elements: [
        { id: "e1", type: "song", title: "Song", songId: "s1", content: "ignored" },
        { id: "e2", type: "header", title: "Welcome" },
      ],
    });
    const ctx = buildPageContext(
      "/acme/services/svc",
      "/acme",
      { id: "svc" },
      view("service-editor"),
    );
    assert.equal(ctx.kind, "service_editor");
    assert.equal(ctx.serviceId, "svc");
    assert.equal(ctx.title, "Sunday");
    assert.equal(ctx.updatedAt, "2024-01-01");
    assert.deepEqual(ctx.serviceElementsSummary, [
      { id: "e1", type: "song", title: "Song", songId: "s1" },
      { id: "e2", type: "header", title: "Welcome", songId: undefined },
    ]);
    const excerpt = JSON.parse(ctx.contentExcerpt ?? "");
    assert.equal(excerpt.name, "Sunday");
    assert.equal(excerpt.date, "2024-02-02");
    assert.equal(excerpt.notes, "n");
    assert.deepEqual(excerpt.elements, [
      { id: "e1", type: "song", title: "Song", songId: "s1" },
      { id: "e2", type: "header", title: "Welcome" },
    ]);
    assert.equal(ctx.contentTruncated, undefined);
  });

  it("handles an empty service and a missing bridge", () => {
    aiContextBridge.setService({ serviceId: "svc", title: "", elements: [] });
    const withBridge = buildPageContext(
      "/services/svc",
      "/acme",
      { id: "svc" },
      view("service-editor"),
    );
    assert.equal(withBridge.serviceId, "svc");
    assert.deepEqual(withBridge.serviceElementsSummary, []);

    aiContextBridge.setService(null);
    const missing = buildPageContext(
      "/services/svc",
      "/acme",
      { id: "svc" },
      view("service-editor"),
    );
    assert.equal(missing.title, undefined);
    assert.deepEqual(missing.serviceElementsSummary, []);
    assert.equal(missing.contentExcerpt, undefined);
  });

  it("truncates a long service snapshot", () => {
    aiContextBridge.setService({
      serviceId: "svc",
      title: "Big",
      elements: Array.from({ length: 400 }, (_, i) => ({
        id: `e${i}`,
        type: "song",
        title: "x".repeat(50),
      })),
    });
    const ctx = buildPageContext("/services/svc", "/acme", { id: "svc" }, view("service-editor"));
    assert.equal(ctx.contentExcerpt?.length, EXCERPT_MAX);
    assert.equal(ctx.contentTruncated, true);
    assert.equal(ctx.serviceElementsSummary?.length, 400);
  });

  it("omits the service excerpt when content is disabled", () => {
    aiContextBridge.setService({
      serviceId: "svc",
      title: "T",
      elements: [{ id: "e1", type: "song" }],
    });
    const ctx = buildPageContext(
      "/services/svc",
      "/acme",
      { id: "svc" },
      view("service-editor"),
      false,
    );
    assert.equal(ctx.contentExcerpt, undefined);
    assert.equal(ctx.contentTruncated, undefined);
    assert.deepEqual(ctx.serviceElementsSummary, [
      { id: "e1", type: "song", title: undefined, songId: undefined },
    ]);
  });
});

describe("buildPageContext other views", () => {
  it("passes explorer selection through list views", () => {
    aiContextBridge.setExplorer({
      folderId: "f1",
      collectionId: "c1",
      selectedSongIds: ["s1", "s2"],
      selectedFolderIds: ["f2"],
    });
    assert.deepEqual(buildPageContext("/x/songs", "/x", {}, view("songs")), {
      kind: "songs_list",
      route: "/x/songs",
      folderId: "f1",
      selectedSongIds: ["s1", "s2"],
      selectedFolderIds: ["f2"],
    });
    assert.deepEqual(buildPageContext("/x/explorer", "/x", {}, view("explorer")), {
      kind: "explorer",
      route: "/x/explorer",
      folderId: "f1",
      selectedSongIds: ["s1", "s2"],
      selectedFolderIds: ["f2"],
    });
  });

  it("keeps list views minimal", () => {
    assert.deepEqual(buildPageContext("/x/services", "/x", {}, view("services")), {
      kind: "services_list",
      route: "/x/services",
    });
    assert.deepEqual(buildPageContext("/x/agenda", "/x", {}, view("agenda")), {
      kind: "agenda",
      route: "/x/agenda",
    });
    assert.deepEqual(buildPageContext("/x/trash", "/x", {}, view("trash")), {
      kind: "trash",
      route: "/x/trash",
    });
  });

  it("prefers the explorer collection id over the route param", () => {
    aiContextBridge.setExplorer({
      folderId: null,
      collectionId: "explorer-c",
      selectedSongIds: ["s1"],
    });
    assert.deepEqual(
      buildPageContext(
        "/x/collections/param-c",
        "/x",
        { id: "param-c" },
        view("collection-detail"),
      ),
      {
        kind: "collection_detail",
        route: "/x/collections/param-c",
        collectionId: "explorer-c",
        selectedSongIds: ["s1"],
      },
    );

    aiContextBridge.setExplorer({ folderId: null });
    const fallback = buildPageContext(
      "/x/collections/param-c",
      "/x",
      { id: "param-c" },
      view("collection-detail"),
    );
    assert.equal(fallback.collectionId, "param-c");
    assert.equal(fallback.selectedSongIds, undefined);
  });

  it("falls back to general for unknown views", () => {
    aiContextBridge.setExplorer({ folderId: "f1", collectionId: "c1" });
    assert.deepEqual(buildPageContext("/x/unknown", "/x", {}, view("something-else")), {
      kind: "general",
      route: "/x/unknown",
      folderId: "f1",
      collectionId: "c1",
      selectedSongIds: undefined,
      selectedFolderIds: undefined,
    });
    assert.equal(buildPageContext("/x", "/x", {}, empty).kind, "general");
  });

  it("returns null folder for empty explorer", () => {
    assert.equal(buildPageContext("/x/songs", "/x", {}, view("songs")).folderId, null);
  });
});

describe("contextKey", () => {
  const ctx = (partial: Partial<PageContextSnapshot> = {}): PageContextSnapshot => ({
    kind: "songs_list",
    route: "/x/songs",
    folderId: "f1",
    selectedSongIds: ["a"],
    selectedFolderIds: [],
    ...partial,
  });

  it("is stable across content and selection values", () => {
    assert.equal(contextKey(ctx()), contextKey(ctx()));
    assert.equal(
      contextKey(ctx({ selectedSongIds: ["a", "b"] })),
      contextKey(ctx({ selectedSongIds: ["x", "y"] })),
    );
  });

  it("changes when route, kind, ids or titles change", () => {
    const base = contextKey(ctx());
    assert.notEqual(contextKey(ctx({ route: "/x/other" })), base);
    assert.notEqual(contextKey(ctx({ kind: "explorer" })), base);
    assert.notEqual(contextKey(ctx({ songId: "s1" })), base);
    assert.notEqual(contextKey(ctx({ serviceId: "svc1" })), base);
    assert.notEqual(contextKey(ctx({ folderId: "f2" })), base);
    assert.notEqual(contextKey(ctx({ collectionId: "c1" })), base);
    assert.notEqual(contextKey(ctx({ title: "T" })), base);
    assert.notEqual(contextKey(ctx({ artist: "A" })), base);
    assert.notEqual(contextKey(ctx({ selectedSongIds: ["a", "b"] })), base);
    assert.notEqual(contextKey(ctx({ selectedFolderIds: ["f"] })), base);
  });

  it("ignores editor content", () => {
    assert.equal(
      contextKey(ctx({ contentExcerpt: "one" })),
      contextKey(ctx({ contentExcerpt: "two" })),
    );
  });
});
