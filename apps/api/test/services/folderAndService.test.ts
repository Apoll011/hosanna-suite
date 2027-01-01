// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "../../src/database/prisma.js";
import { FolderService } from "../../src/services/folder.service.js";
import { ServiceService } from "../../src/services/service.service.js";

type Row = Record<string, unknown>;

type FolderRow = {
  id: string;
  name: string;
  parentId: string | null;
  color: string;
  icon: string;
  deleted: boolean;
  updatedAt: Date;
  purgeAt?: Date | null;
};

type ServiceRow = {
  id: string;
  name: string;
  date: string;
  notes: string | null;
  elements: Row[] | null;
  archived: boolean;
  draft: boolean;
  deleted: boolean;
  updatedAt: Date;
  createdAt: Date;
  purgeAt?: Date | null;
};

type AgendaEventRow = {
  id: string;
  linkedServiceId: string | null;
  deleted: boolean;
  purgeAt?: Date | null;
};

function folder(overrides: Partial<FolderRow> = {}): FolderRow {
  return {
    id: "folder-1",
    name: "Hymns",
    parentId: null,
    color: "default",
    icon: "default",
    deleted: false,
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function listService(overrides: Partial<ServiceRow> = {}): ServiceRow {
  return {
    id: "service-1",
    name: "Sunday",
    date: "2026-03-01",
    notes: "",
    elements: [],
    archived: false,
    draft: false,
    deleted: false,
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function folderHarness(initial: FolderRow[], songs: Row[] = []) {
  const folders = new Map(initial.map((row) => [row.id, { ...row }]));
  const songsById = new Map(songs.map((row) => [String(row.id), { ...row }]));
  const calls: Array<{ model: string; method: string; args: Row }> = [];

  const db = {
    folder: {
      findMany: async (args: Row = {}) => {
        calls.push({ model: "folder", method: "findMany", args });
        const where = (args.where as Row) ?? {};
        return [...folders.values()].filter((row) => {
          for (const [key, value] of Object.entries(where)) {
            if (value === undefined) continue;
            if (row[key as keyof FolderRow] !== value) return false;
          }
          return true;
        });
      },
      findUnique: async (args: Row) => {
        calls.push({ model: "folder", method: "findUnique", args });
        return folders.get((args.where as Row).id as string) ?? null;
      },
      count: async (args: Row) => {
        calls.push({ model: "folder", method: "count", args });
        const parentId = (args.where as Row).parentId ?? null;
        return [...folders.values()].filter((row) => row.parentId === parentId).length;
      },
      create: async (args: Row) => {
        calls.push({ model: "folder", method: "create", args });
        const row = {
          ...(args.data as Row),
          deleted: false,
          updatedAt: new Date("2026-01-02T00:00:00.000Z"),
        } as FolderRow;
        folders.set(row.id, row);
        return row;
      },
      update: async (args: Row) => {
        calls.push({ model: "folder", method: "update", args });
        const id = (args.where as Row).id as string;
        const current = folders.get(id)!;
        const data = args.data as Row;
        const next = {
          ...current,
          ...(data.name !== undefined ? { name: data.name as string } : {}),
          ...(data.parentId !== undefined ? { parentId: data.parentId as string | null } : {}),
          ...(data.color !== undefined ? { color: data.color as string } : {}),
          ...(data.icon !== undefined ? { icon: data.icon as string } : {}),
          ...(data.deleted !== undefined ? { deleted: data.deleted as boolean } : {}),
          ...(data.purgeAt !== undefined ? { purgeAt: data.purgeAt as Date | null } : {}),
          updatedAt: new Date("2026-01-03T00:00:00.000Z"),
        };
        folders.set(id, next);
        if (args.select) return { parentId: next.parentId };
        return next;
      },
      updateMany: async (args: Row) => {
        calls.push({ model: "folder", method: "updateMany", args });
        return { count: 1 };
      },
    },
    song: {
      findMany: async (args: Row) => {
        calls.push({ model: "song", method: "findMany", args });
        const folderId = (args.where as Row).folderId;
        return [...songsById.values()].filter((row) => row.folderId === folderId);
      },
      count: async (args: Row) => {
        calls.push({ model: "song", method: "count", args });
        const folderId = (args.where as Row).folderId ?? null;
        return [...songsById.values()].filter((row) => row.folderId === folderId).length;
      },
      update: async (args: Row) => {
        calls.push({ model: "song", method: "update", args });
        const id = (args.where as Row).id as string;
        const current = songsById.get(id)!;
        const data = args.data as Row;
        const next = {
          ...current,
          ...(data.path !== undefined ? { path: data.path as string } : {}),
        };
        if (data.folder !== undefined) {
          const folder = data.folder as { disconnect?: boolean };
          next.folderId = folder.disconnect ? null : next.folderId;
        }
        songsById.set(id, next);
        return next;
      },
      updateMany: async (args: Row) => {
        calls.push({ model: "song", method: "updateMany", args });
        return { count: 1 };
      },
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  };

  return { db, folders, songsById, calls };
}

function folderService(initial: FolderRow[], songs: Row[] = []) {
  const harness = folderHarness(initial, songs);
  return {
    ...harness,
    service: new FolderService(harness.db as never, "org-1", "en-US"),
  };
}

function serviceHarness(initial: ServiceRow[], initialEvents: AgendaEventRow[] = []) {
  const rows = new Map(initial.map((row) => [row.id, { ...row }]));
  const agendaEvents = new Map(initialEvents.map((row) => [row.id, { ...row }]));
  const calls: Array<{ model: string; method: string; args: Row }> = [];

  const db = {
    service: {
      findMany: async (args: Row = {}) => {
        calls.push({ model: "service", method: "findMany", args });
        const where = (args.where as Row) ?? {};
        return [...rows.values()].filter((row) => {
          for (const [key, value] of Object.entries(where)) {
            if (value === undefined) continue;
            if (row[key as keyof ServiceRow] !== value) return false;
          }
          return true;
        });
      },
      findUnique: async (args: Row) => {
        calls.push({ model: "service", method: "findUnique", args });
        return rows.get((args.where as Row).id as string) ?? null;
      },
      count: async (args: Row) => {
        calls.push({ model: "service", method: "count", args });
        const ids = ((args.where as Row).id as { in: string[] }).in;
        return ids.filter((id) => rows.has(id)).length;
      },
      create: async (args: Row) => {
        calls.push({ model: "service", method: "create", args });
        const data = args.data as Row;
        const row = {
          ...data,
          date: data.date instanceof Date ? data.date : new Date(String(data.date)),
          deleted: false,
          archived: false,
          draft: Boolean(data.draft),
          updatedAt: new Date("2026-01-02T00:00:00.000Z"),
          createdAt: new Date("2026-01-02T00:00:00.000Z"),
        } as ServiceRow;
        rows.set(row.id, row);
        return row;
      },
      update: async (args: Row) => {
        calls.push({ model: "service", method: "update", args });
        const id = (args.where as Row).id as string;
        const current = rows.get(id)!;
        const data = args.data as Row;
        const next = { ...current } as ServiceRow;
        for (const [key, value] of Object.entries(data)) {
          if (value !== undefined) (next as Row)[key] = value;
        }
        next.updatedAt = new Date("2026-01-03T00:00:00.000Z");
        rows.set(id, next);
        return next;
      },
    },
    agendaEvent: {
      updateMany: async (args: Row) => {
        calls.push({ model: "agendaEvent", method: "updateMany", args });
        const where = (args.where as Row) ?? {};
        const data = args.data as Row;
        let count = 0;
        for (const row of agendaEvents.values()) {
          const matches = Object.entries(where).every(
            ([key, value]) => row[key as keyof AgendaEventRow] === value,
          );
          if (!matches) continue;
          for (const [key, value] of Object.entries(data)) {
            if (value !== undefined) (row as Row)[key] = value;
          }
          count += 1;
        }
        return { count };
      },
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  };

  return { db, rows, agendaEvents, calls };
}

function serviceService(initial: ServiceRow[], initialEvents: AgendaEventRow[] = []) {
  const harness = serviceHarness(initial, initialEvents);
  return {
    ...harness,
    service: new ServiceService(harness.db as never, "org-1", "en-US"),
  };
}

describe("FolderService", () => {
  it("lists folders with song and folder counts plus root songs", async () => {
    const harness = folderService(
      [folder({ id: "root" }), folder({ id: "child", parentId: "root" })],
      [
        { id: "s1", folderId: null },
        { id: "s2", folderId: "root" },
        { id: "s3", folderId: "child" },
      ],
    );

    const result = await harness.service.listWithCounts();
    assert.equal(result.rootSongsCount, 1);
    const byId = Object.fromEntries(result.folders.map((f) => [f.id, f]));
    assert.equal(byId.root!.songCount, 1);
    assert.equal(byId.root!.folderCount, 1);
    assert.equal(byId.child!.songCount, 1);
    assert.equal(byId.child!.folderCount, 0);

    assert.deepEqual(
      (await harness.service.listFlat()).map((f) => f.id),
      ["root", "child"],
    );
  });

  it("reads live folders and rejects missing or deleted ones", async () => {
    const harness = folderService([
      folder({ id: "live" }),
      folder({ id: "deleted", deleted: true }),
    ]);
    assert.equal((await harness.service.getById("live")).id, "live");
    for (const id of ["deleted", "missing"]) {
      await assert.rejects(
        () => harness.service.getById(id),
        (error: { status: number; code: string }) => {
          assert.equal(error.status, 404);
          assert.equal(error.code, "FOLDER_NOT_FOUND");
          return true;
        },
      );
    }
  });

  it("creates folders with trimmed names and defaults", async () => {
    const harness = folderService([folder({ id: "folder-1" })]);
    const created = await harness.service.create("  Hymns  ");
    assert.equal(created.name, "Hymns");
    assert.equal(created.parentId, null);
    assert.equal(created.color, "default");
    assert.equal(created.icon, "default");

    await harness.service.create("Nested", "folder-1", "rose", "star");
    const create = harness.calls.filter((c) => c.method === "create").at(-1)!;
    assert.deepEqual(create.args.data, {
      id: create.args.data!.id,
      name: "Nested",
      color: "rose",
      icon: "star",
      parentId: "folder-1",
    });
    assert.deepEqual(
      harness.calls.filter((c) => c.method === "update").map((c) => c.args.where),
      [{ id: "folder-1" }],
    );
  });

  it("updates folders, cascades renamed paths, and rejects stale writes", async () => {
    const harness = folderService(
      [folder({ id: "folder-1", name: "Hymns" }), folder({ id: "parent-1", name: "Top" })],
      [
        { id: "s1", folderId: "folder-1", title: "Amazing Grace", path: "Hymns/Amazing Grace.pro" },
        { id: "s2", folderId: "folder-1", title: "Holy", path: "Hymns/Holy.pro" },
      ],
    );

    const updated = await harness.service.update(
      "folder-1",
      harness.folders.get("folder-1")!.updatedAt,
      "Songs",
      "parent-1",
      "rose",
      "star",
    );
    assert.equal(updated.name, "Songs");
    assert.equal(harness.songsById.get("s1")!.path, "Songs/Amazing Grace.pro");
    assert.equal(harness.songsById.get("s2")!.path, "Songs/Holy.pro");

    await harness.service.update("folder-1", harness.folders.get("folder-1")!.updatedAt);
    await assert.rejects(
      () => harness.service.update("folder-1", new Date(0), "Nope"),
      (error: { status: number }) => error.status === 409,
    );
  });

  it("soft deletes content to root, reparents children, and restores", async () => {
    const harness = folderService(
      [folder({ id: "folder-1", parentId: "parent-1" }), folder({ id: "parent-1" })],
      [{ id: "s1", folderId: "folder-1", title: "Grace", path: "Hymns/Grace.pro" }],
    );
    const result = await harness.service.deleteMovingContentToRoot("folder-1");
    assert.deepEqual(result, { movedSongs: 1, movedFolders: 0 });
    assert.equal(harness.songsById.get("s1")!.folderId, null);
    assert.equal(harness.songsById.get("s1")!.path, "Grace.pro");
    assert.equal(harness.folders.get("folder-1")!.deleted, true);
    assert.ok(
      harness.calls.some(
        (c) =>
          c.model === "folder" &&
          c.method === "updateMany" &&
          (c.args.data as Row).parentId === "parent-1",
      ),
    );

    const restored = await harness.service.restore("folder-1");
    assert.equal(restored!.deleted, false);
    await assert.rejects(
      () => harness.service.restore("folder-1"),
      (error: { status: number }) => {
        assert.equal(error.status, 404);
        return true;
      },
    );
  });

  it("deletes a folder tree with content recursively and restores trashed folders", async () => {
    const harness = folderService(
      [
        folder({ id: "folder-1", parentId: null }),
        folder({ id: "folder-2", parentId: "folder-1" }),
        folder({ id: "trash", deleted: true }),
      ],
      [
        { id: "s1", folderId: "folder-1", title: "One", path: "Hymns/One.pro" },
        { id: "s2", folderId: "folder-2", title: "Two", path: "Hymns/Nested/Two.pro" },
      ],
    );

    const originalInfo = console.error;
    const originalMembers = prisma.member.findMany;
    console.error = () => {};
    (prisma.member as { findMany: unknown }).findMany = async () => [];
    try {
      const result = await harness.service.deleteWithContent("folder-1");
      assert.deepEqual(result, { parentId: null, deletedSongs: 2, deletedFolders: 1 });
      assert.equal(harness.folders.get("folder-1")!.deleted, true);
      assert.equal(harness.folders.get("folder-2")!.deleted, true);
      await new Promise((resolve) => setTimeout(resolve, 20));
    } finally {
      console.error = originalInfo;
      (prisma.member as { findMany: unknown }).findMany = originalMembers;
    }

    const trashed = await harness.service.listTrashed();
    assert.deepEqual(new Set(trashed.map((f) => f.id)), new Set(["folder-1", "folder-2", "trash"]));

    await assert.rejects(
      () => harness.service.deleteWithContent("missing"),
      (error: { status: number }) => error.status === 404,
    );
  });
});

describe("ServiceService", () => {
  it("lists full and metadata-only rows with archived filtering", async () => {
    const harness = serviceService([
      listService({ id: "a", name: "A", date: "2026-01-01" }),
      listService({
        id: "b",
        name: "B",
        date: "2026-02-01",
        archived: true,
        elements: [{ type: "song", songId: "s1" }, { type: "note" }],
      }),
      listService({ id: "c", deleted: true }),
    ]);

    const active = await harness.service.list();
    assert.deepEqual(
      active.map((s) => s.id),
      ["a"],
    );

    const archived = await harness.service.list({ archived: true });
    assert.deepEqual(
      archived.map((s) => s.id),
      ["b"],
    );

    const all = await harness.service.list({ includeArchived: true });
    assert.deepEqual(
      all.map((s) => s.id),
      ["a", "b"],
    );

    const metadata = await harness.service.list({ metadataOnly: true });
    assert.equal(metadata[0]!.elementCount, 0);
    assert.equal(metadata[0]!.hasSongs, false);

    const archivedMetadata = await harness.service.list({
      includeArchived: true,
      metadataOnly: true,
    });
    assert.equal(archivedMetadata[1]!.elementCount, 2);
    assert.equal(archivedMetadata[1]!.hasSongs, true);
  });

  it("serializes full, list, and MCP shapes", async () => {
    const harness = serviceService([
      listService({
        id: "a",
        elements: null,
        notes: null,
      }),
      listService({ id: "b", elements: [{ type: "song", songId: "s1" }] }),
    ]);

    const full = await harness.service.getByIdSerialized("a");
    assert.deepEqual(full.elements, []);
    assert.equal(full.notes, "");
    assert.equal(full.archived, false);

    const mcp = await harness.service.getByIdForMcp("b");
    assert.equal(mcp.elementCount, 1);

    const mcpNull = await harness.service.getByIdForMcp("a");
    assert.equal(mcpNull.elementCount, 0);

    await assert.rejects(
      () => harness.service.getById("missing"),
      (error: { status: number; code: string }) => {
        assert.equal(error.status, 404);
        assert.equal(error.code, "SERVICE_NOT_FOUND");
        return true;
      },
    );
  });

  it("creates and updates services with date validation and concurrency checks", async () => {
    const harness = serviceService([listService({ id: "one" })]);

    const created = await harness.service.create({
      name: "Sunday",
      date: "2026-03-01",
    });
    assert.equal(created.name, "Sunday");
    assert.equal(created.date, "2026-03-01");
    assert.equal(created.draft, true);
    assert.equal(created.notes, "");

    await assert.rejects(
      () => harness.service.create({ name: "Bad", date: "not-a-date" }),
      (error: { status: number; code: string }) => {
        assert.equal(error.status, 400);
        assert.equal(error.code, "VALIDATION_ERROR");
        return true;
      },
    );

    const updated = await harness.service.update("one", harness.rows.get("one")!.updatedAt, {
      name: "Sunday PM",
      notes: "Updated",
      archived: true,
      draft: false,
      elements: [{ type: "note" }],
    });
    assert.equal(updated.name, "Sunday PM");
    assert.equal(updated.archived, true);
    assert.equal(updated.draft, false);

    await assert.rejects(
      () =>
        harness.service.update("one", harness.rows.get("one")!.updatedAt, {
          date: "31-12-2026",
        }),
      (error: { status: number }) => error.status === 400,
    );

    await assert.rejects(
      () => harness.service.update("one", new Date(0), {}),
      (error: { status: number }) => error.status === 409,
    );
  });

  it("soft deletes, restores, lists trash, and updates elements", async () => {
    const harness = serviceService([listService({ id: "one" })]);

    await harness.service.updateElements("one", harness.rows.get("one")!.updatedAt, [
      { type: "note" },
    ]);
    assert.deepEqual(harness.rows.get("one")!.elements, [{ type: "note" }]);

    await assert.rejects(
      () => harness.service.updateElements("one", new Date(0), []),
      (error: { status: number }) => error.status === 409,
    );

    await harness.service.delete("one");
    assert.equal(harness.rows.get("one")!.deleted, true);
    assert.ok(harness.rows.get("one")!.purgeAt instanceof Date);

    const trashed = await harness.service.listTrashed();
    assert.deepEqual(
      trashed.map((s) => s.id),
      ["one"],
    );

    const restored = await harness.service.restore("one");
    assert.equal(harness.rows.get("one")!.deleted, false);
    assert.equal(restored.archived, false);

    await assert.rejects(
      () => harness.service.restore("one"),
      (error: { status: number }) => error.status === 404,
    );
  });

  it("soft deletes linked agenda events with the service", async () => {
    const harness = serviceService(
      [listService({ id: "one" }), listService({ id: "other" })],
      [
        { id: "linked", linkedServiceId: "one", deleted: false, purgeAt: null },
        { id: "other-event", linkedServiceId: "other", deleted: false, purgeAt: null },
        {
          id: "already-trashed",
          linkedServiceId: "one",
          deleted: true,
          purgeAt: new Date("2026-01-01T00:00:00.000Z"),
        },
      ],
    );

    await harness.service.delete("one");

    const service = harness.rows.get("one")!;
    assert.equal(service.deleted, true);
    assert.ok(service.purgeAt instanceof Date);
    assert.equal(harness.agendaEvents.get("linked")!.deleted, true);
    assert.ok(harness.agendaEvents.get("linked")!.purgeAt instanceof Date);
    assert.equal(harness.agendaEvents.get("other-event")!.deleted, false);
    assert.deepEqual(
      harness.agendaEvents.get("already-trashed")!.purgeAt,
      new Date("2026-01-01T00:00:00.000Z"),
    );
  });

  it("soft deletes a service with no linked agenda events", async () => {
    const harness = serviceService(
      [listService({ id: "one" })],
      [{ id: "unlinked", linkedServiceId: null, deleted: false, purgeAt: null }],
    );

    await harness.service.delete("one");

    assert.equal(harness.rows.get("one")!.deleted, true);
    assert.equal(harness.agendaEvents.get("unlinked")!.deleted, false);
  });
});
