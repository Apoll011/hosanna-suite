// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { McpContext } from "../../src/mcp/context.js";
import { updateFolder } from "../../src/mcp/lib/libraryCrud.js";
import { mapToolError } from "../../src/mcp/lib/toolErrors.js";
import { FolderRepository } from "../../src/repositories/folder.repository.js";
import { FolderService } from "../../src/services/folder.service.js";
import { detectFolderCycles, repairFolderCycles } from "../../src/services/folderHierarchy.js";
import { AppError } from "../../src/utils/errors.js";

type FolderRow = {
  id: string;
  name: string;
  parentId: string | null;
  color: string;
  icon: string;
  deleted: boolean;
  updatedAt: Date;
};

function createInMemoryFolderDb(initial: FolderRow[]) {
  const rows = new Map<string, FolderRow>(initial.map((r) => [r.id, { ...r }]));
  let txTail = Promise.resolve();

  const makeTx = () => ({
    $executeRaw: async () => 1,
    folder: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const row = rows.get(where.id);
        return row ? { ...row } : null;
      },
      findMany: async ({ where }: { where?: { parentId?: string | null; deleted?: boolean } }) => {
        return Array.from(rows.values())
          .filter((r) => {
            if (where?.deleted !== undefined && r.deleted !== where.deleted) return false;
            if (where?.parentId !== undefined && r.parentId !== where.parentId) return false;
            return true;
          })
          .map((r) => ({ ...r }));
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<FolderRow> }) => {
        const existing = rows.get(where.id);
        if (!existing) throw new Error(`Folder ${where.id} not found`);
        const next: FolderRow = {
          ...existing,
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.color !== undefined ? { color: data.color } : {}),
          ...(data.icon !== undefined ? { icon: data.icon } : {}),
          ...(data.parentId !== undefined ? { parentId: data.parentId } : {}),
          ...(data.deleted !== undefined ? { deleted: data.deleted } : {}),
          updatedAt: new Date(existing.updatedAt.getTime() + 1000),
        };
        rows.set(where.id, next);
        return { ...next };
      },
    },
    song: {
      findMany: async () => [],
      update: async () => ({}),
    },
  });

  const baseTx = makeTx();

  const db = {
    ...baseTx,
    $transaction: async <T>(fn: (tx: ReturnType<typeof makeTx>) => Promise<T>): Promise<T> => {
      const run = txTail.then(() => fn(makeTx()));
      txTail = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  };

  return { db, rows };
}

function mcpCtx(db: unknown): McpContext {
  return {
    user: { id: "u1", workspaceId: "org-1", roles: ["owner"], role: "owner" },
    orgId: "org-1",
    locale: "en-US",
    db: db as never,
    token: "token",
    entitled: true,
  };
}

