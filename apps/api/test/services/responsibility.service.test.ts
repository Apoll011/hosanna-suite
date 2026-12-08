// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ResponsibilityService } from "../../src/services/responsibility.service.js";
import {
  createResponsibilitySchema,
  updateResponsibilitySchema,
} from "../../src/validators/responsibility.validators.js";

type Row = Record<string, unknown>;

type DefinitionRow = {
  id: string;
  orgId: string;
  label: string;
  icon: string;
  color: string;
  description: string | null;
  instructions: string | null;
  sortOrder: number;
  teamIds: string[];
  memberIds: string[];
  strategy: string;
  strategyConfig: Record<string, unknown>;
  assignmentRules: unknown;
  incompatibleDefinitionIds: string[];
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function definition(
  overrides: Partial<DefinitionRow> & { id: string; label: string },
): DefinitionRow {
  return {
    orgId: "org-1",
    icon: "mic",
    color: "amber",
    description: null,
    instructions: null,
    sortOrder: 0,
    teamIds: [],
    memberIds: [],
    strategy: "manual",
    strategyConfig: {},
    assignmentRules: { version: 1, rules: [] },
    incompatibleDefinitionIds: [],
    archivedAt: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function matches(row: DefinitionRow, where: Row = {}): boolean {
  const id = where.id;
  if (id !== undefined) {
    if (id && typeof id === "object" && "in" in id) {
      if (!(id as { in: string[] }).in.includes(row.id)) return false;
    } else if (id && typeof id === "object" && "not" in id) {
      if (row.id === (id as { not: string }).not) return false;
    } else if (row.id !== id) {
      return false;
    }
  }
  if (where.archivedAt !== undefined && row.archivedAt !== where.archivedAt) return false;
  if (where.label !== undefined) {
    const filter = where.label as { equals: string };
    if (row.label.toLowerCase() !== filter.equals.toLowerCase()) return false;
  }
  return true;
}

function selectFields(row: DefinitionRow, select: Row | undefined) {
  if (!select) return row;
  return Object.fromEntries(
    Object.entries(select)
      .filter(([, enabled]) => enabled)
      .map(([field]) => [field, row[field as keyof DefinitionRow]]),
  );
}

function createDefinitionDb(initial: DefinitionRow[]) {
  const rows = new Map(initial.map((row) => [row.id, { ...row }]));

  const model = {
    findMany: async ({ where = {}, select }: { where?: Row; select?: Row } = {}) =>
      [...rows.values()]
        .filter((row) => matches(row, where))
        .map((row) => selectFields(row, select)),
    findFirst: async ({ where = {} }: { where?: Row } = {}) =>
      [...rows.values()].find((row) => matches(row, where)) ?? null,
    findUnique: async ({ where }: { where: { id: string } }) => rows.get(where.id) ?? null,
    aggregate: async () => ({
      _max: {
        sortOrder: [...rows.values()].reduce((max, row) => Math.max(max, row.sortOrder), -1),
      },
    }),
    create: async ({ data }: { data: Row }) => {
      const row = {
        ...definition({ id: String(data.id), label: String(data.label) }),
        ...data,
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
        updatedAt: new Date("2026-02-01T00:00:00.000Z"),
      } as DefinitionRow;
      rows.set(row.id, row);
      return row;
    },
    update: async ({ where, data }: { where: { id: string }; data: Row }) => {
      const current = rows.get(where.id);
      if (!current) throw new Error(`Missing definition ${where.id}`);
      const next = {
        ...current,
        ...data,
        updatedAt: new Date(current.updatedAt.getTime() + 1_000),
      } as DefinitionRow;
      rows.set(where.id, next);
      return next;
    },
  };

  const db = {
    responsibilityDefinition: model,
    team: { findMany: async () => [] },
    member: { findMany: async () => [] },
    $transaction: async (operations: Array<Promise<unknown>>) => Promise.all(operations),
  };

  return { db, snapshot: () => [...rows.values()].map((row) => ({ ...row })) };
}

function service(db: unknown) {
  return new ResponsibilityService(db as never, "org-1", "en");
}

function links(rows: DefinitionRow[], id: string): string[] {
  return [...(rows.find((row) => row.id === id)?.incompatibleDefinitionIds ?? [])].sort();
}

describe("responsibility service exclusions", () => {
  it("links both definitions when a new responsibility excludes an existing one", async () => {
    const { db, snapshot } = createDefinitionDb([definition({ id: "sermon", label: "Sermon" })]);

    const created = await service(db).create(
      createResponsibilitySchema.parse({
        label: "Worship",
        incompatibleDefinitionIds: ["sermon"],
      }),
    );

    assert.deepEqual(created.incompatibleDefinitionIds, ["sermon"]);
    const rows = snapshot();
    assert.deepEqual(links(rows, "sermon"), [created.id]);
    assert.deepEqual(links(rows, created.id), ["sermon"]);
  });

  it("rejects exclusions that do not belong to the organization", async () => {
    const { db, snapshot } = createDefinitionDb([definition({ id: "sermon", label: "Sermon" })]);

    await assert.rejects(
      service(db).create(
        createResponsibilitySchema.parse({
          label: "Worship",
          incompatibleDefinitionIds: ["missing"],
        }),
      ),
    );
    assert.equal(snapshot().length, 1);
  });

  it("clears reciprocal links when a responsibility is archived", async () => {
    const { db, snapshot } = createDefinitionDb([
      definition({
        id: "worship",
        label: "Worship",
        incompatibleDefinitionIds: ["sermon", "leader"],
      }),
      definition({ id: "sermon", label: "Sermon", incompatibleDefinitionIds: ["worship"] }),
      definition({ id: "leader", label: "Leader", incompatibleDefinitionIds: ["worship"] }),
    ]);

    await service(db).archive("worship");

    const rows = snapshot();
    assert.ok(rows.find((row) => row.id === "worship")?.archivedAt);
    assert.deepEqual(links(rows, "worship"), []);
    assert.deepEqual(links(rows, "sermon"), []);
    assert.deepEqual(links(rows, "leader"), []);
  });

  it("rejects a responsibility excluding itself", async () => {
    const { db } = createDefinitionDb([definition({ id: "worship", label: "Worship" })]);

    await assert.rejects(
      service(db).update(
        "worship",
        new Date("2026-01-01T00:00:00.000Z"),
        updateResponsibilitySchema.parse({
          updatedAt: "2026-01-01T00:00:00.000Z",
          incompatibleDefinitionIds: ["worship"],
        }),
      ),
    );
  });

  it("adds and removes the reciprocal link as the pair changes", async () => {
    const { db, snapshot } = createDefinitionDb([
      definition({ id: "worship", label: "Worship" }),
      definition({ id: "sermon", label: "Sermon" }),
    ]);
    const responsibilities = service(db);

    await responsibilities.update(
      "worship",
      new Date("2026-01-01T00:00:00.000Z"),
      updateResponsibilitySchema.parse({
        updatedAt: "2026-01-01T00:00:00.000Z",
        incompatibleDefinitionIds: ["sermon"],
      }),
    );
    assert.deepEqual(links(snapshot(), "worship"), ["sermon"]);
    assert.deepEqual(links(snapshot(), "sermon"), ["worship"]);

    const worship = snapshot().find((row) => row.id === "worship")!;
    await responsibilities.update(
      "worship",
      worship.updatedAt,
      updateResponsibilitySchema.parse({
        updatedAt: worship.updatedAt.toISOString(),
        incompatibleDefinitionIds: [],
      }),
    );
    assert.deepEqual(links(snapshot(), "worship"), []);
    assert.deepEqual(links(snapshot(), "sermon"), []);
  });

  it("keeps other links when one pair is added", async () => {
    const { db, snapshot } = createDefinitionDb([
      definition({ id: "worship", label: "Worship" }),
      definition({ id: "sermon", label: "Sermon" }),
      definition({ id: "leader", label: "Service leader" }),
    ]);
    const responsibilities = service(db);

    await responsibilities.update(
      "worship",
      new Date("2026-01-01T00:00:00.000Z"),
      updateResponsibilitySchema.parse({
        updatedAt: "2026-01-01T00:00:00.000Z",
        incompatibleDefinitionIds: ["sermon"],
      }),
    );
    const leader = snapshot().find((row) => row.id === "leader")!;
    await responsibilities.update(
      "leader",
      leader.updatedAt,
      updateResponsibilitySchema.parse({
        updatedAt: leader.updatedAt.toISOString(),
        incompatibleDefinitionIds: ["worship"],
      }),
    );

    const rows = snapshot();
    assert.deepEqual(links(rows, "worship"), ["leader", "sermon"]);
    assert.deepEqual(links(rows, "sermon"), ["worship"]);
    assert.deepEqual(links(rows, "leader"), ["worship"]);
  });

  it("serializes exclusions for definitions read back from the database", async () => {
    const { db } = createDefinitionDb([
      definition({
        id: "worship",
        label: "Worship",
        incompatibleDefinitionIds: ["sermon"],
      }),
      definition({ id: "sermon", label: "Sermon" }),
    ]);

    const { responsibilities } = await service(db).list();
    assert.deepEqual(
      responsibilities.find((entry) => entry.id === "worship")?.incompatibleDefinitionIds,
      ["sermon"],
    );
    assert.deepEqual(
      responsibilities.find((entry) => entry.id === "sermon")?.incompatibleDefinitionIds,
      [],
    );
  });
});
