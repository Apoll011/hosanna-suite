// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FolderRepository } from "../../src/repositories/folder.repository.js";
import { SongRepository } from "../../src/repositories/song.repository.js";
import { ServiceRepository } from "../../src/repositories/service.repository.js";
import {
  ServiceNoteRepository,
  visibleNotesWhere,
} from "../../src/repositories/serviceNote.repository.js";

type Call = { model: string; method: string; args: Record<string, unknown> };

function recordingDb(response: unknown = {}) {
  const calls: Call[] = [];
  const model = (name: string) =>
    new Proxy(
      {},
      {
        get:
          (_target, method) =>
          async (args: Record<string, unknown> = {}) => {
            calls.push({ model: name, method: String(method), args });
            if (typeof response === "function") return response(name, String(method), args);
            return response;
          },
      },
    );

  const db = {
    song: model("song"),
    folder: model("folder"),
    service: model("service"),
    serviceNote: model("serviceNote"),
  };
  return { db, calls };
}

describe("SongRepository", () => {
  it("forwards song queries to the org-scoped client", async () => {
    const { db, calls } = recordingDb({ ok: true });
    const repo = new SongRepository(db as never);

    assert.deepEqual(await repo.findById("s1"), { ok: true });
    assert.deepEqual(await repo.findMany({ deleted: false }, { title: "asc" }), { ok: true });
    assert.deepEqual(await repo.create({ id: "s1", title: "T" } as never), { ok: true });
    assert.deepEqual(await repo.createMany([{ id: "s1" }] as never), { ok: true });
    assert.deepEqual(await repo.update("s1", { tags: ["a"] }), { ok: true });
    assert.deepEqual(await repo.updateMany(["s1", "s2"], { deleted: true }), { ok: true });
    assert.deepEqual(await repo.delete("s1"), { ok: true });
    assert.deepEqual(await repo.countByFolder(null), { ok: true });
    assert.deepEqual(await repo.findManyByFolder("f1"), { ok: true });
    assert.deepEqual(await repo.deleteManyByFolder("f1"), { ok: true });
    assert.deepEqual(await repo.moveManyToRoot("f1"), { ok: true });

    assert.deepEqual(calls[0], {
      model: "song",
      method: "findUnique",
      args: { where: { id: "s1" } },
    });
    assert.deepEqual(calls[1]!.args, {
      where: { deleted: false },
      orderBy: { title: "asc" },
    });
    assert.deepEqual(calls[5]!.args, {
      where: { id: { in: ["s1", "s2"] } },
      data: { deleted: true },
    });
    assert.deepEqual(calls[9]!.args, { where: { folderId: "f1" } });
    assert.deepEqual(calls[10]!.args, {
      where: { folderId: "f1" },
      data: { folderId: null },
    });
  });
});

describe("FolderRepository", () => {
  it("lists visible folders and counts children", async () => {
    const { db, calls } = recordingDb([]);
    const repo = new FolderRepository(db as never);

    await repo.findAll();
    await repo.findById("f1");
    await repo.create({ id: "f1", name: "Hymns" } as never);
    await repo.update("f1", { name: "Songs" });
    await repo.delete("f1");
    await repo.countByFolder(null);
    await repo.findManyByFolder("f1");
    await repo.deleteManyByFolder("f1");
    await repo.moveManyToRoot("f1");
    await repo.reparentChildren("f1", null);

    assert.deepEqual(calls[0]!.args, {
      where: { deleted: false },
      orderBy: { name: "asc" },
    });
    assert.deepEqual(calls[5]!.args, { where: { parentId: null } });
    assert.deepEqual(calls[9]!.args, {
      where: { parentId: "f1" },
      data: { parentId: null },
    });
  });

  it("walks ancestors when touching a folder", async () => {
    const parents: Record<string, string | null> = { f1: "f2", f2: "f3", f3: null };
    const { db, calls } = recordingDb(
      (name: string, _method: string, args: Record<string, unknown>) => {
        assert.equal(name, "folder");
        const id = (args.where as { id: string }).id;
        return { parentId: parents[id] ?? null };
      },
    );
    const repo = new FolderRepository(db as never);
    await repo.touch("f1");

    assert.deepEqual(
      calls.map((call) => call.args.where),
      [{ id: "f1" }, { id: "f2" }, { id: "f3" }],
    );
    assert.ok(calls.every((call) => call.method === "update"));
    assert.deepEqual(calls[0]!.args.select, { parentId: true });
  });

  it("stops immediately when the folder has no parent", async () => {
    const { db, calls } = recordingDb({ parentId: null });
    const repo = new FolderRepository(db as never);
    await repo.touch("f1");
    assert.equal(calls.length, 1);
  });
});

describe("ServiceRepository", () => {
  it("forwards archived filters and transitions", async () => {
    const { db, calls } = recordingDb([]);
    const repo = new ServiceRepository(db as never);

    await repo.findAll(false);
    await repo.findAll(true);
    await repo.findAll("all");
    await repo.findTrashed();
    await repo.findById("svc");
    await repo.countByIds(["a", "b"]);
    await repo.create({ id: "svc", name: "Sunday" } as never);
    await repo.update("svc", { name: "PM" });
    await repo.touch("svc");
    await repo.delete("svc");

    assert.deepEqual(calls[0]!.args, {
      where: { deleted: false, archived: false },
      orderBy: { date: "asc" },
    });
    assert.deepEqual(calls[2]!.args, {
      where: { deleted: false },
      orderBy: { date: "asc" },
    });
    assert.deepEqual(calls[3]!.args, {
      where: { deleted: true },
      orderBy: { updatedAt: "desc" },
    });
    assert.deepEqual(calls[5]!.args, { where: { id: { in: ["a", "b"] } } });
    assert.deepEqual(calls[8]!.args, { where: { id: "svc" }, data: {} });
  });
});

describe("ServiceNoteRepository", () => {
  it("builds visibility filters for shared and private notes", () => {
    assert.deepEqual(visibleNotesWhere({ serviceId: "svc", userId: "u1" }), {
      serviceId: "svc",
      OR: [{ private: false }, { authorId: "u1" }],
    });
    assert.deepEqual(visibleNotesWhere({ serviceId: "svc", userId: "u1", elementId: null }), {
      serviceId: "svc",
      OR: [{ private: false }, { authorId: "u1" }],
      elementId: null,
    });
    assert.deepEqual(visibleNotesWhere({ serviceId: "svc", userId: "u1", elementId: "el" }), {
      serviceId: "svc",
      OR: [{ private: false }, { authorId: "u1" }],
      elementId: "el",
    });
  });

  it("lists, finds, creates, updates, and deletes notes with authors", async () => {
    const { db, calls } = recordingDb({ id: "note" });
    const repo = new ServiceNoteRepository(db as never);

    await repo.list({ serviceId: "svc", userId: "u1" });
    await repo.findInService("svc", "note");
    await repo.create({ id: "note", serviceId: "svc", authorId: "u1", body: "hi" });
    await repo.update("note", { body: "edited", private: true });
    await repo.delete("note");

    assert.deepEqual(calls[0]!.args.orderBy, [{ createdAt: "asc" }, { id: "asc" }]);
    assert.deepEqual(calls[0]!.args.include, {
      author: { select: { id: true, name: true, image: true } },
    });
    assert.deepEqual(calls[1]!.args.where, { id: "note", serviceId: "svc" });
    assert.deepEqual(calls[3]!.args, {
      where: { id: "note" },
      data: { body: "edited", private: true },
      include: { author: { select: { id: true, name: true, image: true } } },
    });
    assert.deepEqual(calls[4]!.args, { where: { id: "note" } });
  });
});
