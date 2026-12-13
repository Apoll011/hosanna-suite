// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { prisma } from "../../src/database/prisma.js";
import {
  AssignmentRequestService,
  aggregateAssignmentStatus,
  initializeAssignmentResponses,
  initializeAssignees,
  mergeAssigneeResponseState,
  notifyPendingAssignees,
} from "../../src/services/assignmentRequest.service.js";

type Row = Record<string, unknown>;

const originals = {
  memberFindMany: prisma.member.findMany,
  memberFindUnique: prisma.member.findUnique,
  userFindMany: prisma.user.findMany,
  userFindUnique: prisma.user.findUnique,
  requestNotificationFindUnique: prisma.assignmentRequestNotification.findUnique,
  requestNotificationCreate: prisma.assignmentRequestNotification.create,
  requestNotificationDeleteMany: prisma.assignmentRequestNotification.deleteMany,
};

afterEach(() => {
  (prisma.member as unknown as { findMany: unknown }).findMany = originals.memberFindMany;
  (prisma.member as unknown as { findUnique: unknown }).findUnique = originals.memberFindUnique;
  (prisma.user as unknown as { findMany: unknown }).findMany = originals.userFindMany;
  (prisma.user as unknown as { findUnique: unknown }).findUnique = originals.userFindUnique;
  (
    prisma.assignmentRequestNotification as unknown as { findUnique: unknown }
  ).findUnique = originals.requestNotificationFindUnique;
  (
    prisma.assignmentRequestNotification as unknown as { create: unknown }
  ).create = originals.requestNotificationCreate;
  (
    prisma.assignmentRequestNotification as unknown as { deleteMany: unknown }
  ).deleteMany = originals.requestNotificationDeleteMany;
});

function patchMemberFindMany(handler: (args: { where: Row; select?: Row }) => Promise<unknown[]>) {
  (prisma.member as unknown as { findMany: unknown }).findMany = handler;
}

function patchMemberFindUnique(handler: (args: { where: Row; select?: Row }) => Promise<unknown>) {
  (prisma.member as unknown as { findUnique: unknown }).findUnique = handler;
}

function patchUserFindMany(handler: (args: { where: Row; select?: Row }) => Promise<unknown[]>) {
  (prisma.user as unknown as { findMany: unknown }).findMany = handler;
}

function memberRow(
  id: string,
  userId: string,
  metadata: string | null = null,
): { id: string; userId: string; user: { metadata: string | null } } {
  return { id, userId, user: { metadata } };
}

class TestAssignmentRequestService extends AssignmentRequestService {
  public responses: Array<{ responsibilityId: string; responseStatus: string }> = [];

  protected override async notifyResponse(
    _event: { id: string; title: string; linkedServiceId: string | null },
    responsibility: Record<string, unknown>,
    _assignee: Record<string, unknown>,
    responseStatus: "accepted" | "declined",
  ): Promise<void> {
    this.responses.push({
      responsibilityId: String(responsibility.id ?? ""),
      responseStatus,
    });
  }
}

function eventRow(overrides: Row = {}): Row {
  return {
    id: "event-1",
    title: "Sunday service",
    date: "2026-12-13",
    time: "10:00",
    deleted: false,
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    updatedAt: new Date("2026-12-01T10:00:00.000Z"),
    linkedService: null,
    linkedServiceId: null,
    responsibilities: [],
    ...overrides,
  };
}

describe("assignment status aggregation", () => {
  it("returns accepted when every member accepted", () => {
    assert.equal(
      aggregateAssignmentStatus([
        { type: "member", memberId: "m-1", responseStatus: "accepted" },
        { type: "member", memberId: "m-2", responseStatus: "accepted" },
      ]),
      "accepted",
    );
  });

  it("returns declined when any member declined", () => {
    assert.equal(
      aggregateAssignmentStatus([
        { type: "member", memberId: "m-1", responseStatus: "accepted" },
        { type: "member", memberId: "m-2", responseStatus: "declined" },
      ]),
      "declined",
    );
  });

  it("returns pending when a member has not responded", () => {
    assert.equal(
      aggregateAssignmentStatus([
        { type: "member", memberId: "m-1", responseStatus: "accepted" },
        { type: "member", memberId: "m-2" },
      ]),
      "pending",
    );
  });

  it("keeps the fallback for external-only assignments", () => {
    assert.equal(
      aggregateAssignmentStatus([{ type: "external", name: "Guest" }], "accepted"),
      "accepted",
    );
  });
});

