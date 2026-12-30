// SPDX-License-Identifier: AGPL-3.0-only
import type { McpContext } from "../../../../src/mcp/context.js";

type Row = Record<string, any>;

export type MockState = {
  members: Row[];
  teams: Row[];
  organizations: Row[];
  availabilityBlockout: Row[];
  availabilitySettings: Row[];
  agendaEvent: Row[];
  responsibilityDefinition: Row[];
  service: Row[];
  notificationDispatch: Row[];
};

let tick = 0;
function nextDate(base?: Date): Date {
  tick += 1;
  const value = new Date((base?.getTime() ?? Date.parse("2026-01-01T00:00:00.000Z")) + tick * 1000);
  return value;
}

function valueMatches(actual: unknown, expected: unknown): boolean {
  if (expected === undefined) return true;
  if (expected instanceof Date) {
    return actual instanceof Date && actual.getTime() === expected.getTime();
  }
  if (expected && typeof expected === "object" && !Array.isArray(expected)) {
    const filter = expected as Row;
    if (Array.isArray(filter.in)) {
      return (filter.in as unknown[]).some((item) =>
        item instanceof Date
          ? actual instanceof Date && actual.getTime() === item.getTime()
          : actual === item,
      );
    }
    if (filter.gte !== undefined) {
      const left = actual instanceof Date ? actual.getTime() : actual;
      const right = filter.gte instanceof Date ? filter.gte.getTime() : filter.gte;
      if (left < right) return false;
    }
    if (filter.lte !== undefined) {
      const left = actual instanceof Date ? actual.getTime() : actual;
      const right = filter.lte instanceof Date ? filter.lte.getTime() : filter.lte;
      if (left > right) return false;
    }
    if (filter.contains !== undefined) {
      return String(actual ?? "")
        .toLowerCase()
        .includes(String(filter.contains).toLowerCase());
    }
    return true;
  }
  if (expected === null) return actual === null || actual === undefined;
  if (actual instanceof Date) return actual.getTime() === new Date(expected as string).getTime();
  return actual === expected;
}

function matches(row: Row, where?: Row): boolean {
  if (!where) return true;
  for (const [key, expected] of Object.entries(where)) {
    if (expected === undefined) continue;
    if (key === "AND") {
      const clauses = Array.isArray(expected) ? expected : [expected];
      if (!clauses.every((clause) => matches(row, clause as Row))) return false;
      continue;
    }
    if (key === "OR") {
      const clauses = Array.isArray(expected) ? expected : [expected];
      if (!clauses.some((clause) => matches(row, clause as Row))) return false;
      continue;
    }
    if (key === "NOT") {
      const clauses = Array.isArray(expected) ? expected : [expected];
      if (clauses.some((clause) => matches(row, clause as Row))) return false;
      continue;
    }
    if (!valueMatches(row[key], expected)) return false;
  }
  return true;
}

function applySelect(row: Row, select?: unknown): Row {
  if (!select || typeof select !== "object") return { ...row };
  const picked: Row = {};
  for (const [key, value] of Object.entries(select as Row)) {
    if (!value) continue;
    const nested =
      value && typeof value === "object" && "select" in value ? (value as Row).select : value;
    if (Array.isArray(row[key]) && nested && typeof nested === "object") {
      picked[key] = (row[key] as Row[]).map((entry) => applySelect(entry, nested));
    } else if (nested && typeof nested === "object" && row[key] && typeof row[key] === "object") {
      picked[key] = applySelect(row[key] as Row, nested);
    } else {
      picked[key] = row[key];
    }
  }
  return picked;
}

function orderRows(rows: Row[], orderBy?: unknown): Row[] {
  if (!orderBy) return rows;
  const clauses = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const clause of clauses) {
      const [field, direction] = Object.entries(clause as Row)[0] ?? [];
      if (!field) continue;
      const av = a[field];
      const bv = b[field];
      const an = av instanceof Date ? av.getTime() : av;
      const bn = bv instanceof Date ? bv.getTime() : bv;
      if (an === bn) continue;
      const cmp = (an ?? 0) > (bn ?? 0) ? 1 : -1;
      return direction === "desc" ? -cmp : cmp;
    }
    return 0;
  });
}

