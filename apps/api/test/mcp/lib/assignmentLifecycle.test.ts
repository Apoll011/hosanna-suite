// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { prisma } from "../../../src/database/prisma.js";
import { McpToolError } from "../../../src/mcp/lib/toolErrors.js";
import {
  addAssignmentAssignees,
  applyAssignment,
  autoAssignEvent,
  removeAssignment,
  removeAssignmentAssignee,
  suggestForEvent,
  updateAssignment,
} from "../../../src/mcp/lib/responsibilityPlanning.js";
import { getAgendaEvent, listAgenda } from "../../../src/mcp/lib/libraryCrud.js";
import { getAgendaHistory } from "../../../src/mcp/lib/agendaInsights.js";
import { createMockDb, eventRow, makeCtx, memberRow } from "../helpers/mockDb.js";

const EVT = "evt-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PAST = "evt-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OTHER = "evt-cccccccc-cccc-4ccc-8ccc-cccccccccccc";

type Row = Record<string, any>;

function baseFixture() {
  const definitions: Row[] = [
    {
      id: "def-worship",
      orgId: "org-1",
      label: "Worship leader",
      strategy: "rotate",
      strategyConfig: { count: 1 },
      assignmentRules: null,
      teamIds: ["team-music"],
      memberIds: [],
      incompatibleDefinitionIds: ["def-preaching"],
      archivedAt: null,
      sortOrder: 0,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
    {
      id: "def-welcome",
      orgId: "org-1",
      label: "Welcome team",
      strategy: "rotate",
      strategyConfig: { count: 2 },
      assignmentRules: null,
      teamIds: [],
      memberIds: ["mem_ana", "mem_bruno", "mem_carla"],
      incompatibleDefinitionIds: [],
      archivedAt: null,
      sortOrder: 1,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
    {
      id: "def-preaching",
      orgId: "org-1",
      label: "Preaching",
      strategy: "manual",
      strategyConfig: {},
      assignmentRules: null,
      teamIds: [],
      memberIds: [],
      incompatibleDefinitionIds: [],
      archivedAt: null,
      sortOrder: 2,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
    {
      id: "def-empty",
      orgId: "org-1",
      label: "Empty pool",
      strategy: "rotate",
      strategyConfig: { count: 1 },
      assignmentRules: null,
      teamIds: [],
      memberIds: [],
      incompatibleDefinitionIds: [],
      archivedAt: null,
      sortOrder: 3,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
    {
      id: "def-rule",
      orgId: "org-1",
      label: "Sunday rule role",
      strategy: "rotate",
      strategyConfig: { count: 1 },
      assignmentRules: {
        version: 1,
        rules: [
          {
            id: "rule-sun",
            name: "Sunday fixed",
            conditionType: "weekday",
            conditions: { weekdays: [0] },
            pool: { teamIds: ["team-music"], memberIds: [] },
            strategy: "fixed",
            strategyConfig: { memberId: "mem_ana" },
          },
        ],
      },
      teamIds: ["team-music"],
      memberIds: [],
      incompatibleDefinitionIds: [],
      archivedAt: null,
      sortOrder: 4,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
  ];

  return createMockDb({
    organizations: [
      {
        id: "org-1",
        name: "Igreja Batista em Arruda dos Vinhos",
        slug: "ibav",
        metadata: JSON.stringify({
          settings: { general: { timezone: "Europe/Lisbon", locale: "pt-PT" } },
        }),
      },
    ],
    members: [
      memberRow({ id: "mem_tiago_1", userId: "u_tiago_1", name: "Tiago Inês" }),
      memberRow({ id: "mem_tiago_2", userId: "u_tiago_2", name: "Tiago Ines" }),
      memberRow({ id: "mem_ana", userId: "u_ana", name: "Ana Silva", role: "music.editor" }),
      memberRow({ id: "mem_bruno", userId: "u_bruno", name: "Bruno Costa" }),
      memberRow({ id: "mem_carla", userId: "u_carla", name: "Carla Dias" }),
      {
        ...memberRow({ id: "mem_foreign", userId: "u_foreign", name: "Outra Igreja" }),
        organizationId: "org-other",
      },
    ],
    teams: [
      {
        id: "team-music",
        organizationId: "org-1",
        name: "Music",
        teammembers: [
          { userId: "u_tiago_1" },
          { userId: "u_tiago_2" },
          { userId: "u_ana" },
          { userId: "u_bruno" },
        ],
      },
    ],
    availabilityBlockout: [
      {
        id: "blk-ana-old",
        orgId: "org-1",
        memberId: "mem_ana",
        startDate: "2026-12-01",
        endDate: "2026-12-01",
        recurrence: "none",
        recurrenceConfig: {},
        deleted: false,
      },
      {
        id: "blk-bruno",
        orgId: "org-1",
        memberId: "mem_bruno",
        startDate: "2026-12-20",
        endDate: "2026-12-20",
        recurrence: "none",
        recurrenceConfig: {},
        deleted: false,
      },
      {
        id: "blk-carla",
        orgId: "org-1",
        memberId: "mem_carla",
        startDate: "2026-12-20",
        endDate: "2026-12-20",
        recurrence: "none",
        recurrenceConfig: {},
        deleted: false,
      },
    ],
    availabilitySettings: [
      {
        id: "set-bruno",
        orgId: "org-1",
        memberId: "mem_bruno",
        conflictBehavior: "block",
        conflictNotifications: true,
      },
      {
        id: "set-carla",
        orgId: "org-1",
        memberId: "mem_carla",
        conflictBehavior: "warn",
        conflictNotifications: true,
      },
    ],
    agendaEvent: [
      eventRow({
        id: PAST,
        title: "Culto anterior",
        date: "2026-12-13",
        time: "10:00",
        responsibilities: [
          {
            id: "resp-past",
            definitionId: "def-worship",
            source: "manual",
            status: "accepted",
            assignees: [{ type: "member", memberId: "mem_ana", notified: false }],
          },
        ],
      }),
      eventRow({
        id: EVT,
        title: "Culto de Natal",
        date: "2026-12-20",
        time: "10:00",
        type: "service",
        durationMinutes: 90,
        responsibilities: [],
        updatedAt: new Date("2026-12-01T00:00:00.000Z"),
      }),
    ],
    responsibilityDefinition: definitions,
  });
}

function planningEvent(db: ReturnType<typeof createMockDb>, eventId = EVT) {
  const row = db.__state.agendaEvent.find((event) => event.id === eventId)!;
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    type: row.type,
    time: row.time,
    durationMinutes: row.durationMinutes,
    responsibilities: row.responsibilities,
  };
}

function definition(db: ReturnType<typeof createMockDb>, id: string) {
  return db.__state.responsibilityDefinition.find((entry) => entry.id === id)!;
}

function updatedAt(db: ReturnType<typeof createMockDb>, eventId = EVT) {
  return db.__state.agendaEvent.find((event) => event.id === eventId)!.updatedAt.toISOString();
}

function storedResponsibility(
  db: ReturnType<typeof createMockDb>,
  definitionId: string,
  eventId = EVT,
) {
  const responsibilities = db.__state.agendaEvent.find((event) => event.id === eventId)!
    .responsibilities as Row[];
  return responsibilities.find((entry) => entry.definitionId === definitionId);
}

function expectToolError(error: unknown, code: string, check?: (error: McpToolError) => void) {
  assert.ok(error instanceof McpToolError, `Expected McpToolError, got ${String(error)}`);
  assert.equal(error.canonicalCode, code);
  check?.(error);
  return true;
}

function mockNotificationFetch() {
  const calls: Row[] = [];
  mock.method(globalThis, "fetch", async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Row;
    calls.push(body);
    return new Response(
      JSON.stringify({
        ok: true,
        recipientCount: 1,
        inbox: { created: 1 },
        push: { sent: 0, invalidTokensPruned: 0 },
        email: { sent: 0, failed: 0 },
      }),
      { status: 201, headers: { "content-type": "application/json" } },
    );
  });
  return calls;
}

const patches: Array<() => void> = [];

function patch(target: object, key: string, value: unknown) {
  const original = (target as Row)[key];
  (target as Row)[key] = value;
  patches.push(() => {
    (target as Row)[key] = original;
  });
}

beforeEach(() => {
  patch(prisma.member, "findMany", async (args: Row) => {
    const ids = (args?.where as Row | undefined)?.id as Row | undefined;
    const wanted = Array.isArray(ids?.in) ? (ids!.in as string[]) : [];
    return wanted.map((id) => ({
      id,
      userId: `user-${id}`,
      user: { metadata: null },
    }));
  });
});

afterEach(() => {
  mock.restoreAll();
  while (patches.length > 0) patches.pop()!();
});

describe("explainable assignment suggestions", () => {
  it("is read-only, explains eligibility/availability/history/conflicts, and exposes duplicate names", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    const before = JSON.stringify(db.__state.agendaEvent.find((event) => event.id === EVT));

    const suggestion = await suggestForEvent(
      ctx,
      planningEvent(db),
      definition(db, "def-worship") as never,
    );

    assert.equal(suggestion.readOnly, true);
    assert.equal(suggestion.saved, false);
    assert.equal(suggestion.eventId, EVT);
    assert.equal(suggestion.eventDate, "2026-12-20");
    assert.equal(suggestion.timezone, "Europe/Lisbon");
    assert.deepEqual(suggestion.memberIds, ["mem_tiago_1"]);
    assert.equal(suggestion.members[0]!.name, "Tiago Inês");
    assert.equal(suggestion.strategy, "rotate");
    assert.equal(suggestion.reason, "rotate");
    assert.equal(suggestion.confidence, 0.65);
    assert.equal(suggestion.poolMemberIds.length, 4);
    assert.deepEqual(suggestion.blockedMemberIds, ["mem_bruno"]);
    assert.deepEqual([...suggestion.unavailableMemberIds].sort(), ["mem_bruno", "mem_carla"]);
    assert.deepEqual(suggestion.ranking, ["mem_tiago_1", "mem_tiago_2", "mem_ana"]);

    const bruno = suggestion.candidates.find((candidate) => candidate.memberId === "mem_bruno")!;
    assert.equal(bruno.eligible, false);
    assert.equal(bruno.eligibilityReason, "unavailable_blocked");
    assert.equal(bruno.availability.status, "unavailable");
    assert.equal(bruno.availability.conflictBehavior, "block");
    assert.equal(bruno.selected, false);

    const ana = suggestion.candidates.find((candidate) => candidate.memberId === "mem_ana")!;
    assert.equal(ana.eligible, true);
    assert.equal(ana.eligibilityReason, "eligible");
    assert.equal(ana.availability.status, "available");
    assert.equal(ana.history.count, 1);
    assert.equal(ana.history.lastDate, "2026-12-13");
    assert.equal(ana.selected, false);

    const tiago = suggestion.candidates.find((candidate) => candidate.memberId === "mem_tiago_1")!;
    assert.equal(tiago.selected, true);
    assert.equal(tiago.rank, 1);
    assert.equal(tiago.eligibilityReason, "availability_unknown");
    assert.equal(tiago.duplicateName, true);

    assert.equal(suggestion.duplicateNames.length, 1);
    assert.deepEqual(suggestion.duplicateNames[0]!.memberIds, ["mem_tiago_1", "mem_tiago_2"]);
    assert.match(suggestion.duplicateNames[0]!.note, /memberId/);

    assert.equal(JSON.stringify(db.__state.agendaEvent.find((event) => event.id === EVT)), before);
  });

  it("matches weekday assignment rules and uses the rule pool and fixed strategy", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    const suggestion = await suggestForEvent(
      ctx,
      planningEvent(db),
      definition(db, "def-rule") as never,
    );
    assert.equal(suggestion.ruleId, "rule-sun");
    assert.equal(suggestion.strategy, "fixed");
    assert.deepEqual(suggestion.memberIds, ["mem_ana"]);
    assert.equal(suggestion.poolMemberIds.includes("mem_bruno"), true);
  });

  it("reports conflicts from overlapping events for candidate explanations", async () => {
    const db = baseFixture();
    db.__state.agendaEvent.push(
      eventRow({
        id: OTHER,
        title: "Outro culto",
        date: "2026-12-20",
        time: "10:30",
        durationMinutes: 60,
        responsibilities: [
          {
            id: "resp-other",
            definitionId: "def-other",
            source: "manual",
            status: "pending",
            assignees: [{ type: "member", memberId: "mem_ana", notified: false }],
          },
        ],
      }),
    );
    const ctx = makeCtx(db);
    const suggestion = await suggestForEvent(
      ctx,
      planningEvent(db),
      definition(db, "def-welcome") as never,
    );
    const ana = suggestion.candidates.find((candidate) => candidate.memberId === "mem_ana")!;
    assert.equal(ana.conflicts.length, 1);
    assert.equal(ana.conflicts[0]!.eventId, OTHER);
    assert.equal(ana.conflicts[0]!.reason, "overlap");
    assert.equal(
      suggestion.conflicts.some((conflict) => conflict.memberId === "mem_ana"),
      true,
    );
  });
});

describe("manual assignment lifecycle", () => {
  it("saves multiple linked members and external names, deduplicates externals, and protects manual assignees", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);

    const saved = await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
      memberIds: ["mem_ana"],
      externalNames: ["Pastor Visitante", "pastor visitante", "  "],
    });
    assert.equal(saved.applied, true);
    assert.equal(saved.saved, true);
    assert.equal(saved.assignment.source, "manual");
    assert.deepEqual(
      saved.assignment.assignees.map((assignee: Row) => ({
        type: assignee.type,
        memberId: assignee.memberId,
        name: assignee.name,
      })),
      [
        { type: "member", memberId: "mem_ana", name: "Ana Silva" },
        { type: "external", memberId: undefined, name: "Pastor Visitante" },
      ],
    );
    assert.equal(saved.notification.status, "not_requested");
    assert.equal(storedResponsibility(db, "def-preaching")!.source, "manual");

    const manual = await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-worship",
      memberIds: ["mem_tiago_2"],
    });
    assert.equal(manual.assignment.source, "manual");

    await assert.rejects(
      () => applyAssignment(ctx, { eventId: EVT, definitionId: "def-worship" }),
      (error: unknown) =>
        expectToolError(error, "CONFLICT", (typed) => {
          assert.match(typed.message, /manual/i);
          assert.equal((typed.details as Row).definitionId, "def-worship");
        }),
    );
    assert.deepEqual(
      storedResponsibility(db, "def-worship")!.assignees.map((assignee: Row) => assignee.memberId),
      ["mem_tiago_2"],
    );

    const replaced = await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-worship",
      replaceManual: true,
    });
    assert.equal(replaced.applied, true);
    assert.equal(replaced.assignment.source, "auto:rotate");
    assert.deepEqual(
      replaced.assignment.assignees.map((assignee: Row) => assignee.memberId),
      ["mem_tiago_1"],
    );
  });

  it("supports external-only manual assignments without inventing org members", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    const result = await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
      externalNames: ["Pastor Convidado"],
    });
    assert.equal(result.saved, true);
    assert.deepEqual(
      result.assignment.assignees.map((assignee: Row) => [assignee.type, assignee.name]),
      [["external", "Pastor Convidado"]],
    );
  });

  it("rejects unknown or foreign member ids and stale updatedAt", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    await assert.rejects(
      () =>
        applyAssignment(ctx, {
          eventId: EVT,
          definitionId: "def-preaching",
          memberIds: ["mem_foreign"],
        }),
      (error: unknown) => expectToolError(error, "MEMBER_NOT_IN_ORGANISATION"),
    );
    await assert.rejects(
      () =>
        applyAssignment(ctx, {
          eventId: EVT,
          definitionId: "def-preaching",
          memberIds: ["bad id with spaces"],
        }),
      (error: unknown) => expectToolError(error, "INVALID_IDENTIFIER"),
    );

    const stale = updatedAt(db);
    await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
      memberIds: ["mem_ana"],
    });
    await assert.rejects(
      () =>
        applyAssignment(ctx, {
          eventId: EVT,
          definitionId: "def-welcome",
          memberIds: ["mem_carla"],
          expectedUpdatedAt: stale,
        }),
      (error: unknown) =>
        expectToolError(error, "CONCURRENT_MODIFICATION", (typed) => {
          assert.equal(typed.retryable, true);
          assert.equal(typed.entity, "agendaEvent");
        }),
    );
    assert.equal(storedResponsibility(db, "def-welcome"), undefined);
  });
});