describe("assignment response initialization", () => {
  it("auto-accepts when the member preference is enabled", async () => {
    patchMemberFindMany(async () => [
      memberRow(
        "m-1",
        "u-1",
        JSON.stringify({ automaticallyAcceptResponsibilityAssignments: true }),
      ),
      memberRow("m-2", "u-2", null),
      memberRow(
        "m-3",
        "u-3",
        JSON.stringify({ automaticallyAcceptResponsibilityAssignments: false }),
      ),
    ]);

    const result = (await initializeAssignees(
      [
        { type: "member", memberId: "m-1", notified: false },
        { type: "member", memberId: "m-2", notified: false },
        { type: "member", memberId: "m-3", notified: false },
      ],
      "org-1",
      "assigner-1",
    )) as Array<Record<string, unknown>>;

    assert.equal(result[0].responseStatus, "accepted");
    assert.equal(result[1].responseStatus, "pending");
    assert.equal(result[2].responseStatus, "pending");
    assert.equal(result[0].assignedByUserId, "assigner-1");
    assert.equal(typeof result[0].responseAt, "string");
    assert.equal(result[1].responseAt, undefined);
  });

  it("preserves an existing response state", async () => {
    patchMemberFindMany(async () => [memberRow("m-1", "u-1")]);

    const result = (await initializeAssignees(
      [{ type: "member", memberId: "m-1", responseStatus: "declined", responseAt: "earlier" }],
      "org-1",
      "assigner-1",
    )) as Array<Record<string, unknown>>;

    assert.equal(result[0].responseStatus, "declined");
    assert.equal(result[0].responseAt, "earlier");
    assert.equal(result[0].assignedByUserId, undefined);
  });

  it("carries a legacy accepted status into member responses", async () => {
    patchMemberFindMany(async () => [memberRow("m-1", "u-1")]);

    const result = (await initializeAssignees(
      [{ type: "member", memberId: "m-1" }],
      "org-1",
      "assigner-1",
      "accepted",
    )) as Array<Record<string, unknown>>;

    assert.equal(result[0].responseStatus, "accepted");
  });

  it("carries a legacy declined status into member responses", async () => {
    patchMemberFindMany(async () => [memberRow("m-1", "u-1")]);

    const result = (await initializeAssignees(
      [{ type: "member", memberId: "m-1" }],
      "org-1",
      "assigner-1",
      "declined",
    )) as Array<Record<string, unknown>>;

    assert.equal(result[0].responseStatus, "declined");
  });

  it("does not carry a declined status onto a new member of a tracked responsibility", async () => {
    patchMemberFindMany(async () => [memberRow("m-1", "u-1"), memberRow("m-2", "u-2")]);

    const result = await initializeAssignmentResponses(
      [
        {
          id: "resp-1",
          assignees: [
            { type: "member", memberId: "m-1", responseStatus: "declined", responseAt: "earlier" },
            { type: "member", memberId: "m-2" },
          ],
          status: "declined",
        },
      ],
      "org-1",
      "assigner-1",
    );

    const assignees = result[0].assignees as Array<Record<string, unknown>>;
    assert.equal(assignees[0].responseStatus, "declined");
    assert.equal(assignees[1].responseStatus, "pending");
    assert.equal(result[0].status, "declined");
  });

  it("derives responsibility status and keeps external-only status", async () => {
    patchMemberFindMany(async () => [memberRow("m-1", "u-1")]);

    const result = await initializeAssignmentResponses(
      [
        {
          id: "resp-1",
          assignees: [{ type: "member", memberId: "m-1" }],
          status: "pending",
        },
        {
          id: "resp-2",
          assignees: [{ type: "external", name: "Guest" }],
          status: "accepted",
        },
      ],
      "org-1",
      "assigner-1",
    );

    assert.equal(result[0].status, "pending");
    assert.equal(result[1].status, "accepted");
  });
});

