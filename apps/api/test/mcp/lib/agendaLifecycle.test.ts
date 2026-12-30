// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { prisma } from "../../../src/database/prisma.js";
import { McpToolError } from "../../../src/mcp/lib/toolErrors.js";
import {
  createAgendaEvent,
  deleteAgendaEvent,
  getAgendaEvent,
  listAgenda,
  updateAgendaEvent,
} from "../../../src/mcp/lib/libraryCrud.js";
import { getAgendaConflicts, getAgendaHistory } from "../../../src/mcp/lib/agendaInsights.js";
import { applyAssignment } from "../../../src/mcp/lib/responsibilityPlanning.js";
import { createMockDb, eventRow, makeCtx, memberRow } from "../helpers/mockDb.js";

const EVT = "evt-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PAST = "evt-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OTHER = "evt-cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const LATER = "evt-dddddddd-dddd-4ddd-8ddd-dddddddddddd";

type Row = Record<string, any>;
const patches: Array<() => void> = [];

function patch(target: object, key: string, value: unknown) {
  const original = (target as Row)[key];
  (target as Row)[key] = value;
  patches.push(() => {
    (target as Row)[key] = original;
  });
}

function expectToolError(error: unknown, code: string, check?: (error: McpToolError) => void) {
  assert.ok(error instanceof McpToolError, `Expected McpToolError, got ${String(error)}`);
  assert.equal(error.canonicalCode, code);
  check?.(error);
  return true;
}

function fixture() {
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
      memberRow({ id: "mem_ana", userId: "u_ana", name: "Ana Silva" }),
      memberRow({ id: "mem_bruno", userId: "u_bruno", name: "Bruno Costa" }),
      memberRow({ id: "mem_carla", userId: "u_carla", name: "Carla Dias" }),
    ],
    responsibilityDefinition: [
      {
        id: "def-welcome",
        orgId: "org-1",
        label: "Welcome",
        strategy: "manual",
        strategyConfig: {},
        assignmentRules: null,
        teamIds: [],
        memberIds: [],
        incompatibleDefinitionIds: ["def-preaching"],
        archivedAt: null,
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
        incompatibleDefinitionIds: ["def-welcome"],
        archivedAt: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ],
    agendaEvent: [
      eventRow({
        id: PAST,
        title: "Culto anterior",
        date: "2026-12-13",
        time: "10:00",
        updatedAt: new Date("2026-12-13T12:00:00.000Z"),
        responsibilities: [
          {
            id: "resp-past",
            definitionId: "def-welcome",
            source: "manual",
            status: "accepted",
            assignees: [{ type: "member", memberId: "mem_ana", name: "Ana Silva", notified: true }],
          },
        ],
      }),
      eventRow({
        id: EVT,
        title: "Culto de Natal",
        date: "2026-12-20",
        time: "10:00",
        durationMinutes: 90,
        updatedAt: new Date("2026-12-01T00:00:00.000Z"),
        responsibilities: [
          {
            id: "resp-welcome",
            definitionId: "def-welcome",
            source: "manual",
            status: "pending",
            assignees: [
              { type: "member", memberId: "mem_ana", name: "Ana Silva", notified: false },
              { type: "external", name: "Pastor Convidado", notified: false },
            ],
          },
        ],
      }),
      eventRow({
        id: OTHER,
        title: "Outro culto",
        date: "2026-12-20",
        time: "10:30",
        durationMinutes: 60,
        updatedAt: new Date("2026-12-01T00:00:00.000Z"),
        responsibilities: [
          {
            id: "resp-preaching",
            definitionId: "def-preaching",
            source: "manual",
            status: "pending",
            assignees: [
              { type: "member", memberId: "mem_ana", name: "Ana Silva", notified: false },
            ],
          },
        ],
      }),
      eventRow({
        id: LATER,
        title: "Culto seguinte",
        date: "2026-12-27",
        time: "10:00",
        updatedAt: new Date("2026-12-01T00:00:00.000Z"),
        responsibilities: [
          {
            id: "resp-later",
            definitionId: "def-welcome",
            source: "auto:rotate",
            status: "pending",
            assignees: [{ type: "member", memberId: "mem_bruno", name: "Bruno Costa" }],
          },
        ],
      }),
    ],
  });
}