function queryRows(
  table: Row[],
  args?: { where?: Row; select?: unknown; orderBy?: unknown; take?: number; skip?: number },
) {
  const filtered = table.filter((row) => matches(row, args?.where));
  const ordered = orderRows(filtered, args?.orderBy);
  const sliced = ordered.slice(
    args?.skip ?? 0,
    args?.take ? (args?.skip ?? 0) + args.take : undefined,
  );
  return sliced.map((row) => applySelect(row, args?.select));
}

export function createMockDb(initial: Partial<MockState> = {}) {
  const state: MockState = {
    members: [],
    teams: [],
    organizations: [],
    availabilityBlockout: [],
    availabilitySettings: [],
    agendaEvent: [],
    responsibilityDefinition: [],
    service: [],
    notificationDispatch: [],
    ...initial,
  };

  const db = {
    __state: state,
    member: {
      findMany: async (args?: Row) => queryRows(state.members, args),
      findFirst: async (args?: Row) => queryRows(state.members, { ...args, take: 1 })[0] ?? null,
      count: async (args?: Row) => state.members.filter((row) => matches(row, args?.where)).length,
    },
    team: {
      findMany: async (args?: Row) => queryRows(state.teams, args),
    },
    organization: {
      findUnique: async (args?: Row) => {
        const where = (args?.where ?? {}) as Row;
        const row =
          state.organizations.find((entry) => entry.id === where.id) ??
          state.organizations[0] ??
          null;
        return row ? applySelect(row, args?.select) : null;
      },
    },
    availabilityBlockout: {
      findMany: async (args?: Row) => queryRows(state.availabilityBlockout, args),
      findFirst: async (args?: Row) =>
        queryRows(state.availabilityBlockout, { ...args, take: 1 })[0] ?? null,
    },
    availabilitySettings: {
      findMany: async (args?: Row) => queryRows(state.availabilitySettings, args),
    },
    agendaEvent: {
      findMany: async (args?: Row) => queryRows(state.agendaEvent, args),
      findFirst: async (args?: Row) =>
        queryRows(state.agendaEvent, { ...args, take: 1 })[0] ?? null,
      count: async (args?: Row) =>
        state.agendaEvent.filter((row) => matches(row, args?.where)).length,
      create: async (args: Row) => {
        const data = args.data as Row;
        const created = {
          location: null,
          notes: null,
          linkedServiceId: null,
          responsibilities: [],
          deleted: false,
          ...data,
          id: data.id ?? `evt-${state.agendaEvent.length + 1}`,
          createdAt: nextDate(),
          updatedAt: nextDate(),
        };
        state.agendaEvent.push(created);
        return applySelect(created, args.select);
      },
      update: async (args: Row) => {
        const where = (args.where ?? {}) as Row;
        const index = state.agendaEvent.findIndex((row) => matches(row, where));
        if (index < 0) throw new Error("agendaEvent not found");
        const current = state.agendaEvent[index]!;
        const updated = {
          ...current,
          ...(args.data as Row),
          updatedAt: (args.data as Row).updatedAt ?? nextDate(),
        };
        state.agendaEvent[index] = updated;
        return applySelect(updated, args.select);
      },
      updateMany: async (args: Row) => {
        const where = (args.where ?? {}) as Row;
        let count = 0;
        state.agendaEvent = state.agendaEvent.map((row) => {
          if (!matches(row, where)) return row;
          count += 1;
          return {
            ...row,
            ...(args.data as Row),
            updatedAt: (args.data as Row).updatedAt ?? nextDate(row.updatedAt),
          };
        });
        return { count };
      },
    },
    responsibilityDefinition: {
      findFirst: async (args?: Row) =>
        queryRows(state.responsibilityDefinition, { ...args, take: 1 })[0] ?? null,
      findMany: async (args?: Row) => queryRows(state.responsibilityDefinition, args),
    },
    service: {
      findFirst: async (args?: Row) => queryRows(state.service, { ...args, take: 1 })[0] ?? null,
      findMany: async (args?: Row) => queryRows(state.service, args),
      count: async (args?: Row) => state.service.filter((row) => matches(row, args?.where)).length,
      update: async (args: Row) => {
        const where = (args.where ?? {}) as Row;
        const index = state.service.findIndex((row) => matches(row, where));
        if (index < 0) throw new Error("service not found");
        const current = state.service[index]!;
        const updated = {
          ...current,
          ...(args.data as Row),
          updatedAt: nextDate(current.updatedAt),
        };
        state.service[index] = updated;
        return applySelect(updated, args.select);
      },
      updateMany: async (args: Row) => {
        const where = (args.where ?? {}) as Row;
        let count = 0;
        state.service = state.service.map((row) => {
          if (!matches(row, where)) return row;
          count += 1;
          return {
            ...row,
            ...(args.data as Row),
            updatedAt: nextDate(row.updatedAt),
          };
        });
        return { count };
      },
    },
    notificationDispatch: {
      findFirst: async (args?: Row) =>
        queryRows(state.notificationDispatch, { ...args, take: 1 })[0] ?? null,
      findMany: async (args?: Row) => queryRows(state.notificationDispatch, args),
      create: async (args: Row) => {
        const data = args.data as Row;
        const key = `${data.idempotencyKey}`;
        if (state.notificationDispatch.some((row) => row.idempotencyKey === key)) {
          const error = new Error("Unique constraint failed") as Error & { code?: string };
          error.code = "P2002";
          throw error;
        }
        const created = {
          orgId: "org-1",
          attempts: 0,
          lastError: null,
          createdById: null,
          sentAt: null,
          ...data,
          createdAt: nextDate(),
          updatedAt: nextDate(),
        };
        state.notificationDispatch.push(created);
        return applySelect(created, args.select);
      },
      update: async (args: Row) => {
        const where = (args.where ?? {}) as Row;
        const index = state.notificationDispatch.findIndex((row) => matches(row, where));
        if (index < 0) throw new Error("notificationDispatch not found");
        const current = state.notificationDispatch[index]!;
        const updated = {
          ...current,
          ...(args.data as Row),
          updatedAt: nextDate(current.updatedAt),
        };
        state.notificationDispatch[index] = updated;
        return applySelect(updated, args.select);
      },
    },
  };
  return db;
}

