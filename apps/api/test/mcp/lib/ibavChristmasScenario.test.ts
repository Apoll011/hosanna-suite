// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { prisma } from "../../../src/database/prisma.js";
import {
  getAgendaEvent,
  listAgenda,
} from "../../../src/mcp/lib/libraryCrud.js";
import { listMembers } from "../../../src/mcp/lib/orgDirectory.js";
import { evaluateMemberAvailability } from "../../../src/mcp/lib/availabilityCheck.js";
import {
  applyAssignment,
  autoAssignEvent,
  suggestForEvent,
} from "../../../src/mcp/lib/responsibilityPlanning.js";
import {
  getNotificationStatus,
  sendAgendaNotification,
} from "../../../src/mcp/lib/notifications.js";
import { createMockDb, eventRow, makeCtx, memberRow } from "../helpers/mockDb.js";

const EVT = "evt-3f2c1b1a-2026-4c20-9c20-202612200001";
const PASTORAL_EVENT = "evt-3f2c1b1a-2026-4c13-9c13-202612130001";

type Row = Record<string, any>;
const patches: Array<() => void> = [];

function patch(target: object, key: string, value: unknown) {
  const original = (target as Row)[key];
  (target as Row)[key] = value;
  patches.push(() => {
    (target as Row)[key] = original;
  });
}

