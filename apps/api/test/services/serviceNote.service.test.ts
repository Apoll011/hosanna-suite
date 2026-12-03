// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  ServiceNoteService,
  serviceHasElement,
} from "../../src/services/serviceNote.service.js";

type Row = Record<string, unknown>;

let serviceRow: Row | null;
let noteRow: Row | null;
let createdArgs: Row | null;
let updatedArgs: Row | null;
let deletedId: string | null;

function db() {
  return {
    service: {
      findUnique: async () => serviceRow,
    },
    serviceNote: {
      findMany: async () => [noteRow],
      findFirst: async () => noteRow,
      create: async (args: Row) => {
        createdArgs = args;
        return {
          ...(args.data as Row),
          createdAt: new Date("2026-01-01"),
          updatedAt: new Date("2026-01-01"),
          author: { id: "u1", name: "Ada", image: null },
        };
      },
      update: async (args: Row) => {
        updatedArgs = args;
        return {
          ...(noteRow ?? {}),
          ...(args.data as Row),
          createdAt: new Date("2026-01-01"),
          updatedAt: new Date("2026-01-02"),
          author: { id: "u1", name: "Ada", image: null },
        };
      },
      delete: async (args: Row) => {
        deletedId = (args.where as { id: string }).id;
        return {};
      },
    },
  };
}

beforeEach(() => {
  serviceRow = {
    id: "svc",
    deleted: false,
    elements: [{ id: "el1" }, { id: 2 }, null, "bad"],
  };
  noteRow = {
    id: "note",
    serviceId: "svc",
    elementId: null,
    body: "Hello",
    private: false,
    authorId: "u1",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    author: { id: "u1", name: "Ada", image: null },
  };
  createdArgs = null;
  updatedArgs = null;
  deletedId = null;
});

function service(userId = "u1") {
  return new ServiceNoteService(db() as never, userId);
}

describe("serviceHasElement", () => {
  it("matches only object elements with the requested id", () => {
    assert.equal(serviceHasElement([{ id: "a" }, { id: 2 }], "a"), true);
    assert.equal(serviceHasElement([{ id: "a" }], "b"), false);
    assert.equal(serviceHasElement([{ id: "a" }, null, "x"], "a"), true);
    assert.equal(serviceHasElement(null, "a"), false);
    assert.equal(serviceHasElement({ id: "a" }, "a"), false);
  });
});

describe("ServiceNoteService", () => {
  it("lists serialized notes for an existing service", async () => {
    const notes = await service().list("svc", "el1");
    assert.deepEqual(notes[0], {
      id: "note",
      serviceId: "svc",
      elementId: null,
      body: "Hello",
      private: false,
      author: { id: "u1", name: "Ada", image: null },
      createdAt: new Date("2026-01-01"),
      updatedAt: new Date("2026-01-01"),
    });
  });

  it("rejects missing or deleted services", async () => {
    serviceRow = null;
    await assert.rejects(() => service().list("svc"));
    serviceRow = { id: "svc", deleted: true, elements: [] };
    await assert.rejects(() => service().list("svc"));
  });

  it("creates notes on valid elements and rejects unknown ones", async () => {
    const created = await service().create("svc", { body: "Hi", private: true });
    assert.equal(created.private, true);
    assert.equal(created.body, "Hi");
    const data = createdArgs!.data as Row;
    assert.equal(data.authorId, "u1");
    assert.equal(data.elementId, null);

    await service().create("svc", { body: "Hi", elementId: "el1", private: false });
    assert.equal((createdArgs!.data as Row).elementId, "el1");

    await assert.rejects(() =>
      service().create("svc", { body: "Hi", elementId: "missing", private: false }),
    );
  });

  it("updates and deletes only the author's notes", async () => {
    const updated = await service().update("svc", "note", { body: "Edited", private: true });
    assert.equal(updated.body, "Edited");
    assert.equal((updatedArgs!.data as Row).body, "Edited");

    await service().delete("svc", "note");
    assert.equal(deletedId, "note");
  });

  it("hides another author's private note and forbids shared edits", async () => {
    noteRow = { ...noteRow!, private: true, authorId: "u2" };
    await assert.rejects(() => service("u1").update("svc", "note", { body: "x" }));
    await assert.rejects(() => service("u1").delete("svc", "note"));

    noteRow = { ...noteRow!, private: false, authorId: "u2" };
    await assert.rejects(() => service("u1").update("svc", "note", { body: "x" }));
    await assert.rejects(() => service("u1").delete("svc", "note"));
  });

  it("reports missing notes", async () => {
    noteRow = null;
    await assert.rejects(() => service().update("svc", "note", { body: "x" }));
    await assert.rejects(() => service().delete("svc", "note"));
  });
});
