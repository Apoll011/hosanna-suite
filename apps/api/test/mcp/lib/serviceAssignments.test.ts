// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { McpToolError } from "../../../src/mcp/lib/toolErrors.js";
import {
  assignServiceElement,
  reorderServiceElements,
  unassignServiceElement,
} from "../../../src/mcp/lib/serviceAssignments.js";
import {
  getNotificationStatus,
  retryNotificationDispatch,
} from "../../../src/mcp/lib/notifications.js";
import { createMockDb, makeCtx, memberRow } from "../helpers/mockDb.js";

const SERVICE_ID = "svc-33333333-3333-4333-8333-333333333333";

function serviceFixture() {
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
    service: [
      {
        id: SERVICE_ID,
        orgId: "org-1",
        name: "Culto de Natal",
        date: new Date("2026-12-20T00:00:00.000Z"),
        deleted: false,
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        elements: [
          { id: "el-welcome", type: "welcome", position: 0, title: "Boas-vindas", duration: 300 },
          { id: "el-reading", type: "scripture", position: 1, title: "Leitura", duration: 300 },
          {
            id: "el-music",
            type: "song",
            position: 2,
            title: "Cântico",
            songId: "song-1",
            duration: 240,
          },
        ],
      },
    ],
  });
}

function updatedAt(db: ReturnType<typeof createMockDb>) {
  return db.__state.service[0]!.updatedAt.toISOString();
}

function mockFetch(handler: (body: Record<string, unknown>) => Response) {
  const calls: Array<Record<string, unknown>> = [];
  mock.method(globalThis, "fetch", async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    calls.push(body);
    return handler(body);
  });
  return calls;
}

function deliverySuccess() {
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
}

afterEach(() => {
  mock.restoreAll();
});