describe("assignment response merging", () => {
  it("keeps responses and notification state for retained members", () => {
    const merged = mergeAssigneeResponseState(
      [
        { type: "member", memberId: "m-1", notified: false },
        { type: "member", memberId: "m-2", notified: false },
        { type: "external", name: "Guest", notified: false },
      ],
      [
        {
          type: "member",
          memberId: "m-1",
          notified: true,
          responseStatus: "accepted",
          responseAt: "earlier",
          assignedByUserId: "u-9",
        },
        { type: "member", memberId: "m-3", notified: true, responseStatus: "declined" },
      ],
    ) as Array<Record<string, unknown>>;

    assert.equal(merged[0].responseStatus, "accepted");
    assert.equal(merged[0].responseAt, "earlier");
    assert.equal(merged[0].assignedByUserId, "u-9");
    assert.equal(merged[0].notified, true);
    assert.equal(merged[1].responseStatus, undefined);
    assert.equal(merged[1].notified, false);
    assert.equal(merged[2].type, "external");
  });
});

function patchRequestNotificationLedger() {
  const rows = new Set<string>();
  const keyOf = (where: Row) => {
    const compound = where.eventId_responsibilityId_memberId as Row | undefined;
    if (compound) {
      return `${compound.eventId}:${compound.responsibilityId}:${compound.memberId}`;
    }
    return `${where.eventId}:${where.responsibilityId}:${where.memberId}`;
  };
  (prisma.assignmentRequestNotification as unknown as { findUnique: unknown }).findUnique = async ({
    where,
  }: {
    where: Row;
  }) => (rows.has(keyOf(where)) ? { id: "notification-1" } : null);
  (prisma.assignmentRequestNotification as unknown as { create: unknown }).create = async ({
    data,
  }: {
    data: { eventId: string; responsibilityId: string; memberId: string };
  }) => {
    rows.add(`${data.eventId}:${data.responsibilityId}:${data.memberId}`);
    return { id: "notification-1" };
  };
  (prisma.assignmentRequestNotification as unknown as { deleteMany: unknown }).deleteMany =
    async ({ where }: { where: Row }) => {
      rows.delete(keyOf(where));
      return { count: 1 };
    };
  return rows;
}

describe("assignment request notifications", () => {
  it("notifies only pending members, optionally limited to new assignees", async () => {
    let requestedIds: string[] = [];
    patchMemberFindMany(async ({ where }) => {
      requestedIds = (where.id as { in: string[] }).in;
      return [{ id: "m-3", userId: "u-3" }];
    });
    patchRequestNotificationLedger();
    const sent: Array<{ userId: string; description?: string; data?: Record<string, string> }> = [];

    await notifyPendingAssignees({
      organizationId: "org-1",
      eventId: "event-1",
      responsibilityId: "resp-1",
      assignees: [
        { type: "member", memberId: "m-1", responseStatus: "accepted" },
        { type: "member", memberId: "m-2", responseStatus: "pending" },
        { type: "member", memberId: "m-3", responseStatus: "pending" },
      ],
      responsibility: "Worship",
      eventTitle: "Sunday service",
      href: "/account/assignment-requests",
      onlyMemberIds: ["m-3"],
      notify: async (payload) => {
        sent.push(payload);
      },
    });

    assert.deepEqual(requestedIds, ["m-3"]);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].userId, "u-3");
    assert.deepEqual(sent[0].data, { eventId: "event-1", responsibilityId: "resp-1" });
    assert.match(sent[0].description ?? "", /Worship.*Sunday service/);
  });

  it("does not repeat a canonical request that was already claimed", async () => {
    patchMemberFindMany(async () => [{ id: "m-1", userId: "u-1" }]);
    patchRequestNotificationLedger();
    const sent: string[] = [];

    const input = {
      organizationId: "org-1",
      eventId: "event-1",
      responsibilityId: "resp-1",
      assignees: [{ type: "member", memberId: "m-1", responseStatus: "pending" }],
      responsibility: "Worship",
      eventTitle: "Sunday service",
      href: "/account/assignment-requests",
      notify: async (payload: { userId: string }) => {
        sent.push(payload.userId);
      },
    };

    const first = await notifyPendingAssignees(input);
    const second = await notifyPendingAssignees(input);

    assert.equal(sent.length, 1);
    assert.equal(first.requested.length, 1);
    assert.deepEqual(first.requested[0], {
      eventId: "event-1",
      responsibilityId: "resp-1",
      memberId: "m-1",
      userId: "u-1",
    });
    assert.equal(second.requested.length, 0);
    assert.deepEqual(second.alreadyRequested, [
      {
        eventId: "event-1",
        responsibilityId: "resp-1",
        memberId: "m-1",
        userId: "u-1",
      },
    ]);
  });

  it("releases the claim when delivery fails so a retry can resend", async () => {
    patchMemberFindMany(async () => [{ id: "m-1", userId: "u-1" }]);
    const rows = patchRequestNotificationLedger();
    let attempts = 0;

    const input = {
      organizationId: "org-1",
      eventId: "event-1",
      responsibilityId: "resp-1",
      assignees: [{ type: "member", memberId: "m-1", responseStatus: "pending" }],
      responsibility: "Worship",
      eventTitle: "Sunday service",
      href: "/account/assignment-requests",
      notify: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("push unavailable");
      },
    };

    const failed = await notifyPendingAssignees(input);
    assert.equal(failed.failed.length, 1);
    assert.equal(rows.size, 0);

    const retried = await notifyPendingAssignees(input);
    assert.equal(retried.requested.length, 1);
    assert.equal(attempts, 2);
  });

  it("does nothing when every member already responded", async () => {
    let queried = false;
    patchMemberFindMany(async () => {
      queried = true;
      return [];
    });
    const sent: unknown[] = [];

    await notifyPendingAssignees({
      organizationId: "org-1",
      assignees: [{ type: "member", memberId: "m-1", responseStatus: "accepted" }],
      responsibility: "Worship",
      eventTitle: "Sunday service",
      href: "/account/assignment-requests",
      notify: async (payload) => {
        sent.push(payload);
      },
    });

    assert.equal(queried, false);
    assert.equal(sent.length, 0);
  });
});