describe("assignment compatibility and availability guards", () => {
  it("enforces incompatible definitions consistently and requires explicit override", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
      memberIds: ["mem_ana"],
    });

    await assert.rejects(
      () =>
        addAssignmentAssignees(ctx, {
          eventId: EVT,
          definitionId: "def-worship",
          memberIds: ["mem_ana"],
        }),
      (error: unknown) =>
        expectToolError(error, "INCOMPATIBLE_ASSIGNMENT", (typed) => {
          const details = typed.details as Row;
          assert.equal(details.definitionId, "def-worship");
          assert.equal(details.incompatible[0].memberId, "mem_ana");
        }),
    );
    assert.equal(storedResponsibility(db, "def-worship"), undefined);

    const overridden = await addAssignmentAssignees(ctx, {
      eventId: EVT,
      definitionId: "def-worship",
      memberIds: ["mem_ana"],
      overrideIncompatible: true,
    });
    assert.equal(overridden.saved, true);
    assert.equal(overridden.incompatible.length, 1);
    assert.match(overridden.warnings.join(" "), /overrideIncompatible/);
  });

  it("blocks unavailable members with block preference and warns for warn preference, with explicit override", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);

    await assert.rejects(
      () =>
        addAssignmentAssignees(ctx, {
          eventId: EVT,
          definitionId: "def-welcome",
          memberIds: ["mem_bruno"],
        }),
      (error: unknown) =>
        expectToolError(error, "AVAILABILITY_CONFLICT", (typed) => {
          assert.equal(typed.identifier, "mem_bruno");
          assert.deepEqual((typed.details as Row).unavailableMemberIds, ["mem_bruno"]);
        }),
    );
    assert.equal(storedResponsibility(db, "def-welcome"), undefined);

    const overridden = await addAssignmentAssignees(ctx, {
      eventId: EVT,
      definitionId: "def-welcome",
      memberIds: ["mem_bruno"],
      overrideAvailability: true,
    });
    assert.equal(overridden.saved, true);
    assert.match(overridden.warnings.join(" "), /overrideAvailability/);

    const warned = await addAssignmentAssignees(ctx, {
      eventId: EVT,
      definitionId: "def-welcome",
      memberIds: ["mem_carla"],
    });
    assert.equal(warned.saved, true);
    assert.match(warned.warnings.join(" "), /conflictBehavior=warn/);
    assert.equal(warned.memberAvailability.mem_carla.status, "unavailable");
  });
});

