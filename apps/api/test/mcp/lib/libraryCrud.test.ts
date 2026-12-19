// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import type { McpContext } from "../../../src/mcp/context.js";
import {
  collectionAddSongs,
  collectionRemoveSongs,
  createAgendaEvent,
  createFolder,
  createCollection,
  deleteAgendaEvent,
  deleteCollection,
  getAgendaEvent,
  getCollection,
  listAgenda,
  listCollections,
  listFolders,
  updateAgendaEvent,
  updateCollection,
} from "../../../src/mcp/lib/libraryCrud.js";

type Row = Record<string, unknown>;

let folders: Row[];
let collections: Row[];
let agenda: Row[];
let lastQuery: Row;

function db() {
  return {
    folder: {
      findMany: async (args: Row) => {
        lastQuery = args;
        return folders;
      },
    },
    collection: {
      findMany: async () => collections,
      findFirst: async (args: Row) => {
        lastQuery = args;
        return collections[0] ?? null;
      },
      create: async (args: Row) => {
        lastQuery = args;
        return {
          ...(args.data as Row),
          updatedAt: new Date("2026-01-01T00:00:00.000Z"),
          _count: { songs: 0 },
        };
      },
      update: async (args: Row) => {
        lastQuery = args;
        return {
          ...collections[0],
          ...(args.data as Row),
          updatedAt: new Date("2026-01-02T00:00:00.000Z"),
          _count: { songs: 2 },
        };
      },
    },
    service: {
      findFirst: async (args: Row) => {
        lastQuery = args;
        const where = args.where as Row | undefined;
        return where?.id ? { id: where.id } : null;
      },
    },
    member: {
      findMany: async (args: Row) => {
        lastQuery = args;
        const where = args.where as Row | undefined;
        const ids = Array.isArray((where?.id as Row | undefined)?.in)
          ? ((where?.id as Row).in as string[])
          : [];
        return ids.map((id) => ({ id }));
      },
    },
    responsibilityDefinition: {
      findMany: async (args: Row) => {
        lastQuery = args;
        const where = args.where as Row | undefined;
        const ids = Array.isArray((where?.id as Row | undefined)?.in)
          ? ((where?.id as Row).in as string[])
          : [];
        return ids.map((id) => ({ id }));
      },
    },
    agendaEvent: {
      count: async () => agenda.length,
      findMany: async () => agenda,
      findFirst: async () => agenda[0] ?? null,
      create: async (args: Row) => ({
        ...(args.data as Row),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      }),
      update: async (args: Row) => {
        lastQuery = args;
        return {
          ...agenda[0],
          ...(args.data as Row),
          updatedAt: new Date("2026-01-02T00:00:00.000Z"),
        };
      },
    },
  };
}

function ctx(overrides: Partial<McpContext> = {}): McpContext {
  return {
    user: { id: "u1", workspaceId: "org-1", roles: ["owner"], role: "owner" },
    orgId: "org-1",
    locale: "en-US",
    db: db() as never,
    token: "token",
    entitled: true,
    ...overrides,
  };
}

beforeEach(() => {
  folders = [
    {
      id: "f1",
      name: "Hymns",
      parentId: null,
      color: "#fff",
      icon: "music",
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    },
  ];
  collections = [
    {
      id: "c1",
      name: "Sunday",
      description: "Set",
      color: "blue",
      icon: "music",
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      _count: { songs: 3 },
      songs: [
        { id: "s1", title: "A", artist: "B" },
        { id: "s2", title: "C", artist: "D" },
      ],
    },
  ];
  agenda = [
    {
      id: "e1",
      title: "Rehearsal",
      date: "2026-03-01",
      time: "19:00",
      type: "Rehearsal",
      durationMinutes: 90,
      location: "Room",
      notes: null,
      linkedServiceId: null,
      responsibilities: [],
      reminder: { enabled: false, label: "" },
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    },
  ];
  lastQuery = {};
});

