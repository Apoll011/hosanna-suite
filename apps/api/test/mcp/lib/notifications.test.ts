// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { McpToolError } from "../../../src/mcp/lib/toolErrors.js";
import {
  getNotificationStatus,
  listNotificationDispatches,
  retryNotificationDispatch,
  sendAgendaNotification,
} from "../../../src/mcp/lib/notifications.js";
import { createMockDb, eventRow, makeCtx, memberRow } from "../helpers/mockDb.js";

const EVT = "evt-22222222-2222-4222-8222-222222222222";

function agendaFixture() {
  return createMockDb({
    organizations: [
      {
        id: "org-1",
        name: "Test Church",
        slug: "test",
        metadata: JSON.stringify({ settings: { general: { timezone: "Europe/Lisbon" } } }),
      },
    ],
    members: [
      memberRow({ id: "mem-1", userId: "user-1", name: "Ana" }),
      memberRow({ id: "mem-2", userId: "user-2", name: "Bruno" }),
    ],
    agendaEvent: [
      eventRow({
        id: EVT,
        responsibilities: [
          {
            id: "resp-1",
            definitionId: "def-1",
            assignees: [
              { id: "a1", type: "member", memberId: "mem-1", name: "Ana", notified: false },
              { id: "a2", type: "member", memberId: "mem-2", name: "Bruno", notified: false },
            ],
          },
        ],
      }),
    ],
    responsibilityDefinition: [
      {
        id: "def-1",
        orgId: "org-1",
        label: "Worship leader",
        strategy: "manual",
        archivedAt: null,
        teamIds: null,
        memberIds: null,
        incompatibleDefinitionIds: [],
      },
    ],
  });
}

function mockFetch(decide: (body: Record<string, unknown>) => Response) {
  const calls: Array<Record<string, unknown>> = [];
  mock.method(globalThis, "fetch", async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    calls.push(body);
    return decide(body);
  });
  return calls;
}

function success(userId: string) {
  return new Response(
    JSON.stringify({
      ok: true,
      recipientCount: 1,
      inbox: { created: 1 },
      push: { sent: userId === "user-2" ? 0 : 1, invalidTokensPruned: 0 },
      email: { sent: 0, failed: 0 },
    }),
    { status: 201, headers: { "content-type": "application/json" } },
  );
}

afterEach(() => {
  mock.restoreAll();
});