describe("folder hierarchy validation", () => {
  const t0 = new Date("2026-01-01T00:00:00.000Z");

  it("rejects direct self-parenting and leaves parentId unchanged", async () => {
    const { db, rows } = createInMemoryFolderDb([
      {
        id: "a",
        name: "A",
        parentId: null,
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
    ]);

    await assert.rejects(
      () =>
        updateFolder(mcpCtx(db), {
          folderId: "a",
          updatedAt: t0.toISOString(),
          parentId: "a",
        }),
      (err: unknown) => err instanceof AppError && err.code === "INVALID_FOLDER_HIERARCHY",
    );

    assert.equal(rows.get("a")?.parentId, null);
  });

  it("rejects two-node cycles and leaves original parent unchanged", async () => {
    const { db, rows } = createInMemoryFolderDb([
      {
        id: "a",
        name: "A",
        parentId: null,
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
      {
        id: "b",
        name: "B",
        parentId: "a",
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
    ]);

    await assert.rejects(
      () =>
        updateFolder(mcpCtx(db), {
          folderId: "a",
          updatedAt: t0.toISOString(),
          parentId: "b",
        }),
      (err: unknown) => err instanceof AppError && err.code === "INVALID_FOLDER_HIERARCHY",
    );

    assert.equal(rows.get("a")?.parentId, null);
    assert.equal(rows.get("b")?.parentId, "a");
  });

  it("rejects deeper cycles of arbitrary depth", async () => {
    const { db, rows } = createInMemoryFolderDb([
      {
        id: "a",
        name: "A",
        parentId: null,
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
      {
        id: "b",
        name: "B",
        parentId: "a",
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
      {
        id: "c",
        name: "C",
        parentId: "b",
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
      {
        id: "d",
        name: "D",
        parentId: "c",
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
    ]);

    await assert.rejects(
      () =>
        updateFolder(mcpCtx(db), {
          folderId: "a",
          updatedAt: t0.toISOString(),
          parentId: "d",
        }),
      (err: unknown) => err instanceof AppError && err.code === "INVALID_FOLDER_HIERARCHY",
    );

    assert.equal(rows.get("a")?.parentId, null);
  });

  it("allows valid reparenting and root moves", async () => {
    const { db, rows } = createInMemoryFolderDb([
      {
        id: "a",
        name: "A",
        parentId: null,
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
      {
        id: "b",
        name: "B",
        parentId: null,
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
      {
        id: "c",
        name: "C",
        parentId: "a",
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
    ]);

    const movedUnderB = await updateFolder(mcpCtx(db), {
      folderId: "c",
      updatedAt: t0.toISOString(),
      parentId: "b",
    });
    assert.equal(movedUnderB.updated, true);
    assert.equal(rows.get("c")?.parentId, "b");

    const movedToRoot = await updateFolder(mcpCtx(db), {
      folderId: "c",
      updatedAt: rows.get("c")!.updatedAt.toISOString(),
      parentId: null,
    });
    assert.equal(movedToRoot.updated, true);
    assert.equal(rows.get("c")?.parentId, null);
  });

  it("prevents cycles under concurrent hierarchy changes", async () => {
    const { db, rows } = createInMemoryFolderDb([
      {
        id: "a",
        name: "A",
        parentId: null,
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
      {
        id: "b",
        name: "B",
        parentId: null,
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
    ]);

    const service = new FolderService(db as never, "org-1", "en-US");
    const results = await Promise.allSettled([
      service.update("a", t0, undefined, "b"),
      service.update("b", t0, undefined, "a"),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    assert.ok(
      rejected[0].reason instanceof AppError &&
        (rejected[0].reason.code === "INVALID_FOLDER_HIERARCHY" ||
          rejected[0].reason.code === "CONFLICT"),
    );

    const { cycles } = detectFolderCycles(Array.from(rows.values()));
    assert.equal(cycles.length, 0);
  });

  it("maps INVALID_FOLDER_HIERARCHY to stable MCP tool error", () => {
    const payload = mapToolError(
      AppError.invalidFolderHierarchy("Cannot move folder into one of its own descendants.", {
        folderId: "a",
        parentId: "b",
      }),
    );

    assert.equal(payload.code, "invalid_folder_hierarchy");
    assert.equal(payload.canonicalCode, "INVALID_FOLDER_HIERARCHY");
    assert.equal(payload.field, "parentId");
    assert.equal(payload.retryable, false);
  });

  it("detects and repairs existing cycles safely", async () => {
    const { db, rows } = createInMemoryFolderDb([
      {
        id: "self",
        name: "Self",
        parentId: "self",
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
      {
        id: "a",
        name: "A",
        parentId: "b",
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
      {
        id: "b",
        name: "B",
        parentId: "a",
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
      {
        id: "ok",
        name: "OK",
        parentId: null,
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
    ]);

    const detected = detectFolderCycles(Array.from(rows.values()));
    assert.equal(detected.cycles.length, 2);

    const repaired = await repairFolderCycles(db as never, detected.cycles);
    assert.equal(repaired.length, 2);

    const after = detectFolderCycles(Array.from(rows.values()));
    assert.equal(after.cycles.length, 0);
  });

  it("terminates FolderRepository.touch even on legacy cyclic data", async () => {
    const { db } = createInMemoryFolderDb([
      {
        id: "a",
        name: "A",
        parentId: "b",
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
      {
        id: "b",
        name: "B",
        parentId: "a",
        color: "default",
        icon: "default",
        deleted: false,
        updatedAt: t0,
      },
    ]);

    const repo = new FolderRepository(db as never);
    await repo.touch("a");
  });
});
