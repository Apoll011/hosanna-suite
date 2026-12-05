// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import { prisma } from "../../src/database/prisma.js";
import { AI_LIMITS, normalizeMemoryContent } from "../../src/services/aiBehavior.js";
import { AiMemoryService } from "../../src/services/aiMemory.service.js";

type Row = { id: string; content: string; source: string; createdAt: Date };
type Delegate = Record<string, unknown>;

const personalMemory = prisma.userAiMemory as unknown as Delegate;
const extendable = prisma as unknown as { $extends: typeof prisma.$extends };
const originalExtends = extendable.$extends.bind(prisma);
const originals = {
  personalFindMany: personalMemory.findMany,
  personalCreate: personalMemory.create,
  personalDeleteMany: personalMemory.deleteMany,
};

let orgRows: Row[];
let personalRows: Row[];
let deletedWhere: unknown;
let createdData: unknown;

function restore() {
  extendable.$extends = originalExtends;
  personalMemory.findMany = originals.personalFindMany;
  personalMemory.create = originals.personalCreate;
  personalMemory.deleteMany = originals.personalDeleteMany;
}

beforeEach(() => {
  orgRows = [
    { id: "o1", content: "Loves hymns", source: "admin", createdAt: new Date("2026-01-01") },
  ];
  personalRows = [
    { id: "p1", content: "Prefers keys", source: "user", createdAt: new Date("2026-01-02") },
  ];
  deletedWhere = null;
  createdData = null;

  extendable.$extends = (() => ({
    orgAiMemory: {
      findMany: async () => orgRows,
      create: async (args: { data: unknown }) => {
        createdData = args.data;
        const data = args.data as Omit<Row, "id" | "createdAt">;
        return { ...data, id: "o-new", createdAt: new Date("2026-01-03") };
      },
      deleteMany: async (args: { where?: unknown }) => {
        deletedWhere = args.where ?? "all";
        return { count: 2 };
      },
    },
  })) as typeof prisma.$extends;
  personalMemory.findMany = async () => personalRows;
  personalMemory.create = async (args: { data: unknown }) => {
    createdData = args.data;
    const data = args.data as Omit<Row, "id" | "createdAt">;
    return { ...data, id: "p-new", createdAt: new Date("2026-01-03") };
  };
  personalMemory.deleteMany = async (args: { where?: unknown }) => {
    deletedWhere = args.where ?? "all";
    return { count: 1 };
  };
});

after(restore);

describe("normalizeMemoryContent", () => {
  it("collapses whitespace, trims, and caps length", () => {
    assert.equal(normalizeMemoryContent("  hello \n world  "), "hello world");
    assert.equal(normalizeMemoryContent("   \n\t "), null);
    assert.equal(
      normalizeMemoryContent("x".repeat(AI_LIMITS.memoryEntryMaxChars + 10))?.length,
      AI_LIMITS.memoryEntryMaxChars,
    );
  });
});

describe("AiMemoryService", () => {
  it("lists org, personal, and combined entries with scopes", async () => {
    const service = new AiMemoryService();
    const org = await service.listOrg("org-crud-1");
    const personal = await service.listPersonal("user-1");
    const combined = await service.listForChat("org-crud-1", "user-1");
    const legacy = await service.list("org-crud-1");

    assert.equal(org[0]!.scope, "organization");
    assert.equal(personal[0]!.scope, "personal");
    assert.deepEqual(
      combined.map((row) => row.scope),
      ["organization", "personal"],
    );
    assert.equal(legacy[0]!.id, "o1");
  });

  it("adds org entries, detects case-insensitive duplicates, and enforces the cap", async () => {
    const service = new AiMemoryService();
    const added = await service.addOrg("org-crud-1", "  New fact  ", {
      source: "admin",
      userId: "u1",
    });
    assert.equal(added.duplicate, false);
    assert.equal(added.content, "New fact");
    assert.deepEqual(createdData, {
      orgId: "org-crud-1",
      content: "New fact",
      source: "admin",
      createdBy: "u1",
    });

    const dupe = await service.addOrg("org-crud-1", "loves HYMNS", { source: "ai" });
    assert.equal(dupe.duplicate, true);
    assert.equal(dupe.id, "o1");

    const legacy = await service.add("org-crud-1", "Another fact", { source: "ai" });
    assert.equal(legacy.duplicate, false);

    orgRows = Array.from({ length: AI_LIMITS.memoryMaxEntries }, (_, index) => ({
      id: `o${index}`,
      content: `fact ${index}`,
      source: "admin",
      createdAt: new Date(),
    }));
    await assert.rejects(
      () => service.addOrg("org-crud-1", "Overflow", { source: "admin" }),
      /Organization memory is full/,
    );
    await assert.rejects(() => service.addOrg("org-crud-1", "   ", { source: "admin" }), /empty/);
  });

  it("adds personal entries with duplicate and capacity handling", async () => {
    const service = new AiMemoryService();
    const added = await service.addPersonal("user-1", " Likes guitar ", { source: "user" });
    assert.equal(added.scope, "personal");
    assert.equal(added.content, "Likes guitar");
    assert.deepEqual(createdData, {
      userId: "user-1",
      content: "Likes guitar",
      source: "user",
    });

    const dupe = await service.addPersonal("user-1", "prefers KEYS", { source: "ai" });
    assert.equal(dupe.duplicate, true);

    personalRows = Array.from({ length: AI_LIMITS.memoryMaxEntries }, (_, index) => ({
      id: `p${index}`,
      content: `fact ${index}`,
      source: "user",
      createdAt: new Date(),
    }));
    await assert.rejects(
      () => service.addPersonal("user-1", "Overflow", { source: "ai" }),
      /Personal memory is full/,
    );
    await assert.rejects(() => service.addPersonal("user-1", "", { source: "ai" }), /empty/);
  });

  it("removes and clears org and personal memory", async () => {
    const service = new AiMemoryService();
    assert.equal(await service.removeOrg("org-crud-1", "o1"), true);
    assert.deepEqual(deletedWhere, { id: "o1" });

    assert.equal(await service.removePersonal("user-1", "p1"), true);
    assert.deepEqual(deletedWhere, { id: "p1", userId: "user-1" });

    assert.equal(await service.remove("org-crud-1", "o1"), true);
    assert.equal(await service.clearOrg("org-crud-1"), 2);
    assert.equal(deletedWhere, "all");
    assert.equal(await service.clearPersonal("user-1"), 1);
    assert.deepEqual(deletedWhere, { userId: "user-1" });
    assert.equal(await service.clear("org-crud-1"), 2);
  });
});
