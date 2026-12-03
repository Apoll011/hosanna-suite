// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { SongService } from "../../src/services/song.service.js";

type Row = Record<string, unknown>;

type SongRow = {
  id: string;
  title: string;
  artist: string;
  content: string;
  folderId: string | null;
  path: string;
  tags: string[];
  song_number: number | null;
  updatedAt: Date;
  createdAt: Date;
  deleted: boolean;
  purgeAt?: Date | null;
};

function song(overrides: Partial<SongRow> = {}): SongRow {
  return {
    id: "song-1",
    title: "Amazing Grace",
    artist: "John Newton",
    content: "{title: Amazing Grace}\n{key: G}\n\n[G]Amazing grace",
    folderId: null,
    path: "Amazing Grace.pro",
    tags: ["grace"],
    song_number: null,
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

function matches(row: Row, where: Row = {}): boolean {
  for (const [key, value] of Object.entries(where)) {
    if (value === undefined) continue;
    if (key === "OR" && Array.isArray(value)) {
      if (!value.some((sub) => matches(row, sub as Row))) return false;
      continue;
    }
    if (key === "AND" && Array.isArray(value)) {
      if (!value.every((sub) => matches(row, sub as Row))) return false;
      continue;
    }
    if (value && typeof value === "object" && "in" in value) {
      const list = (value as { in: unknown[] }).in;
      if (!list.includes(row[key])) return false;
      continue;
    }
    if (key === "tags" && value && typeof value === "object") {
      const filter = value as { has?: string; hasSome?: string[] };
      const tags = (row.tags as string[]) ?? [];
      if (filter.has !== undefined && !tags.includes(filter.has)) return false;
      if (filter.hasSome && !filter.hasSome.some((tag) => tags.includes(tag))) return false;
      continue;
    }
    if (value && typeof value === "object" && "contains" in value) {
      const filter = value as { contains: string; mode?: string };
      const actual = String(row[key] ?? "");
      const ok =
        filter.mode === "insensitive"
          ? actual.toLowerCase().includes(filter.contains.toLowerCase())
          : actual.includes(filter.contains);
      if (!ok) return false;
      continue;
    }
    if (row[key] !== value) return false;
  }
  return true;
}

function createSongDb(initial: SongRow[]) {
  const rows = new Map(initial.map((row) => [row.id, { ...row }]));
  const calls: Array<{ model: string; method: string; args: Row }> = [];

  const db = {
    song: {
      findUnique: async (args: Row) => {
        calls.push({ model: "song", method: "findUnique", args });
        return rows.get((args.where as Row).id as string) ?? null;
      },
      findMany: async (args: Row = {}) => {
        calls.push({ model: "song", method: "findMany", args });
        return [...rows.values()].filter((row) => matches(row, (args.where as Row) ?? {}));
      },
      create: async (args: Row) => {
        calls.push({ model: "song", method: "create", args });
        return { ...(args.data as Row) };
      },
      createMany: async (args: Row) => {
        calls.push({ model: "song", method: "createMany", args });
        return { count: (args.data as Row[]).length };
      },
      update: async (args: Row) => {
        calls.push({ model: "song", method: "update", args });
        const id = (args.where as Row).id as string;
        const current = rows.get(id)!;
        const data = args.data as Row;
        const next = {
          ...current,
          ...(data.title !== undefined ? { title: data.title as string } : {}),
          ...(data.artist !== undefined ? { artist: data.artist as string } : {}),
          ...(data.content !== undefined ? { content: data.content as string } : {}),
          ...(data.path !== undefined ? { path: data.path as string } : {}),
          ...(data.tags !== undefined ? { tags: data.tags as string[] } : {}),
          ...(data.song_number !== undefined ? { song_number: data.song_number as number } : {}),
          ...(data.deleted !== undefined ? { deleted: data.deleted as boolean } : {}),
          ...(data.purgeAt !== undefined ? { purgeAt: data.purgeAt as Date | null } : {}),
        };
        if (data.folder !== undefined) {
          const folder = data.folder as { connect?: { id: string }; disconnect?: boolean };
          next.folderId = folder.connect ? folder.connect.id : null;
        }
        rows.set(id, next);
        return next;
      },
      updateMany: async (args: Row) => {
        calls.push({ model: "song", method: "updateMany", args });
        return { count: rows.size };
      },
    },
    folder: {
      findUnique: async (args: Row) => {
        calls.push({ model: "folder", method: "findUnique", args });
        const id = (args.where as Row).id;
        return id === "folder-1" ? { id: "folder-1", name: "Hymns" } : null;
      },
      updateMany: async (args: Row) => {
        calls.push({ model: "folder", method: "updateMany", args });
        return { count: 1 };
      },
      update: async (args: Row) => {
        calls.push({ model: "folder", method: "update", args });
        return { id: (args.where as Row).id, updatedAt: new Date() };
      },
    },
  };

  return { db, rows, calls };
}

function service(initial: SongRow[] = []) {
  const fake = createSongDb(initial);
  const instance = new SongService(fake.db as never, "org-1", "en-US");
  return { ...fake, service: instance };
}

function updateArgs(calls: Array<{ model: string; method: string; args: Row }>) {
  return calls.filter((c) => c.model === "song" && c.method === "update").map((c) => c.args);
}

describe("SongService.list", () => {
  let harness: ReturnType<typeof service>;

  beforeEach(() => {
    harness = service([
      song({ id: "b", title: "be still", content: "{title: Be Still}\n\n[G]Be still", tags: ["calm"] }),
      song({ id: "a", title: "Amazing Grace", folderId: "folder-1", tags: ["grace"] }),
      song({
        id: "c",
        title: "Cornerstone",
        content: "{title: Cornerstone}\n{key: C}\n\n[C]Cornerstone",
        tags: ["grace", "easter"],
      }),
      song({ id: "d", title: "Deleted", deleted: true }),
    ]);
  });

  it("paginates and sorts case-insensitively by title", async () => {
    const result = await harness.service.list({});
    assert.deepEqual(
      result.songs.map((s) => s.id),
      ["a", "b", "c"],
    );
    assert.equal(result.total, 3);
    assert.equal(result.page, 1);
    assert.equal(result.limit, 20);
    assert.equal(result.totalPages, 1);
  });

  it("clamps page and limit, supports descending order and other sort fields", async () => {
    const pageZero = await harness.service.list({ page: 0, limit: 0 });
    assert.equal(pageZero.page, 1);
    assert.equal(pageZero.limit, 20);

    const huge = await harness.service.list({ limit: 9999 });
    assert.equal(huge.limit, 250);

    const descending = await harness.service.list({ sortOrder: "desc", limit: 2 });
    assert.deepEqual(
      descending.songs.map((s) => s.id),
      ["c", "b"],
    );
    assert.equal(descending.totalPages, 2);

    const second = await harness.service.list({ sortOrder: "desc", page: 2, limit: 2 });
    assert.deepEqual(
      second.songs.map((s) => s.id),
      ["a"],
    );

    const byArtist = await harness.service.list({ sortBy: "artist" });
    assert.equal(byArtist.total, 3);
  });

  it("filters by folder root, specific folder, and tag", async () => {
    const folder = await harness.service.list({ folder: "folder-1" });
    assert.deepEqual(
      folder.songs.map((s) => s.id),
      ["a"],
    );

    const root = await harness.service.list({ folder: "root" });
    assert.deepEqual(
      root.songs.map((s) => s.id),
      ["b", "c"],
    );

    const tag = await harness.service.list({ tag: "grace" });
    assert.deepEqual(
      tag.songs.map((s) => s.id),
      ["a", "c"],
    );
  });

  it("searches selected fields and merges tag matches", async () => {
    const titleOnly = await harness.service.list({
      search: "grace",
      searchFields: JSON.stringify({ title: true, artist: false, content: false, tags: false }),
    });
    assert.deepEqual(
      titleOnly.songs.map((s) => s.id),
      ["a"],
    );

    const tagsOnly = await harness.service.list({
      search: "GRACE",
      searchFields: JSON.stringify({ title: false, artist: false, content: false, tags: true }),
    });
    assert.deepEqual(
      tagsOnly.songs.map((s) => s.id),
      ["a", "c"],
    );

    const malformed = await harness.service.list({ search: "Amazing", searchFields: "{" });
    assert.deepEqual(
      malformed.songs.map((s) => s.id),
      ["a"],
    );

    const content = await harness.service.list({ search: "cornerstone" });
    assert.deepEqual(
      content.songs.map((s) => s.id),
      ["c"],
    );

    const inFolder = await harness.service.list({ folder: "folder-1", search: "grace" });
    assert.deepEqual(
      inFolder.songs.map((s) => s.id),
      ["a"],
    );
  });

  it("filters by the {key:} directive", async () => {
    harness.rows.set(
      "a",
      harness.rows.get("a")!,
    );
    const keyed = await harness.service.list({ key: "g" });
    assert.deepEqual(
      keyed.songs.map((s) => s.id),
      ["a"],
    );
    const missing = await harness.service.list({ key: "bb" });
    assert.deepEqual(missing.songs, []);
    const noDirective = await harness.service.list({ key: "" });
    assert.equal(noDirective.total, 3);
  });
});

describe("SongService reads", () => {
  it("returns live songs and rejects deleted or missing ones", async () => {
    const harness = service([
      song({ id: "live" }),
      song({ id: "deleted", deleted: true }),
    ]);
    const found = await harness.service.getById("live");
    assert.equal(found.id, "live");

    for (const id of ["deleted", "missing"]) {
      await assert.rejects(
        () => harness.service.getById(id),
        (error: { status: number; code: string }) => {
          assert.equal(error.status, 404);
          assert.equal(error.code, "SONG_NOT_FOUND");
          return true;
        },
      );
    }
  });

  it("searches lyrics while ignoring chord markers", async () => {
    const harness = service([
      song({
        id: "pt",
        title: "Deus Eterno",
        content: "Pois [D]só Tu és o [C#m]Deus eterno\n[C]Outra linha",
      }),
      song({
        id: "en",
        title: "Holy",
        content: "[G]Holy, [C]holy, [D]holy",
      }),
    ]);

    const result = await harness.service.searchLyrics({
      query: "Pois só Tu és o Deus eterno",
    });
    assert.deepEqual(
      result.songs.map((s) => s.id),
      ["pt"],
    );
    assert.equal(result.total, 1);
    assert.equal(result.page, 1);
    assert.equal(result.totalPages, 1);

    const paged = await harness.service.searchLyrics({ query: "holy", limit: 0, page: 0 });
    assert.equal(paged.page, 1);
    assert.equal(paged.total, 1);
    assert.equal(paged.totalPages, 1);

    const folder = await harness.service.searchLyrics({
      query: "holy",
      folder: "root",
    });
    assert.equal(folder.total, 1);

    const empty = await harness.service.searchLyrics({ query: "   \n" });
    assert.deepEqual(empty.songs, []);
    assert.equal(empty.total, 0);
    assert.equal(empty.totalPages, 0);
  });
});

describe("SongService writes", () => {
  it("creates songs with defaults and explicit paths", async () => {
    const harness = service([]);

    const defaulted = await harness.service.create({ title: "New Song" });
    assert.equal(defaulted.artist, "Unknown Artist");
    assert.match(String(defaulted.content), /\{title: New Song\}/);
    assert.match(String(defaulted.content), /\{key: G\}/);
    assert.equal(defaulted.path, "New Song.pro");

    const folder = await harness.service.create({
      title: "Nested",
      folderId: "folder-1",
      artist: "Ada",
      tags: ["x"],
    });
    assert.equal(folder.path, "Hymns/Nested.pro");
    assert.equal(folder.artist, "Ada");
    assert.deepEqual(folder.tags, ["x"]);

    const explicit = await harness.service.create({
      title: "Explicit",
      path: "Explicit.pro",
    });
    assert.equal(explicit.path, "Explicit.pro");

    const unknownFolder = await harness.service.create({
      title: "Loose",
      folderId: "missing-folder",
    });
    assert.equal(unknownFolder.path, "Loose.pro");
  });

  it("batch creates songs and touches every input folder", async () => {
    const harness = service([]);
    const result = await harness.service.batchCreate([
      { title: "One", folderId: "folder-1" },
      { title: "Two", folderId: null, artist: "Ada" },
    ]);
    assert.equal(result.count, 2);
    const folderCall = harness.calls.find(
      (c) => c.model === "folder" && c.method === "updateMany",
    );
    assert.deepEqual(folderCall?.args.where, { id: { in: ["folder-1", null] } });
  });

  it("appends, replaces, and removes tags in batch", async () => {
    const harness = service([
      song({ id: "one", tags: ["a", "b"] }),
      song({ id: "two", tags: ["a"] }),
    ]);

    const appended = await harness.service.batchUpdateTags(["one", "two"], ["b", "c"], "append");
    assert.deepEqual(appended, { success: true, count: 2 });
    assert.deepEqual([...harness.rows.get("one")!.tags], ["a", "b", "c"]);
    assert.deepEqual([...harness.rows.get("two")!.tags], ["a", "b", "c"]);

    const replaced = await harness.service.batchUpdateTags(["one"], ["x", "x"], "replace");
    assert.equal(replaced.count, 1);
    assert.deepEqual([...harness.rows.get("one")!.tags], ["x"]);

    const removed = await harness.service.batchUpdateTags(["one", "two"], ["a"], "remove");
    assert.equal(removed.count, 2);
    assert.deepEqual([...harness.rows.get("one")!.tags], ["x"]);
    assert.deepEqual([...harness.rows.get("two")!.tags], ["b", "c"]);
  });

  it("updates patch fields, connects/disconnects folders, and rejects stale writes", async () => {
    const harness = service([song({ id: "one", folderId: null })]);
    const current = harness.rows.get("one")!;

    await harness.service.update("one", current.updatedAt, {
      title: "New",
      artist: "Ada",
      content: "body",
      path: "New.pro",
      tags: ["t"],
      song_number: 12,
      folderId: "folder-1",
    });
    assert.equal(harness.rows.get("one")!.title, "New");
    assert.equal(harness.rows.get("one")!.folderId, "folder-1");
    assert.deepEqual(
      harness.calls.filter((c) => c.model === "folder" && c.method === "update").map((c) => c.args),
      [{ where: { id: "folder-1" }, data: {}, select: { parentId: true } }],
    );

    await harness.service.update("one", harness.rows.get("one")!.updatedAt, {
      folderId: null,
    });
    assert.equal(harness.rows.get("one")!.folderId, null);

    await assert.rejects(
      () => harness.service.update("one", new Date(0), {}),
      (error: { status: number }) => error.status === 409,
    );
  });

  it("soft deletes songs, touches the folder, and restores them", async () => {
    const harness = service([song({ id: "one", folderId: "folder-1" })]);
    await harness.service.delete("one");
    assert.equal(harness.rows.get("one")!.deleted, true);
    assert.ok(harness.rows.get("one")!.purgeAt instanceof Date);
    assert.deepEqual(
      harness.calls.filter((c) => c.model === "folder" && c.method === "update").map((c) => c.args),
      [{ where: { id: "folder-1" }, data: {}, select: { parentId: true } }],
    );

    const restored = await harness.service.restore("one");
    assert.equal(restored!.deleted, false);
    assert.equal(restored!.purgeAt, null);

    for (const id of ["one", "missing"]) {
      await assert.rejects(
        () => harness.service.restore(id),
        (error: { status: number; code: string }) => {
          assert.equal(error.status, 404);
          assert.equal(error.code, "SONG_NOT_FOUND");
          return true;
        },
      );
    }
  });

  it("lists trashed songs", async () => {
    const harness = service([
      song({ id: "live" }),
      song({ id: "trash", deleted: true }),
    ]);
    const trashed = await harness.service.listTrashed();
    assert.deepEqual(
      trashed.map((s) => s.id),
      ["trash"],
    );
  });

  it("moves songs between folders and rejects stale moves", async () => {
    const harness = service([song({ id: "one", folderId: "folder-1" })]);
    const current = harness.rows.get("one")!;

    await harness.service.move("one", current.updatedAt, null, "Moved.pro");
    assert.equal(harness.rows.get("one")!.folderId, null);
    assert.equal(harness.rows.get("one")!.path, "Moved.pro");

    await harness.service.move("one", harness.rows.get("one")!.updatedAt, "folder-1");
    assert.equal(harness.rows.get("one")!.folderId, "folder-1");
    assert.equal(harness.rows.get("one")!.path, "Hymns/Amazing Grace.pro");

    await assert.rejects(
      () => harness.service.move("one", new Date(0), null),
      (error: { status: number }) => error.status === 409,
    );
  });
});