describe("service element assignments", () => {
  it("assigns linked members and external names, verifies saved state, and defaults notification to not_requested", async () => {
    const db = serviceFixture();
    const ctx = makeCtx(db);
    const result = await assignServiceElement(ctx, {
      serviceId: SERVICE_ID,
      elementId: "el-welcome",
      updatedAt: updatedAt(db),
      memberIds: ["mem-1"],
      externalNames: ["Pastor Visitante", "pastor visitante"],
      role: "welcome",
    });
    assert.equal(result.assigned, true);
    assert.equal(result.saved, true);
    assert.equal(result.totalAssignees, 2);
    assert.equal(result.notification.status, "not_requested");
    assert.deepEqual(
      result.addedAssignees.map((a) => ({ type: a.type, memberId: a.memberId, name: a.name })),
      [
        { type: "member", memberId: "mem-1", name: "Ana" },
        { type: "external", memberId: undefined, name: "Pastor Visitante" },
      ],
    );
    const stored = db.__state.service[0]!.elements[0];
    assert.equal(stored.assignees.length, 2);
    assert.equal(stored.assignees[0].notified, false);
  });

  it("rejects duplicate linked members and duplicate normalized external names", async () => {
    const db = serviceFixture();
    const ctx = makeCtx(db);
    await assignServiceElement(ctx, {
      serviceId: SERVICE_ID,
      elementId: "el-welcome",
      updatedAt: updatedAt(db),
      memberIds: ["mem-1"],
      externalNames: ["João Silva"],
    });

    await assert.rejects(
      () =>
        assignServiceElement(ctx, {
          serviceId: SERVICE_ID,
          elementId: "el-welcome",
          updatedAt: updatedAt(db),
          memberIds: ["mem-1"],
        }),
      (error: unknown) =>
        error instanceof McpToolError &&
        error.canonicalCode === "DUPLICATE_ASSIGNMENT" &&
        (error.details as { duplicateKind?: string }).duplicateKind === "member",
    );

    await assert.rejects(
      () =>
        assignServiceElement(ctx, {
          serviceId: SERVICE_ID,
          elementId: "el-welcome",
          updatedAt: updatedAt(db),
          externalNames: ["Joao Silva"],
        }),
      (error: unknown) =>
        error instanceof McpToolError &&
        error.canonicalCode === "DUPLICATE_ASSIGNMENT" &&
        (error.details as { duplicateKind?: string }).duplicateKind === "external",
    );
  });

  it("rejects foreign members and stale updatedAt without overwriting", async () => {
    const db = serviceFixture();
    const ctx = makeCtx(db);
    const before = updatedAt(db);
    await assignServiceElement(ctx, {
      serviceId: SERVICE_ID,
      elementId: "el-reading",
      updatedAt: before,
      memberIds: ["mem-2"],
    });
    assert.notEqual(updatedAt(db), before);

    await assert.rejects(
      () =>
        assignServiceElement(ctx, {
          serviceId: SERVICE_ID,
          elementId: "el-reading",
          updatedAt: before,
          memberIds: ["mem-1"],
        }),
      (error: unknown) => {
        assert.ok(error instanceof McpToolError);
        assert.equal(error.canonicalCode, "CONCURRENT_MODIFICATION");
        assert.equal(error.retryable, true);
        assert.equal((error.current as { id?: string })?.id, SERVICE_ID);
        return true;
      },
    );
    assert.equal(db.__state.service[0]!.elements[1].assignees.length, 1);

    await assert.rejects(
      () =>
        assignServiceElement(ctx, {
          serviceId: SERVICE_ID,
          elementId: "el-reading",
          updatedAt: updatedAt(db),
          memberIds: ["mem-foreign"],
        }),
      (error: unknown) =>
        error instanceof McpToolError && error.canonicalCode === "MEMBER_NOT_IN_ORGANISATION",
    );
  });

  it("unassigns one assignee without removing the others", async () => {
    const db = serviceFixture();
    const ctx = makeCtx(db);
    await assignServiceElement(ctx, {
      serviceId: SERVICE_ID,
      elementId: "el-welcome",
      updatedAt: updatedAt(db),
      memberIds: ["mem-1", "mem-2"],
      externalNames: ["Guest"],
    });
    const removed = await unassignServiceElement(ctx, {
      serviceId: SERVICE_ID,
      elementId: "el-welcome",
      updatedAt: updatedAt(db),
      memberId: "mem-1",
    });
    assert.equal(removed.removed, true);
    assert.equal(removed.totalAssignees, 2);
    assert.equal(removed.removedAssignee.memberId, "mem-1");
    const remaining = db.__state.service[0]!.elements[0].assignees;
    assert.deepEqual(
      remaining.map((a: any) => a.memberId ?? a.name),
      ["mem-2", "Guest"],
    );

    const removedGuest = await unassignServiceElement(ctx, {
      serviceId: SERVICE_ID,
      elementId: "el-welcome",
      updatedAt: updatedAt(db),
      externalName: " guest ",
    });
    assert.equal(removedGuest.removedAssignee.name, "Guest");

    await assert.rejects(
      () =>
        unassignServiceElement(ctx, {
          serviceId: SERVICE_ID,
          elementId: "el-welcome",
          updatedAt: updatedAt(db),
          memberId: "mem-1",
        }),
      (error: unknown) => error instanceof McpToolError && error.canonicalCode === "NOT_FOUND",
    );
  });

  it("reorders elements atomically and validates the id set", async () => {
    const db = serviceFixture();
    const ctx = makeCtx(db);
    await assert.rejects(
      () =>
        reorderServiceElements(ctx, {
          serviceId: SERVICE_ID,
          updatedAt: updatedAt(db),
          elementIds: ["el-welcome", "el-welcome"],
        }),
      (error: unknown) => error instanceof McpToolError && error.canonicalCode === "INVALID_INPUT",
    );
    const reordered = await reorderServiceElements(ctx, {
      serviceId: SERVICE_ID,
      updatedAt: updatedAt(db),
      elementIds: ["el-music", "el-welcome", "el-reading"],
    });
    assert.deepEqual(reordered.order, ["el-music", "el-welcome", "el-reading"]);
    assert.equal(reordered.saved, true);
    assert.deepEqual(
      reordered.service.elements.map((element: any) => [element.id, element.position]),
      [
        ["el-music", 0],
        ["el-welcome", 1],
        ["el-reading", 2],
      ],
    );
  });

  it("notifies linked members only after save and reports delivery separately", async () => {
    const db = serviceFixture();
    const ctx = makeCtx(db);
    const calls = mockFetch((body) => deliverySuccess());
    const result = await assignServiceElement(ctx, {
      serviceId: SERVICE_ID,
      elementId: "el-reading",
      updatedAt: updatedAt(db),
      memberIds: ["mem-1"],
      externalNames: ["Guest"],
      notify: true,
      notificationIdempotencyKey: "svc-notify-1",
    });
    assert.equal(result.saved, true);
    assert.equal(result.notification.status, "sent");
    assert.equal((result.notification as any).dispatchSaved, true);
    assert.equal((result.notification as any).alreadyDispatched, false);
    assert.match((result.notification as any).dispatchId, /[0-9a-f-]{36}/);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.userId, "user-1");
    const assignees = db.__state.service[0]!.elements[1].assignees;
    assert.equal(assignees[0].notified, true);
    assert.equal(assignees[1].notified, false);

    const status = await getNotificationStatus(ctx, { idempotencyKey: "svc-notify-1" });
    assert.equal(status.notification.status, "sent");
    assert.equal(status.dispatch.targetType, "serviceElement");
  });

  it("does not pretend to notify external-only assignees", async () => {
    const db = serviceFixture();
    const ctx = makeCtx(db);
    const calls = mockFetch(() => deliverySuccess());
    const result = await assignServiceElement(ctx, {
      serviceId: SERVICE_ID,
      elementId: "el-welcome",
      updatedAt: updatedAt(db),
      externalNames: ["Guest Speaker"],
      notify: true,
    });
    assert.equal(result.saved, true);
    assert.equal(result.notification.status, "not_requested");
    assert.equal((result.notification as any).reason, "no_linked_members");
    assert.equal(calls.length, 0);
    assert.equal(db.__state.notificationDispatch.length, 0);
  });

  it("keeps the assignment saved when notification fails, reports failed, and allows retry", async () => {
    const db = serviceFixture();
    const ctx = makeCtx(db);
    let fail = true;
    mockFetch((body) => {
      if (fail) {
        return new Response(JSON.stringify({ error: "delivery down" }), {
          status: 500,
          headers: { "content-type": "application/json" },
        });
      }
      return deliverySuccess();
    });
    const result = await assignServiceElement(ctx, {
      serviceId: SERVICE_ID,
      elementId: "el-welcome",
      updatedAt: updatedAt(db),
      memberIds: ["mem-2"],
      notify: true,
      notificationIdempotencyKey: "svc-failed-1",
    });
    assert.equal(result.saved, true);
    assert.equal(result.notification.status, "failed");
    assert.equal((result.notification as any).dispatchSaved, true);
    assert.equal(db.__state.service[0]!.elements[0].assignees[0].notified, false);
    const status = await getNotificationStatus(ctx, { idempotencyKey: "svc-failed-1" });
    assert.equal(status.notification.status, "failed");
    assert.equal(status.notification.deliveryConfirmed, false);

    fail = false;
    const retried = await retryNotificationDispatch(ctx, { idempotencyKey: "svc-failed-1" });
    assert.equal(retried.notification.status, "sent");
    assert.equal(db.__state.service[0]!.elements[0].assignees[0].notified, true);
  });
});