export function makeCtx(
  db: ReturnType<typeof createMockDb>,
  overrides: Partial<McpContext> = {},
): McpContext {
  return {
    user: {
      id: "user-self",
      workspaceId: "org-1",
      roles: ["owner"],
      role: "owner",
    },
    orgId: "org-1",
    locale: "pt-PT",
    db: db as never,
    token: "token",
    entitled: true,
    ...overrides,
  };
}

export function memberRow(overrides: Row = {}): Row {
  const id = overrides.id ?? "mem-1";
  const userId = overrides.userId ?? `user-${id}`;
  const name = overrides.name ?? `Member ${id}`;
  const { name: _ignored, ...rest } = overrides;
  return {
    id,
    organizationId: "org-1",
    userId,
    role: "org.member",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    user: {
      id: userId,
      name,
      email: `${id}@example.com`,
      image: null,
      metadata: null,
      ...(overrides.user as Row | undefined),
    },
    ...rest,
  };
}

export function eventRow(overrides: Row = {}): Row {
  const id = overrides.id ?? "evt-11111111-1111-4111-8111-111111111111";
  return {
    orgId: "org-1",
    id,
    title: "Sunday service",
    date: "2026-12-20",
    time: "10:00",
    type: "service",
    durationMinutes: 90,
    location: null,
    notes: null,
    linkedServiceId: null,
    responsibilities: [],
    deleted: false,
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}