describe("agenda notification dispatch", () => {
  it("dispatches through the platform pipeline, records delivery, and marks assignees notified", async () => {
    const db = agendaFixture();
    const ctx = makeCtx(db);
    const calls = mockFetch((body) => success(String(body.userId)));

    const result = await sendAgendaNotification(ctx, {
      eventId: EVT,
      definitionId: "def-1",
      idempotencyKey: "idem-success",
    });

    assert.equal(result.idempotent, false);
    assert.equal(result.notification.status, "sent");
    assert.equal(result.notification.alreadyDispatched, false);
    assert.deepEqual(result.notification.deliveredMemberIds, ["mem-1", "mem-2"]);
    assert.deepEqual(result.notification.failedMemberIds, []);
    assert.equal(result.dispatch.summary.delivered, true);
    assert.equal(result.dispatch.attempts, 1);
    assert.equal(calls.length, 2);
    assert.equal(calls[0]!.userId, "user-1");
    assert.equal(calls[0]!.type, "assignment_created");
    assert.match(String(calls[0]!.title), /New assignment: Worship leader/);
    assert.equal(db.__state.notificationDispatch.length, 1);
    const stored = db.__state.notificationDispatch[0]!;
    assert.equal(stored.orgId, "org-1");
    assert.equal(stored.idempotencyKey, "idem-success");
    assert.equal(stored.status, "sent");
    const assignees = (db.__state.agendaEvent[0]!.responsibilities as any[])[0].assignees;
    assert.equal(
      assignees.every((a: any) => a.notified === true),
      true,
    );
  });

  it("deduplicates retries by idempotencyKey without resending", async () => {
    const db = agendaFixture();
    const ctx = makeCtx(db);
    const calls = mockFetch((body) => success(String(body.userId)));

    const first = await sendAgendaNotification(ctx, {
      eventId: EVT,
      idempotencyKey: "idem-dedupe",
    });
    const second = await sendAgendaNotification(ctx, {
      eventId: EVT,
      idempotencyKey: "idem-dedupe",
    });

    assert.equal(first.notification.status, "sent");
    assert.equal(second.idempotent, true);
    assert.equal(second.notification.alreadyDispatched, true);
    assert.equal(second.dispatch.id, first.dispatch.id);
    assert.equal(calls.length, 2);
    assert.equal(db.__state.notificationDispatch.length, 1);
  });

  it("reports partial failure accurately and retries only undelivered recipients", async () => {
    const db = agendaFixture();
    const ctx = makeCtx(db);
    let failBruno = true;
    const calls = mockFetch((body) => {
      if (body.userId === "user-2" && failBruno) {
        return new Response(JSON.stringify({ error: "push/email unavailable" }), {
          status: 500,
          headers: { "content-type": "application/json" },
        });
      }
      return success(String(body.userId));
    });

    const first = await sendAgendaNotification(ctx, {
      eventId: EVT,
      idempotencyKey: "idem-retry",
    });
    assert.equal(first.notification.status, "partial");
    assert.deepEqual(first.notification.deliveredMemberIds, ["mem-1"]);
    assert.deepEqual(first.notification.failedMemberIds, ["mem-2"]);
    assert.equal(first.dispatch.summary.delivered, false);
    assert.equal(first.dispatch.recipients[1]!.status, "failed");
    assert.match(first.dispatch.recipients[1]!.error ?? "", /500/);
    let assignees = (db.__state.agendaEvent[0]!.responsibilities as any[])[0].assignees;
    assert.equal(assignees[0].notified, true);
    assert.equal(assignees[1].notified, false);

    const statusBefore = await getNotificationStatus(ctx, { idempotencyKey: "idem-retry" });
    assert.equal(statusBefore.notification.status, "partial");
    assert.equal(statusBefore.notification.deliveryConfirmed, false);
    assert.deepEqual(statusBefore.notification.failedMemberIds, ["mem-2"]);

    failBruno = false;
    const retried = await retryNotificationDispatch(ctx, { idempotencyKey: "idem-retry" });
    assert.equal(retried.retried, true);
    assert.equal(retried.notification.status, "sent");
    assert.deepEqual(retried.notification.deliveredMemberIds, ["mem-1", "mem-2"]);
    assert.equal(calls.length, 3);
    assert.deepEqual(
      calls.slice(2).map((call) => call.userId),
      ["user-2"],
    );
    assert.equal(retried.dispatch.attempts, 2);

    assignees = (db.__state.agendaEvent[0]!.responsibilities as any[])[0].assignees;
    assert.equal(assignees[0].notified, true);
    assert.equal(assignees[1].notified, true);

    const retryAgain = await retryNotificationDispatch(ctx, { idempotencyKey: "idem-retry" });
    assert.equal(retryAgain.retried, false);
    assert.equal(retryAgain.alreadyDelivered, true);
    assert.equal(calls.length, 3);
  });

  it("marks the dispatch failed when no recipient receives any channel", async () => {
    const db = agendaFixture();
    const ctx = makeCtx(db);
    mockFetch(
      () =>
        new Response(
          JSON.stringify({
            ok: true,
            recipientCount: 1,
            inbox: { created: 0 },
            push: { sent: 0, invalidTokensPruned: 0 },
            email: { sent: 0, failed: 0 },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
    );
    const result = await sendAgendaNotification(ctx, { eventId: EVT });
    assert.equal(result.notification.status, "failed");
    assert.equal(result.notification.deliveredMemberIds.length, 0);
    assert.match(result.dispatch.lastError ?? "", /No notification channel/);
    assert.equal(result.eventSync.updated, false);
    const assignees = (db.__state.agendaEvent[0]!.responsibilities as any[])[0].assignees;
    assert.equal(
      assignees.every((a: any) => a.notified === false),
      true,
    );
  });

  it("lists dispatches and rejects unknown status lookups", async () => {
    const db = agendaFixture();
    const ctx = makeCtx(db);
    mockFetch((body) => success(String(body.userId)));
    await sendAgendaNotification(ctx, { eventId: EVT, idempotencyKey: "idem-list" });
    const listed = await listNotificationDispatches(ctx, { eventId: EVT });
    assert.equal(listed.count, 1);
    assert.equal(listed.dispatches[0]!.idempotencyKey, "idem-list");
    assert.match(listed.note, /Assignment saved|assignment saved/i);

    await assert.rejects(
      () => getNotificationStatus(ctx, { idempotencyKey: "missing-key" }),
      (error: unknown) => error instanceof McpToolError && error.canonicalCode === "NOT_FOUND",
    );
  });

  it("validates explicit recipient assignment and never notifies unassigned members", async () => {
    const db = createMockDb({
      members: [
        memberRow({ id: "mem-1", userId: "user-1", name: "Ana" }),
        memberRow({ id: "mem-3", userId: "user-3", name: "Carla" }),
      ],
      agendaEvent: [
        eventRow({
          id: EVT,
          responsibilities: [
            {
              definitionId: "def-1",
              assignees: [{ type: "member", memberId: "mem-1", notified: false }],
            },
          ],
        }),
      ],
      responsibilityDefinition: [
        { id: "def-1", orgId: "org-1", label: "Welcome", archivedAt: null },
      ],
    });
    const ctx = makeCtx(db);
    const calls = mockFetch((body) => success(String(body.userId)));
    await assert.rejects(
      () => sendAgendaNotification(ctx, { eventId: EVT, memberIds: ["mem-3"] }),
      (error: unknown) => error instanceof McpToolError && error.canonicalCode === "INVALID_INPUT",
    );
    assert.equal(calls.length, 0);

    await assert.rejects(
      () => sendAgendaNotification(ctx, { eventId: EVT, memberIds: ["mem-foreign"] }),
      (error: unknown) =>
        error instanceof McpToolError && error.canonicalCode === "MEMBER_NOT_IN_ORGANISATION",
    );

    const removal = await sendAgendaNotification(ctx, {
      eventId: EVT,
      memberIds: ["mem-3"],
      kind: "removal",
    });
    assert.equal(removal.notification.status, "sent");
    assert.equal(calls.length, 1);
    assert.match(String(calls[0]!.title), /Assignment removed/);
  });
});