describe("manual assignment notification action", () => {
  class RecordingService extends AssignmentRequestService {
    public calls: Array<Parameters<typeof notifyPendingAssignees>[0]> = [];
    public sent: Array<{
      userId: string;
      type: string;
      description?: string;
      href?: string;
      data?: Record<string, string>;
    }> = [];

    protected override async deliverPendingAssignees(
      input: Parameters<typeof notifyPendingAssignees>[0],
    ) {
      this.calls.push(input);
      return notifyPendingAssignees({
        ...input,
        notify: async (payload) => {
          this.sent.push(payload);
        },
      });
    }
  }

  it("notifies only pending assignees with event and responsibility identity", async () => {
    const event = eventRow({
      responsibilities: [
        {
          id: "resp-1",
          definitionId: "def-1",
          assignees: [
            { type: "member", memberId: "m-1", responseStatus: "pending" },
            { type: "member", memberId: "m-2", responseStatus: "accepted" },
          ],
          status: "pending",
        },
        {
          id: "resp-2",
          definitionId: "def-2",
          assignees: [{ type: "member", memberId: "m-1", responseStatus: "pending" }],
          status: "pending",
        },
      ],
    });
    const db = {
      agendaEvent: { findFirst: async () => event },
      responsibilityDefinition: {
        findMany: async () => [
          { id: "def-1", label: "Worship" },
          { id: "def-2", label: "Sound" },
        ],
      },
    };
    patchMemberFindMany(async ({ where }) => {
      const ids = (where.id as { in: string[] }).in;
      return ids.map((id) => ({
        id,
        userId: `u-${id}`,
        user: { metadata: null },
      }));
    });
    patchRequestNotificationLedger();
    const service = new RecordingService(db as never, "org-1", { id: "u-1" } as never);

    const result = await service.notifyPending("event-1");

    assert.equal(result.requested, 2);
    assert.equal(result.failed.length, 0);
    assert.deepEqual(
      result.notifiedAssignments.map((entry) => entry.responsibilityId),
      ["resp-1", "resp-2"],
    );
    assert.equal(service.calls.length, 2);
    assert.equal(service.calls[0].eventId, "event-1");
    assert.equal(service.calls[0].responsibilityId, "resp-1");
    assert.equal(service.calls[1].responsibilityId, "resp-2");
    assert.deepEqual(
      service.sent.map((entry) => entry.data?.responsibilityId),
      ["resp-1", "resp-2"],
    );
    assert.ok(service.sent.every((entry) => entry.userId === "u-m-1"));
    assert.ok(
      service.sent.every(
        (entry) =>
          entry.type === "assignment.requested" &&
          entry.href === "/account/assignment-requests",
      ),
    );
  });

  it("skips auto-accepted members and reports already requested ones", async () => {
    const event = eventRow({
      responsibilities: [
        {
          id: "resp-1",
          definitionId: "def-1",
          assignees: [
            { type: "member", memberId: "m-1", responseStatus: "pending" },
            { type: "member", memberId: "m-2" },
          ],
          status: "pending",
        },
      ],
    });
    const db = {
      agendaEvent: { findFirst: async () => event },
      responsibilityDefinition: {
        findMany: async () => [{ id: "def-1", label: "Worship" }],
      },
    };
    patchMemberFindMany(async ({ where }) => {
      const ids = (where.id as { in: string[] }).in;
      return ids.map((id) => ({
        id,
        userId: `u-${id}`,
        user: {
          metadata:
            id === "m-2"
              ? JSON.stringify({ automaticallyAcceptResponsibilityAssignments: true })
              : null,
        },
      }));
    });
    const rows = patchRequestNotificationLedger();
    rows.add("event-1:resp-1:m-1");
    const service = new RecordingService(db as never, "org-1", { id: "u-1" } as never);

    const result = await service.notifyPending("event-1");

    assert.equal(result.requested, 0);
    assert.equal(result.alreadyRequested, 1);
    assert.equal(service.sent.length, 0);
    const callAssignees = service.calls[0].assignees as Array<Record<string, unknown>>;
    assert.deepEqual(callAssignees[0], {
      type: "member",
      memberId: "m-1",
      responseStatus: "pending",
    });
    assert.equal(callAssignees[1].memberId, "m-2");
    assert.equal(callAssignees[1].responseStatus, "accepted");
  });

  it("skips responsibilities without a stable id", async () => {
    const event = eventRow({
      responsibilities: [
        {
          definitionId: "def-1",
          assignees: [{ type: "member", memberId: "m-1", responseStatus: "pending" }],
          status: "pending",
        },
      ],
    });
    const db = {
      agendaEvent: { findFirst: async () => event },
      responsibilityDefinition: {
        findMany: async () => [{ id: "def-1", label: "Worship" }],
      },
    };
    patchMemberFindMany(async () => []);
    patchRequestNotificationLedger();
    const service = new RecordingService(db as never, "org-1", { id: "u-1" } as never);

    const result = await service.notifyPending("event-1");

    assert.equal(result.requested, 0);
    assert.equal(result.failed.length, 1);
    assert.match(result.failed[0].error, /stable id/);
    assert.equal(service.calls.length, 0);
  });
});