describe("granular assignment operations", () => {
  it("adds, rejects duplicates, removes individual assignees, and updates status/assignees", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    const added = await addAssignmentAssignees(ctx, {
      eventId: EVT,
      definitionId: "def-welcome",
      memberIds: ["mem_ana"],
      externalNames: ["Convidado"],
    });
    assert.equal(added.saved, true);
    assert.equal(added.assignment.source, "manual");
    assert.equal(added.assignment.assignees.length, 2);

    await assert.rejects(
      () =>
        addAssignmentAssignees(ctx, {
          eventId: EVT,
          definitionId: "def-welcome",
          memberIds: ["mem_ana"],
        }),
      (error: unknown) =>
        expectToolError(error, "DUPLICATE_ASSIGNMENT", (typed) => {
          assert.deepEqual((typed.details as Row).duplicateMemberIds, ["mem_ana"]);
        }),
    );
    await assert.rejects(
      () =>
        addAssignmentAssignees(ctx, {
          eventId: EVT,
          definitionId: "def-welcome",
          externalNames: ["convidado"],
        }),
      (error: unknown) =>
        expectToolError(error, "DUPLICATE_ASSIGNMENT", (typed) => {
          assert.deepEqual((typed.details as Row).duplicateExternalNames, ["convidado"]);
        }),
    );

    const addedCarla = await addAssignmentAssignees(ctx, {
      eventId: EVT,
      definitionId: "def-welcome",
      memberIds: ["mem_carla"],
    });
    assert.equal(addedCarla.assignment.assignees.length, 3);

    const removedMember = await removeAssignmentAssignee(ctx, {
      eventId: EVT,
      definitionId: "def-welcome",
      memberId: "mem_ana",
    });
    assert.equal(removedMember.removed, true);
    assert.equal(removedMember.saved, true);
    assert.equal(removedMember.removedAssignees[0]!.responsibilityRemoved, false);
    assert.deepEqual(
      storedResponsibility(db, "def-welcome")!.assignees.map(
        (assignee: Row) => assignee.memberId ?? assignee.name,
      ),
      ["Convidado", "mem_carla"],
    );

    const removedExternal = await removeAssignmentAssignee(ctx, {
      eventId: EVT,
      definitionId: "def-welcome",
      externalName: " convidado ",
    });
    assert.equal(removedExternal.removed, true);
    assert.equal(storedResponsibility(db, "def-welcome")!.assignees.length, 1);

    const removedLast = await removeAssignmentAssignee(ctx, {
      eventId: EVT,
      definitionId: "def-welcome",
      memberId: "mem_carla",
    });
    assert.equal(removedLast.removedAssignees[0]!.responsibilityRemoved, true);
    assert.equal(storedResponsibility(db, "def-welcome"), undefined);

    await assert.rejects(
      () =>
        removeAssignmentAssignee(ctx, {
          eventId: EVT,
          definitionId: "def-welcome",
          memberId: "mem_carla",
        }),
      (error: unknown) => expectToolError(error, "NOT_FOUND"),
    );

    await addAssignmentAssignees(ctx, {
      eventId: EVT,
      definitionId: "def-welcome",
      memberIds: ["mem_ana"],
    });
    const statusOnly = await updateAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-welcome",
      status: "accepted",
    });
    assert.equal(statusOnly.updated, true);
    assert.equal(statusOnly.assignment.status, "accepted");
    assert.deepEqual(
      statusOnly.assignment.assignees.map((assignee: Row) => assignee.memberId),
      ["mem_ana"],
    );

    const replaced = await updateAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-welcome",
      memberIds: ["mem_tiago_1"],
      externalNames: ["Visitante"],
    });
    assert.equal(replaced.saved, true);
    assert.equal(replaced.assignment.assignees.length, 2);
    assert.equal(replaced.assignment.source, "manual");

    await assert.rejects(
      () =>
        updateAssignment(ctx, {
          eventId: EVT,
          definitionId: "def-worship",
          status: "accepted",
        }),
      (error: unknown) => expectToolError(error, "NOT_FOUND"),
    );
  });

  it("removes whole responsibilities and reports when there was nothing to remove", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
      memberIds: ["mem_ana"],
    });
    const removed = await removeAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
      expectedUpdatedAt: updatedAt(db),
    });
    assert.equal(removed.removed, true);
    assert.equal(removed.saved, true);
    assert.deepEqual(removed.removedMemberIds, ["mem_ana"]);
    assert.equal(storedResponsibility(db, "def-preaching"), undefined);

    const again = await removeAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
    });
    assert.equal(again.removed, false);
    assert.equal(again.saved, false);
    assert.equal(again.reason, "not_assigned");
  });

  it("refuses ambiguous assignee removal without definitionId", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
      memberIds: ["mem_ana"],
    });
    await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-welcome",
      memberIds: ["mem_ana"],
    });
    await assert.rejects(
      () =>
        removeAssignmentAssignee(ctx, {
          eventId: EVT,
          memberId: "mem_ana",
        }),
      (error: unknown) =>
        expectToolError(error, "INVALID_INPUT", (typed) => {
          assert.deepEqual((typed.details as Row).candidateDefinitionIds.sort(), [
            "def-preaching",
            "def-welcome",
          ]);
        }),
    );
  });
});