function ibavFixture() {
  const members = [
    memberRow({
      organizationId: "org-ibav",
      id: "mem_ana",
      userId: "u_ana",
      name: "Ana Silva",
      role: "music.editor",
    }),
    memberRow({
      organizationId: "org-ibav",
      id: "mem_bruno",
      userId: "u_bruno",
      name: "Bruno Costa",
      role: "org.admin",
    }),
    memberRow({
      organizationId: "org-ibav",
      id: "mem_carla",
      userId: "u_carla",
      name: "Carla Dias",
      role: "org.member",
    }),
    memberRow({
      organizationId: "org-ibav",
      id: "mem_tiago_1",
      userId: "u_tiago_1",
      name: "Tiago Inês",
      role: "org.member",
    }),
    memberRow({
      organizationId: "org-ibav",
      id: "mem_tiago_2",
      userId: "u_tiago_2",
      name: "Tiago Ines",
      role: "org.member",
    }),
  ];
  return createMockDb({
    organizations: [
      {
        id: "org-ibav",
        name: "Igreja Batista em Arruda dos Vinhos",
        slug: "ibav",
        metadata: JSON.stringify({
          settings: { general: { timezone: "Europe/Lisbon", locale: "pt-PT" } },
        }),
      },
    ],
    members,
    teams: [
      {
        id: "team-music",
        organizationId: "org-ibav",
        name: "Equipa de Louvor",
        teammembers: [
          { userId: "u_ana" },
          { userId: "u_bruno" },
          { userId: "u_tiago_1" },
          { userId: "u_tiago_2" },
        ],
      },
    ],
    availabilityBlockout: [
      {
        id: "blk-ana-past",
        orgId: "org-ibav",
        memberId: "mem_ana",
        startDate: "2026-12-01",
        endDate: "2026-12-01",
        recurrence: "none",
        recurrenceConfig: {},
        deleted: false,
      },
      {
        id: "blk-bruno-natal",
        orgId: "org-ibav",
        memberId: "mem_bruno",
        startDate: "2026-12-20",
        endDate: "2026-12-20",
        recurrence: "none",
        recurrenceConfig: {},
        deleted: false,
      },
      {
        id: "blk-carla-past",
        orgId: "org-ibav",
        memberId: "mem_carla",
        startDate: "2026-12-05",
        endDate: "2026-12-06",
        recurrence: "none",
        recurrenceConfig: {},
        deleted: false,
      },
    ],
    availabilitySettings: [
      {
        id: "set-bruno",
        orgId: "org-ibav",
        memberId: "mem_bruno",
        conflictBehavior: "block",
        conflictNotifications: true,
      },
    ],
    responsibilityDefinition: [
      {
        id: "def-worship",
        orgId: "org-ibav",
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
        orgId: "org-ibav",
        label: "Welcome",
        strategy: "rotate",
        strategyConfig: { count: 2 },
        assignmentRules: null,
        teamIds: [],
        memberIds: ["mem_carla", "mem_ana"],
        incompatibleDefinitionIds: [],
        archivedAt: null,
        sortOrder: 1,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      {
        id: "def-preaching",
        orgId: "org-ibav",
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
    ],
    agendaEvent: [
      eventRow({
        id: PASTORAL_EVENT,
        title: "Culto de 13 de dezembro",
        date: "2026-12-13",
        time: "10:00",
        type: "service",
        updatedAt: new Date("2026-12-13T12:00:00.000Z"),
        responsibilities: [
          {
            id: "resp-past",
            definitionId: "def-welcome",
            source: "manual",
            status: "accepted",
            assignees: [{ type: "member", memberId: "mem_carla", name: "Carla Dias", notified: true }],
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
        location: "Igreja Batista em Arruda dos Vinhos",
        updatedAt: new Date("2026-12-01T00:00:00.000Z"),
        responsibilities: [],
      }),
    ],
  });
}

function eventPlanning(db: ReturnType<typeof createMockDb>) {
  const row = db.__state.agendaEvent.find((event) => event.id === EVT)!;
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

beforeEach(() => {
  patch(prisma.member, "findMany", async (args: Row) => {
    const fixture = ibavFixture();
    const orgId = (args?.where as Row | undefined)?.organizationId;
    const idsFilter = (args?.where as Row | undefined)?.id as Row | undefined;
    const wanted = Array.isArray(idsFilter?.in) ? (idsFilter!.in as string[]) : null;
    return fixture.__state.members
      .filter((row) => !orgId || row.organizationId === orgId)
      .filter((row) => !wanted || wanted.includes(row.id))
      .map((row) => ({
        ...row,
        user: {
          id: row.userId,
          name: row.user.name,
          email: row.user.email,
          image: row.user.image,
          metadata: null,
        },
      }));
  });
});

afterEach(() => {
  mock.restoreAll();
  while (patches.length > 0) patches.pop()!();
});

describe("IBAV Culto de Natal 2026-12-20 isolated scenario", () => {
  it("runs the full planning, assignment, verification, and notification workflow", async () => {
    const db = ibavFixture();
    const ctx = makeCtx(db, {
      orgId: "org-ibav",
      locale: "pt-PT",
      user: {
        id: "u_ana",
        workspaceId: "org-ibav",
        roles: ["owner"],
        role: "owner",
      },
    });

    const listed = await listAgenda(ctx, {
      from: "2026-12-01",
      to: "2026-12-31",
      type: "service",
    });
    const target = listed.events.find((event) => event.title === "Culto de Natal");
    assert.ok(target);
    assert.equal(target.id, EVT);
    assert.equal(target.date, "2026-12-20");
    const initialUpdatedAt = target.updatedAt;

    const fetched = await getAgendaEvent(ctx, target.id);
    assert.equal(fetched.event.id, EVT);
    assert.equal(fetched.event.responsibilities.length, 0);

    const directory = await listMembers(ctx);
    assert.equal(directory.count, 5);
    assert.equal(directory.duplicateNames.length, 1);
    assert.deepEqual(directory.duplicateNames[0]!.memberIds, ["mem_tiago_1", "mem_tiago_2"]);
    assert.equal(directory.members.filter((member) => member.duplicateDisplayName).length, 2);
    assert.match(directory.warnings[0]!, /Use memberId/);

    const availabilityByMember = new Map(
      directory.members.map((member) => {
        const blockouts = db.__state.availabilityBlockout.filter(
          (blockout) => blockout.memberId === member.memberId && blockout.deleted === false,
        );
        return [member.memberId, evaluateMemberAvailability(blockouts, "2026-12-20", "2026-12-20")];
      }),
    );
    assert.equal(availabilityByMember.get("mem_ana")!.status, "available");
    assert.equal(availabilityByMember.get("mem_bruno")!.status, "unavailable");
    assert.equal(availabilityByMember.get("mem_carla")!.status, "available");
    assert.equal(availabilityByMember.get("mem_tiago_1")!.status, "unknown");
    assert.equal(availabilityByMember.get("mem_tiago_2")!.status, "unknown");

    const worshipDefinition = db.__state.responsibilityDefinition.find(
      (definition) => definition.id === "def-worship",
    )!;
    const suggestion = await suggestForEvent(
      ctx,
      eventPlanning(db),
      worshipDefinition as never,
    );
    assert.equal(suggestion.readOnly, true);
    assert.equal(suggestion.saved, false);
    assert.equal(suggestion.eventId, EVT);
    assert.equal(suggestion.duplicateNames.length, 1);
    assert.deepEqual(suggestion.blockedMemberIds, ["mem_bruno"]);
    assert.deepEqual(suggestion.memberIds, ["mem_ana"]);
    assert.equal(suggestion.candidates.find((c) => c.memberId === "mem_bruno")!.eligible, false);
    assert.equal(JSON.stringify(db.__state.agendaEvent.find((e) => e.id === EVT)!.responsibilities), "[]");

    const manualWelcome = await applyAssignment(ctx, {
      eventId: target.id,
      definitionId: "def-welcome",
      memberIds: ["mem_carla"],
      externalNames: ["Maria Convidada"],
      expectedUpdatedAt: initialUpdatedAt,
    });
    assert.equal(manualWelcome.saved, true);
    assert.equal(manualWelcome.assignment.source, "manual");
    assert.equal(manualWelcome.assignment.assignees.length, 2);

    const manualPreaching = await applyAssignment(ctx, {
      eventId: target.id,
      definitionId: "def-preaching",
      memberIds: ["mem_tiago_1"],
      expectedUpdatedAt: manualWelcome.event.updatedAt,
    });
    assert.equal(manualPreaching.saved, true);
    assert.equal(manualPreaching.assignment.source, "manual");

    const preview = await autoAssignEvent(ctx, {
      eventId: target.id,
      definitionIds: ["def-worship", "def-welcome", "def-preaching"],
      dryRun: true,
    });
    assert.equal(preview.dryRun, true);
    assert.equal(preview.saved, false);
    const previewById = new Map(preview.results.map((entry) => [entry.definitionId, entry]));
    assert.equal(previewById.get("def-worship")!.status, "suggested");
    assert.deepEqual(previewById.get("def-worship")!.assignedMemberIds, ["mem_ana"]);
    assert.equal(previewById.get("def-welcome")!.status, "skipped_manual_assignees");
    assert.equal(previewById.get("def-preaching")!.status, "skipped_manual");
    assert.equal(
      previewById
        .get("def-worship")!
        .suggestion!.incompatibleMemberIds.includes("mem_tiago_1"),
      true,
    );

    const applied = await autoAssignEvent(ctx, {
      eventId: target.id,
      definitionIds: ["def-worship", "def-welcome", "def-preaching"],
      dryRun: false,
    });
    assert.equal(applied.saved, true);
    assert.equal(applied.verification.verified, true);
    assert.equal(applied.verification.persisted, true);
    assert.equal(applied.summary.assigned, 1);
    assert.equal(applied.summary.skipped, 2);

    const verified = await getAgendaEvent(ctx, target.id);
    const byDefinition = new Map(
      verified.event.responsibilities.map((assignment) => [
        assignment.definitionId,
        assignment,
      ]),
    );
    assert.equal(byDefinition.size, 3);
    assert.deepEqual(
      byDefinition.get("def-worship")!.assignees.map((assignee) => assignee.memberId),
      ["mem_ana"],
    );
    assert.equal(byDefinition.get("def-worship")!.source, "auto:rotate");
    assert.deepEqual(
      byDefinition.get("def-welcome")!.assignees.map((assignee) => assignee.memberId ?? assignee.name),
      ["mem_carla", "Maria Convidada"],
    );
    assert.equal(byDefinition.get("def-welcome")!.source, "manual");
    assert.deepEqual(
      byDefinition.get("def-preaching")!.assignees.map((assignee) => assignee.memberId),
      ["mem_tiago_1"],
    );
    assert.equal(byDefinition.get("def-preaching")!.source, "manual");

    const calls: Row[] = [];
    mock.method(globalThis, "fetch", async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Row;
      calls.push(body);
      return new Response(
        JSON.stringify({
          ok: true,
          recipientCount: 1,
          inbox: { created: 1 },
          push: { sent: 1, invalidTokensPruned: 0 },
          email: { sent: 0, failed: 0 },
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      );
    });
    const idempotencyKey = "ibav-2026-12-20-culto-natal-worship";
    const notified = await sendAgendaNotification(ctx, {
      eventId: target.id,
      definitionId: "def-worship",
      idempotencyKey,
    });
    assert.equal(notified.notification.status, "sent");
    assert.equal(notified.notification.dispatchSaved, true);
    assert.deepEqual(notified.notification.deliveredMemberIds, ["mem_ana"]);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.userId, "u_ana");
    assert.equal(calls[0]!.type, "assignment_created");

    const duplicate = await sendAgendaNotification(ctx, {
      eventId: target.id,
      definitionId: "def-worship",
      idempotencyKey,
    });
    assert.equal(duplicate.idempotent, true);
    assert.equal(calls.length, 1);

    const status = await getNotificationStatus(ctx, { idempotencyKey });
    assert.equal(status.notification.status, "sent");
    assert.equal(status.notification.deliveryConfirmed, true);
    assert.equal(status.dispatch.summary.delivered, true);
    assert.equal(status.dispatch.attempts, 1);

    const afterNotification = await getAgendaEvent(ctx, target.id);
    const worship = afterNotification.event.responsibilities.find(
      (assignment) => assignment.definitionId === "def-worship",
    )!;
    assert.equal(worship.assignees[0]!.notified, true);
  });
});