describe("assignment request inbox", () => {
  it("returns only the current member's assignments with labels and assigner names", async () => {
    patchMemberFindUnique(async () => ({ id: "m-1" }));
    patchUserFindMany(async () => [{ id: "u-9", name: "Planner" }]);

    const db = {
      agendaEvent: {
        findMany: async () => [
          eventRow({
            responsibilities: [
              {
                id: "resp-1",
                definitionId: "def-1",
                assignees: [
                  {
                    type: "member",
                    memberId: "m-1",
                    responseStatus: "pending",
                    assignedByUserId: "u-9",
                  },
                  { type: "member", memberId: "m-2", responseStatus: "pending" },
                ],
                status: "pending",
              },
            ],
          }),
          eventRow({
            id: "event-2",
            responsibilities: [
              {
                id: "resp-2",
                definitionId: "def-2",
                assignees: [{ type: "member", memberId: "m-2" }],
                status: "pending",
              },
            ],
          }),
        ],
      },
      responsibilityDefinition: {
        findMany: async () => [
          { id: "def-1", label: "Worship" },
          { id: "def-2", label: "Preaching" },
        ],
      },
    };

    const service = new TestAssignmentRequestService(db as never, "org-1", {
      id: "u-1",
    } as never);
    const rows = await service.list();

    assert.equal(rows.length, 1);
    assert.equal(rows[0].eventId, "event-1");
    assert.equal(rows[0].responsibilityName, "Worship");
    assert.equal(rows[0].assignedByName, "Planner");
    assert.equal(rows[0].responseStatus, "pending");
  });
});