describe("auto assignment", () => {
  it("dry-runs without writing and reports assigned, skipped manual, and empty pool results", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-worship",
      memberIds: ["mem_tiago_2"],
    });
    const before = JSON.stringify(db.__state.agendaEvent.find((event) => event.id === EVT));

    const result = await autoAssignEvent(ctx, {
      eventId: EVT,
      definitionIds: ["def-welcome", "def-empty", "def-worship"],
    });
    assert.equal(result.dryRun, true);
    assert.equal(result.saved, false);
    assert.equal(result.changed, true);
    assert.equal(result.summary.total, 3);
    assert.equal(result.summary.suggested, 1);
    assert.equal(result.summary.skipped, 1);
    assert.equal(result.summary.noSuggestion, 1);
    assert.equal(result.verification.verified, false);
    assert.equal(JSON.stringify(db.__state.agendaEvent.find((event) => event.id === EVT)), before);

    const byId = new Map(result.results.map((entry) => [entry.definitionId, entry]));
    assert.equal(byId.get("def-welcome")!.status, "suggested");
    assert.deepEqual(byId.get("def-welcome")!.assignedMemberIds, ["mem_ana", "mem_carla"]);
    assert.equal(byId.get("def-empty")!.status, "no_suggestion");
    assert.equal(byId.get("def-empty")!.reason, "empty_pool");
    assert.equal(byId.get("def-worship")!.status, "skipped_manual_assignees");
    assert.equal(byId.get("def-worship")!.reason, "replace_manual_required");
  });

  it("applies assignments, preserves manual assignees, verifies persistence, and is idempotent on retry", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-worship",
      memberIds: ["mem_tiago_2"],
    });

    const applied = await autoAssignEvent(ctx, {
      eventId: EVT,
      definitionIds: ["def-welcome", "def-empty", "def-worship"],
      dryRun: false,
    });
    assert.equal(applied.dryRun, false);
    assert.equal(applied.saved, true);
    assert.equal(applied.changed, true);
    assert.equal(applied.applied, true);
    assert.equal(applied.summary.assigned, 1);
    assert.equal(applied.verification.verified, true);
    assert.equal(applied.notification.status, "not_requested");

    const welcome = storedResponsibility(db, "def-welcome")!;
    assert.equal(welcome.source, "auto:rotate");
    assert.deepEqual(
      welcome.assignees.map((assignee: Row) => assignee.memberId),
      ["mem_ana", "mem_carla"],
    );
    const worship = storedResponsibility(db, "def-worship")!;
    assert.equal(worship.source, "manual");
    assert.deepEqual(
      worship.assignees.map((assignee: Row) => assignee.memberId),
      ["mem_tiago_2"],
    );

    const retried = await autoAssignEvent(ctx, {
      eventId: EVT,
      definitionIds: ["def-welcome", "def-empty", "def-worship"],
      dryRun: false,
    });
    assert.equal(retried.saved, true);
    assert.equal(retried.changed, false);
    assert.equal(retried.applied, false);
    assert.equal(retried.summary.unchanged, 1);
    assert.equal(retried.summary.assigned, 0);
    assert.equal(retried.verification.verified, true);
    assert.equal(retried.notification.status, "not_requested");
    assert.equal(retried.notification.reason, "no_changes");
  });

  it("skips conflicting candidates and still assigns conflict-free eligible members", async () => {
    const db = baseFixture();
    db.__state.agendaEvent.push(
      eventRow({
        id: OTHER,
        title: "Outro culto",
        date: "2026-12-20",
        time: "10:30",
        durationMinutes: 60,
        responsibilities: [
          {
            id: "resp-other",
            definitionId: "def-other",
            source: "manual",
            status: "pending",
            assignees: [{ type: "member", memberId: "mem_ana", notified: false }],
          },
        ],
      }),
    );
    const ctx = makeCtx(db);
    const result = await autoAssignEvent(ctx, {
      eventId: EVT,
      definitionIds: ["def-welcome"],
      dryRun: false,
    });
    assert.equal(result.saved, true);
    const welcome = storedResponsibility(db, "def-welcome")!;
    assert.deepEqual(
      welcome.assignees.map((assignee: Row) => assignee.memberId),
      ["mem_carla"],
    );
    assert.deepEqual(result.results[0]!.skippedConflictMemberIds, ["mem_ana"]);
    assert.equal(
      result.results[0]!.conflicts!.some((conflict) => conflict.memberId === "mem_ana"),
      true,
    );
  });

  it("reports missing definition ids with structured NOT_FOUND", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    await assert.rejects(
      () =>
        autoAssignEvent(ctx, {
          eventId: EVT,
          definitionIds: ["def-missing"],
        }),
      (error: unknown) =>
        expectToolError(error, "NOT_FOUND", (typed) => {
          assert.deepEqual((typed.details as Row).missingDefinitionIds, ["def-missing"]);
        }),
    );
  });
});