describe("MCP folder listing", () => {
  it("filters by parent and serializes rows", async () => {
    const all = await listFolders(ctx());
    assert.equal(all.count, 1);
    assert.deepEqual(all.folders[0], {
      id: "f1",
      name: "Hymns",
      parentId: null,
      color: "#fff",
      icon: "music",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    await listFolders(ctx(), "parent-1");
    assert.equal((lastQuery.where as Row).parentId, "parent-1");
    await listFolders(ctx(), null);
    assert.equal((lastQuery.where as Row).parentId, null);
  });

  it("refuses writes without an active subscription", async () => {
    await assert.rejects(
      () => createFolder(ctx({ entitled: false }), { name: "Hymns" }),
      /subscription is inactive/,
    );
  });
});

describe("MCP collection reads", () => {
  it("lists collections with song counts", async () => {
    const result = await listCollections(ctx());
    assert.equal(result.count, 1);
    assert.equal(result.collections[0]!.songCount, 3);
    assert.equal(result.collections[0]!.updatedAt, "2026-01-01T00:00:00.000Z");
  });

  it("returns a membership tip when songs are not requested", async () => {
    const result = await getCollection(ctx(), "c1");
    assert.match(String(result.tip), /include=ids\|songs/);
    assert.equal(lastQuery.include !== undefined, true);
  });

  it("paginates ids and full songs", async () => {
    const ids = await getCollection(ctx(), "c1", { include: "ids", page: 1, limit: 25 });
    assert.deepEqual((ids.collection as Row).songIds, ["s1", "s2"]);
    assert.equal(ids.total, 3);
    assert.equal(ids.totalPages, 1);
    assert.equal(ids.nextPage, null);

    const songs = await getCollection(ctx(), "c1", { include: "songs", page: 2, limit: 1 });
    assert.deepEqual((songs.collection as Row).songs, [
      { id: "s1", title: "A", artist: "B" },
      { id: "s2", title: "C", artist: "D" },
    ]);
    assert.equal(songs.page, 2);
    assert.equal(songs.limit, 1);
    assert.equal(songs.nextPage, 3);
  });

  it("throws for missing collections", async () => {
    collections = [];
    await assert.rejects(() => getCollection(ctx(), "missing"), /Collection not found/);
  });
});

describe("MCP collection writes", () => {
  it("creates a collection with defaults and connected songs", async () => {
    const created = await createCollection(ctx(), {
      name: "  Youth  ",
      songIds: ["s1"],
    });
    assert.equal(created.created, true);
    assert.equal(created.collection.name, "Youth");
    assert.equal(created.collection.description, null);
    assert.equal(created.collection.color, "default");
    const data = lastQuery.data as Row;
    assert.deepEqual(data.songs, { connect: [{ id: "s1" }] });
  });

  it("updates with a matching revision and rejects stale writes", async () => {
    const updated = await updateCollection(ctx(), {
      collectionId: "c1",
      updatedAt: "2026-01-01T00:00:00.000Z",
      name: "  New  ",
      description: null,
      color: "red",
    });
    assert.equal(updated.updated, true);
    assert.equal(updated.collection.name, "New");
    assert.equal((lastQuery.data as Row).description, null);

    await assert.rejects(
      () => updateCollection(ctx(), { collectionId: "c1", updatedAt: "2020-01-01T00:00:00.000Z" }),
      /modified elsewhere/,
    );
  });

  it("deletes, adds, and removes songs", async () => {
    const deleted = await deleteCollection(ctx(), "c1");
    assert.deepEqual(deleted, { deleted: true, collectionId: "c1" });
    assert.equal((lastQuery.data as Row).deleted, true);

    await collectionAddSongs(ctx(), { collectionId: "c1", songIds: ["s1", "s2"] });
    assert.deepEqual((lastQuery.data as Row).songs, {
      connect: [{ id: "s1" }, { id: "s2" }],
    });

    await collectionRemoveSongs(ctx(), { collectionId: "c1", songIds: ["s1"] });
    assert.deepEqual((lastQuery.data as Row).songs, { disconnect: [{ id: "s1" }] });

    collections = [];
    await assert.rejects(
      () => updateCollection(ctx(), { collectionId: "x", updatedAt: "2026-01-01" }),
      /not found/,
    );
    await assert.rejects(() => deleteCollection(ctx(), "x"), /not found/);
    await assert.rejects(
      () => collectionAddSongs(ctx(), { collectionId: "x", songIds: [] }),
      /not found/,
    );
    await assert.rejects(
      () => collectionRemoveSongs(ctx(), { collectionId: "x", songIds: [] }),
      /not found/,
    );
  });
});

describe("MCP agenda", () => {
  it("lists upcoming events with counts and a helpful empty hint", async () => {
    const result = await listAgenda(ctx(), { from: "2026-01-01", limit: 5 });
    assert.equal(result.totalCount, 1);
    assert.equal(result.events[0]!.title, "Rehearsal");
    assert.match(String(result.hint), /event\.id exactly/);

    agenda = [];
    const empty = await listAgenda(ctx());
    assert.match(String(empty.hint), /No agenda events/);
  });

  it("gets one event or reports missing", async () => {
    const found = await getAgendaEvent(ctx(), "e1");
    assert.equal(found.event.id, "e1");
    agenda = [];
    await assert.rejects(() => getAgendaEvent(ctx(), "e1"), /Agenda event not found/);
  });

  it("creates events with default duration and unlinked warnings", async () => {
    const result = await createAgendaEvent(ctx(), {
      title: "  Service  ",
      date: "2026-03-01",
      time: "10:00",
      type: " Service ",
      responsibilities: [{ categoryId: "worship", assignees: [{ name: "Ada" }] }],
    });
    assert.equal(result.created, true);
    assert.equal(result.event.title, "Service");
    assert.equal(result.event.type, "Service");
    assert.equal(result.defaults.durationMinutes.source, "default");
    assert.equal(result.defaults.durationMinutes.value, 60);
    assert.equal(result.warnings[0], "assignee_unlinked");

    const explicit = await createAgendaEvent(ctx(), {
      title: "Rehearsal",
      date: "2026-03-01",
      time: "10:00",
      type: "Rehearsal",
      durationMinutes: 45,
      location: "Room",
      notes: "Notes",
      linkedServiceId: "svc",
    });
    assert.equal(explicit.defaults.durationMinutes.source, "user");
    assert.equal(explicit.defaults.durationMinutes.value, 45);
    assert.equal(explicit.event.location, "Room");
  });

  it("updates events with revision checks and normalized responsibilities", async () => {
    const updated = await updateAgendaEvent(ctx(), {
      eventId: "e1",
      updatedAt: "2026-01-01T00:00:00.000Z",
      title: "  New  ",
      date: "2026-03-02",
      time: "20:00",
      type: " Service ",
      durationMinutes: 30,
      location: null,
      notes: null,
      linkedServiceId: null,
      responsibilities: [{ categoryId: "tech", assignees: [] }],
    });
    assert.equal(updated.updated, true);
    assert.equal(updated.event.title, "New");
    assert.equal(updated.event.type, "Service");
    assert.deepEqual(updated.warnings, []);

    await assert.rejects(
      () => updateAgendaEvent(ctx(), { eventId: "e1", updatedAt: "2020-01-01" }),
      /modified elsewhere/,
    );
    agenda = [];
    await assert.rejects(
      () => updateAgendaEvent(ctx(), { eventId: "e1", updatedAt: "2026-01-01" }),
      /not found/,
    );
  });

  it("soft deletes events and reports missing rows", async () => {
    const result = await deleteAgendaEvent(ctx(), "e1");
    assert.deepEqual(result, { deleted: true, eventId: "e1" });
    assert.equal((lastQuery.data as Row).deleted, true);

    agenda = [];
    await assert.rejects(() => deleteAgendaEvent(ctx(), "e1"), /not found/);
  });
});