describe("responding to an assignment", () => {
  let ledgerDeletes: Array<Row> = [];

  beforeEach(() => {
    ledgerDeletes = [];
    (prisma.assignmentRequestNotification as unknown as { deleteMany: unknown }).deleteMany =
      async ({ where }: { where: Row }) => {
        ledgerDeletes.push(where);
        return { count: 0 };
      };
  });

  function respondDb(event: Row, updateCount = 1) {
    let calls = 0;
    let updatedResponsibilities: unknown = null;
    return {
      db: {
        agendaEvent: {
          findFirst: async ({ where }: { where: Row }) =>
            event.id === where.id && event.deleted !== true ? event : null,
          updateMany: async ({ where, data }: { where: Row; data: Row }) => {
            calls += 1;
            if (where.updatedAt !== event.updatedAt) return { count: 0 };
            updatedResponsibilities = data.responsibilities;
            return { count: updateCount };
          },
        },
        responsibilityDefinition: { findFirst: async () => null },
      },
      calls: () => calls,
      responsibilities: () => updatedResponsibilities,
    };
  }

  it("accepts an assignment and updates the aggregate status", async () => {
    patchMemberFindUnique(async () => ({ id: "m-1" }));
    const event = eventRow({
      responsibilities: [
        {
          id: "resp-1",
          definitionId: "def-1",
          assignees: [{ type: "member", memberId: "m-1", responseStatus: "pending" }],
          status: "pending",
        },
      ],
    });
    const fake = respondDb(event);
    const service = new TestAssignmentRequestService(fake.db as never, "org-1", {
      id: "u-1",
    } as never);

    const result = await service.respond("event-1", "resp-1", "accepted");

    assert.deepEqual(result, {
      eventId: "event-1",
      responsibilityId: "resp-1",
      responseStatus: "accepted",
    });
    assert.equal(fake.calls(), 1);
    const responsibilities = fake.responsibilities() as Array<Record<string, unknown>>;
    assert.equal(responsibilities[0].status, "accepted");
    assert.deepEqual(service.responses, [
      { responsibilityId: "resp-1", responseStatus: "accepted" },
    ]);
    assert.deepEqual(ledgerDeletes, [
      { eventId: "event-1", responsibilityId: "resp-1", memberId: "m-1" },
    ]);
  });

  it("is idempotent after the member already responded", async () => {
    patchMemberFindUnique(async () => ({ id: "m-1" }));
    const event = eventRow({
      responsibilities: [
        {
          id: "resp-1",
          definitionId: "def-1",
          assignees: [{ type: "member", memberId: "m-1", responseStatus: "declined" }],
          status: "declined",
        },
      ],
    });
    const fake = respondDb(event);
    const service = new TestAssignmentRequestService(fake.db as never, "org-1", {
      id: "u-1",
    } as never);

    const result = await service.respond("event-1", "resp-1", "accepted");

    assert.equal(result.responseStatus, "declined");
    assert.equal(fake.calls(), 0);
    assert.equal(service.responses.length, 0);
  });

  it("rejects a member who is not assigned", async () => {
    patchMemberFindUnique(async () => ({ id: "m-2" }));
    const event = eventRow({
      responsibilities: [
        {
          id: "resp-1",
          definitionId: "def-1",
          assignees: [{ type: "member", memberId: "m-1", responseStatus: "pending" }],
          status: "pending",
        },
      ],
    });
    const fake = respondDb(event);
    const service = new TestAssignmentRequestService(fake.db as never, "org-1", {
      id: "u-1",
    } as never);

    await assert.rejects(service.respond("event-1", "resp-1", "accepted"), {
      code: "FORBIDDEN",
    });
  });

  it("rejects a stale write", async () => {
    patchMemberFindUnique(async () => ({ id: "m-1" }));
    const event = eventRow({
      responsibilities: [
        {
          id: "resp-1",
          definitionId: "def-1",
          assignees: [{ type: "member", memberId: "m-1", responseStatus: "pending" }],
          status: "pending",
        },
      ],
    });
    const fake = respondDb(event, 0);
    const service = new TestAssignmentRequestService(fake.db as never, "org-1", {
      id: "u-1",
    } as never);

    await assert.rejects(service.respond("event-1", "resp-1", "accepted"), {
      code: "CONFLICT",
    });
  });
});