describe("assignment notifications and permissions", () => {
  it("keeps the assignment saved when notification delivery fails and reports both states", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    mock.method(globalThis, "fetch", async () => {
      return new Response(JSON.stringify({ error: "provider down" }), {
        status: 500,
        headers: { "content-type": "application/json" },
      });
    });

    const result = await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
      memberIds: ["mem_ana"],
      notify: true,
    });
    assert.equal(result.saved, true);
    assert.equal(result.notification.assignmentSaved, true);
    assert.equal(result.notification.dispatchSaved, true);
    assert.equal(result.notification.status, "failed");
    assert.deepEqual(result.notification.failedMemberIds, ["mem_ana"]);
    assert.equal(db.__state.notificationDispatch.length, 1);
    const stored = storedResponsibility(db, "def-preaching")!;
    assert.equal(stored.assignees[0]!.notified, false);
  });

  it("reports delivered notifications and only then marks assignees notified", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);
    const calls = mockNotificationFetch();
    const result = await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
      memberIds: ["mem_ana"],
      notify: true,
    });
    assert.equal(result.saved, true);
    assert.equal(result.notification.status, "sent");
    assert.deepEqual(result.notification.deliveredMemberIds, ["mem_ana"]);
    assert.equal(calls.length, 1);
    assert.equal(storedResponsibility(db, "def-preaching")!.assignees[0]!.notified, true);
  });

  it("denies notify=true before saving when the caller lacks notification.sent", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db, {
      user: { id: "user-limited", workspaceId: "org-1", roles: [], role: "viewer" },
    });
    await assert.rejects(
      () =>
        applyAssignment(ctx, {
          eventId: EVT,
          definitionId: "def-preaching",
          memberIds: ["mem_ana"],
          notify: true,
        }),
      (error: unknown) =>
        expectToolError(error, "PERMISSION_DENIED", (typed) => {
          assert.match(typed.message, /notification\.sent/);
        }),
    );
    assert.equal(storedResponsibility(db, "def-preaching"), undefined);
    assert.equal(db.__state.notificationDispatch.length, 0);
  });
});