beforeEach(() => {
  patch(prisma.member, "findMany", async () => []);
});

afterEach(() => {
  mock.restoreAll();
  while (patches.length > 0) patches.pop()!();
});

describe("agenda event id lifecycle", () => {
  it("lists canonical evt- ids and uses them across get, update, assignments, conflicts, history, and delete", async () => {
    const db = fixture();
    const ctx = makeCtx(db);

    const listed = await listAgenda(ctx, { from: "2026-12-01", to: "2026-12-31", limit: 20 });
    assert.equal(listed.totalCount, 4);
    const listedEvent = listed.events.find((event) => event.id === EVT)!;
    assert.ok(listedEvent);
    assert.equal(listedEvent.title, "Culto de Natal");
    assert.match(listedEvent.id, /^evt-/);

    const fetched = await getAgendaEvent(ctx, listedEvent.id);
    assert.equal(fetched.event.id, EVT);
    assert.equal(fetched.event.responsibilities[0].definitionId, "def-welcome");

    const byUuid = await getAgendaEvent(ctx, EVT.slice(4));
    assert.equal(byUuid.event.id, EVT);

    const updated = await updateAgendaEvent(ctx, {
      eventId: listedEvent.id,
      updatedAt: listedEvent.updatedAt,
      location: "Salão principal",
    });
    assert.equal(updated.updated, true);
    assert.equal(updated.event.id, EVT);
    assert.equal(updated.event.location, "Salão principal");
    assert.equal(updated.event.responsibilities.length, 1);
    assert.equal(updated.event.responsibilities[0].definitionId, "def-welcome");
    assert.equal(updated.event.responsibilities[0].assignees.length, 2);

    const stale = await updateAgendaEvent(ctx, {
      eventId: listedEvent.id,
      updatedAt: listedEvent.updatedAt,
      title: "Stale",
    }).then(
      () => null,
      (error: unknown) => error,
    );
    await assert.rejects(
      () =>
        updateAgendaEvent(ctx, {
          eventId: listedEvent.id,
          updatedAt: listedEvent.updatedAt,
          title: "Stale",
        }),
      (error: unknown) =>
        expectToolError(error, "CONCURRENT_MODIFICATION", (typed) => {
          assert.equal(typed.identifier, EVT);
        }),
    );
    assert.equal(stale instanceof McpToolError, true);

    const assigned = await applyAssignment(ctx, {
      eventId: listedEvent.id,
      definitionId: "def-preaching",
      memberIds: ["mem_ana"],
      overrideIncompatible: true,
      expectedUpdatedAt: updated.event.updatedAt,
    });
    assert.equal(assigned.saved, true);
    assert.equal(assigned.event.id, EVT);

    const conflicts = await getAgendaConflicts(ctx, { eventId: listedEvent.id });
    assert.equal(conflicts.eventId, EVT);
    assert.equal(conflicts.hasConflicts, true);
    assert.ok(conflicts.overlappingEvents.some((entry) => entry.eventId === OTHER));
    assert.ok(
      conflicts.conflicts.some(
        (entry) =>
          entry.memberId === "mem_ana" &&
          entry.eventId === OTHER &&
          entry.definitionId === "def-preaching" &&
          entry.reason === "overlap",
      ),
    );

    const welcomeHistory = await getAgendaHistory(ctx, {
      memberId: "mem_ana",
      definitionId: "def-welcome",
      from: "2026-12-01",
      to: "2026-12-31",
    });
    assert.deepEqual(welcomeHistory.events.map((event) => event.id).sort(), [EVT, PAST].sort());
    assert.equal(
      welcomeHistory.assignments.every((entry) => entry.definitionId === "def-welcome"),
      true,
    );

    await assert.rejects(
      () => getAgendaEvent(ctx, "not a valid id"),
      (error: unknown) => expectToolError(error, "INVALID_IDENTIFIER"),
    );
    await assert.rejects(
      () => getAgendaEvent(ctx, "evt-00000000-0000-4000-8000-000000000000"),
      (error: unknown) =>
        expectToolError(error, "NOT_FOUND", (typed) => {
          assert.match(typed.suggestedAction ?? "", /agenda_list/);
        }),
    );
    await assert.rejects(
      () => getAgendaConflicts(ctx, { eventId: "missing event" }),
      (error: unknown) => expectToolError(error, "INVALID_IDENTIFIER"),
    );

    const deleted = await deleteAgendaEvent(ctx, listedEvent.id);
    assert.deepEqual(deleted, { deleted: true, eventId: EVT });
    await assert.rejects(
      () => getAgendaEvent(ctx, listedEvent.id),
      (error: unknown) => expectToolError(error, "NOT_FOUND"),
    );
    const afterDelete = await listAgenda(ctx, { from: "2026-12-20", to: "2026-12-20" });
    assert.equal(
      afterDelete.events.some((event) => event.id === EVT),
      false,
    );
  });

  it("creates events, returns them from list, and accepts the returned id for update/delete", async () => {
    const db = createMockDb({
      organizations: [
        {
          id: "org-1",
          name: "Igreja Batista em Arruda dos Vinhos",
          slug: "ibav",
          metadata: JSON.stringify({ settings: { general: { timezone: "Europe/Lisbon" } } }),
        },
      ],
      members: [memberRow({ id: "mem_ana", userId: "u_ana", name: "Ana Silva" })],
      responsibilityDefinition: [
        {
          id: "def-welcome",
          orgId: "org-1",
          label: "Welcome",
          strategy: "manual",
          strategyConfig: {},
          assignmentRules: null,
          teamIds: [],
          memberIds: [],
          incompatibleDefinitionIds: [],
          archivedAt: null,
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
        },
      ],
    });
    const ctx = makeCtx(db);
    const created = await createAgendaEvent(ctx, {
      title: "  Culto de Ano Novo  ",
      date: "2027-01-01",
      time: "19:00",
      type: " service ",
      responsibilities: [
        {
          definitionId: "def-welcome",
          assignees: [
            { type: "member", memberId: "mem_ana", name: "Ana Silva" },
            { type: "external", name: "Visitante" },
          ],
        },
      ],
    });
    assert.equal(created.created, true);
    assert.equal(created.event.title, "Culto de Ano Novo");
    assert.equal(created.event.type, "service");
    assert.equal(created.defaults.durationMinutes.value, 60);
    assert.equal(created.defaults.durationMinutes.source, "default");

    const listed = await listAgenda(ctx, { from: "2027-01-01", to: "2027-01-01" });
    assert.equal(listed.events.length, 1);
    const listedId = listed.events[0]!.id;
    assert.equal(listedId, created.event.id);

    const fetched = await getAgendaEvent(ctx, listedId);
    assert.equal(fetched.event.id, listedId);

    const updated = await updateAgendaEvent(ctx, {
      eventId: listedId,
      updatedAt: fetched.event.updatedAt,
      notes: "Trazer velas",
    });
    assert.equal(updated.updated, true);
    assert.equal(updated.event.notes, "Trazer velas");
    assert.equal(updated.event.responsibilities[0].definitionId, "def-welcome");

    const assigned = await applyAssignment(ctx, {
      eventId: listedId,
      definitionId: "def-welcome",
      memberIds: ["mem_ana"],
      expectedUpdatedAt: updated.event.updatedAt,
    });
    assert.equal(assigned.saved, true);

    const deleted = await deleteAgendaEvent(ctx, listedId);
    assert.equal(deleted.deleted, true);
    assert.equal(deleted.eventId, listedId);
  });
});