describe("canonical member identity across suggestion, apply, retrieval, history, rename, and deletion", () => {
  it("persists canonical display names on rotation apply and keeps duplicate-name members distinct", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);

    const suggestion = await suggestForEvent(
      ctx,
      planningEvent(db),
      definition(db, "def-worship") as never,
    );
    assert.equal(suggestion.duplicateNames.length, 1);
    assert.deepEqual(
      suggestion.duplicateNames[0]!.members.map((member) => ({
        memberId: member.memberId,
        name: member.name,
        teamNames: member.teamNames,
      })),
      [
        { memberId: "mem_tiago_1", name: "Tiago Inês", teamNames: ["Music"] },
        { memberId: "mem_tiago_2", name: "Tiago Ines", teamNames: ["Music"] },
      ],
    );

    const applied = await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-worship",
    });
    assert.equal(applied.applied, true);
    assert.deepEqual(
      storedResponsibility(db, "def-worship")!.assignees.map((assignee: Row) => ({
        type: assignee.type,
        memberId: assignee.memberId,
        name: assignee.name,
      })),
      [{ type: "member", memberId: "mem_tiago_1", name: "Tiago Inês" }],
    );

    const fetched = await getAgendaEvent(ctx, EVT);
    const worship = fetched.event.responsibilities.find(
      (entry: Row) => entry.definitionId === "def-worship",
    )!;
    assert.equal(worship.assignees[0]!.memberId, "mem_tiago_1");
    assert.equal(worship.assignees[0]!.name, "Tiago Inês");

    const listed = await listAgenda(ctx, { from: "2026-05-01" });
    const listedEvent = listed.events.find((entry: Row) => entry.id === EVT)!;
    const listedWorship = listedEvent.responsibilities.find(
      (entry: Row) => entry.definitionId === "def-worship",
    )!;
    assert.equal(listedWorship.assignees[0]!.name, "Tiago Inês");

    const history = await getAgendaHistory(ctx, { memberId: "mem_tiago_1" });
    assert.equal(history.assignments.length, 1);
    assert.equal(history.assignments[0]!.assignee.memberId, "mem_tiago_1");
    assert.equal(history.assignments[0]!.assignee.name, "Tiago Inês");

    const secondHistory = await getAgendaHistory(ctx, { memberId: "mem_tiago_2" });
    assert.equal(secondHistory.assignments.length, 0);
  });

  it("reflects renamed members on retrieval and history without breaking identity", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);

    await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
      memberIds: ["mem_ana"],
    });

    const ana = db.__state.members.find((member: Row) => member.id === "mem_ana")!;
    ana.user.name = "Ana Costa";

    const fetched = await getAgendaEvent(ctx, EVT);
    const preaching = fetched.event.responsibilities.find(
      (entry: Row) => entry.definitionId === "def-preaching",
    )!;
    assert.equal(preaching.assignees[0]!.memberId, "mem_ana");
    assert.equal(preaching.assignees[0]!.name, "Ana Costa");

    const history = await getAgendaHistory(ctx, { memberId: "mem_ana" });
    const entry = history.assignments.find(
      (item: Row) => item.eventId === EVT && item.definitionId === "def-preaching",
    )!;
    assert.equal(entry.assignee.memberId, "mem_ana");
    assert.equal(entry.assignee.name, "Ana Costa");
  });

  it("preserves stored display name when an assigned member is missing or deleted", async () => {
    const db = baseFixture();
    const ctx = makeCtx(db);

    await applyAssignment(ctx, {
      eventId: EVT,
      definitionId: "def-preaching",
      memberIds: ["mem_ana"],
    });

    db.__state.members = db.__state.members.filter((member: Row) => member.id !== "mem_ana");

    const fetched = await getAgendaEvent(ctx, EVT);
    const preaching = fetched.event.responsibilities.find(
      (entry: Row) => entry.definitionId === "def-preaching",
    )!;
    assert.equal(preaching.assignees[0]!.memberId, "mem_ana");
    assert.equal(preaching.assignees[0]!.name, "Ana Silva");

    const history = await getAgendaHistory(ctx, {});
    const entry = history.assignments.find(
      (item: Row) => item.eventId === EVT && item.definitionId === "def-preaching",
    )!;
    assert.equal(entry.assignee.memberId, "mem_ana");
    assert.equal(entry.assignee.name, "Ana Silva");
  });
});
