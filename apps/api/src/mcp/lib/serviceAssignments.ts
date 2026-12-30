// SPDX-License-Identifier: AGPL-3.0-only
import { randomUUID } from "node:crypto";
import type { McpContext } from "../context.js";
import { can } from "../../middleware/auth.js";
import { syncCache } from "../../services/syncCache.service.js";
import { assertIdentifier, normalizeComparableName, resolveOrgMembers } from "./identifiers.js";
import { sendServiceElementNotification, type NotificationKind } from "./notifications.js";
import { McpToolError } from "./toolErrors.js";

export type ElementAssignee = {
  id: string;
  type: "member" | "external";
  memberId?: string;
  name: string;
  role?: string;
  status: "pending" | "accepted" | "declined";
  notified: boolean;
};

type ServiceRow = {
  id: string;
  name: string;
  date: Date | string;
  elements: unknown;
  updatedAt: Date;
  deleted?: boolean;
};

function normalizeElementAssignees(raw: unknown): ElementAssignee[] {
  if (!Array.isArray(raw)) return [];
  const out: ElementAssignee[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    const memberId =
      typeof row.memberId === "string" && row.memberId.trim() ? row.memberId.trim() : undefined;
    const name = typeof row.name === "string" ? row.name.trim() : "";
    if (!memberId && !name) continue;
    const status = row.status === "accepted" || row.status === "declined" ? row.status : "pending";
    out.push({
      id: typeof row.id === "string" && row.id.trim() ? row.id.trim() : randomUUID(),
      type: memberId ? "member" : "external",
      ...(memberId ? { memberId } : {}),
      name: name || memberId!,
      ...(typeof row.role === "string" && row.role.trim() ? { role: row.role.trim() } : {}),
      status,
      notified: row.notified === true,
    });
  }
  return out;
}

function normalizeExternalNames(names: string[] | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names ?? []) {
    const trimmed = raw.trim().replace(/\s+/g, " ");
    if (!trimmed) continue;
    const key = normalizeComparableName(trimmed);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

function elementList(raw: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (entry): entry is Record<string, unknown> =>
      Boolean(entry) && typeof entry === "object" && !Array.isArray(entry),
  );
}

function sortElements(elements: Array<Record<string, unknown>>) {
  return [...elements].sort((a, b) => {
    const aPos = typeof a.position === "number" ? a.position : Number.MAX_SAFE_INTEGER;
    const bPos = typeof b.position === "number" ? b.position : Number.MAX_SAFE_INTEGER;
    return aPos - bPos;
  });
}

function serializeService(row: ServiceRow) {
  return {
    id: row.id,
    name: row.name,
    date:
      row.date instanceof Date
        ? row.date.toISOString().slice(0, 10)
        : String(row.date).slice(0, 10),
    elements: sortElements(elementList(row.elements)),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function assertCanNotify(ctx: McpContext) {
  if (can(ctx.user, "notification.sent")) return;
  throw new McpToolError("PERMISSION_DENIED", "Missing permission: notification.sent", {
    entity: "notification",
    field: "notify",
    suggestedAction:
      "Ask an organization admin for notification.sent, or call the tool with notify=false and notify separately.",
  });
}

async function loadServiceForUpdate(ctx: McpContext, serviceId: string, updatedAt: string) {
  assertIdentifier(serviceId, "service", "serviceId");
  const parsedUpdatedAt = new Date(updatedAt);
  if (Number.isNaN(parsedUpdatedAt.getTime())) {
    throw new McpToolError("INVALID_INPUT", "updatedAt must be a valid ISO timestamp.", {
      entity: "service",
      identifier: serviceId,
      field: "updatedAt",
      details: { value: updatedAt },
    });
  }
  const service = (await ctx.db.service.findFirst({
    where: { id: serviceId },
  })) as ServiceRow | null;
  if (!service) {
    throw new McpToolError("NOT_FOUND", "Service not found in this organization.", {
      entity: "service",
      identifier: serviceId,
      field: "serviceId",
      suggestedAction: "Call services_search and use an existing service id.",
    });
  }
  if (service.deleted) {
    throw new McpToolError("TRASHED", "Service is in the trash.", {
      entity: "service",
      identifier: serviceId,
      field: "serviceId",
      suggestedAction: "Call services_restore or pass includeTrashed=true on services_get.",
    });
  }
  if (service.updatedAt.getTime() !== parsedUpdatedAt.getTime()) {
    throw new McpToolError(
      "CONCURRENT_MODIFICATION",
      "Service was modified elsewhere; refresh and retry with current updatedAt.",
      {
        entity: "service",
        identifier: serviceId,
        field: "updatedAt",
        retryable: true,
        current: serializeService(service),
        suggestedAction:
          "Call services_get, re-apply the intended change, and retry with the fresh updatedAt.",
      },
    );
  }
  return service;
}

async function updateServiceElementsCas(
  ctx: McpContext,
  current: ServiceRow,
  elements: Array<Record<string, unknown>>,
) {
  const updateMany = (
    ctx.db.service as unknown as {
      updateMany?: (args: Record<string, unknown>) => Promise<{ count: number }>;
    }
  ).updateMany;
  if (typeof updateMany === "function") {
    const result = await updateMany({
      where: { id: current.id, deleted: false, updatedAt: current.updatedAt },
      data: { elements },
    });
    if (result.count === 0) {
      const latest = (await ctx.db.service.findFirst({
        where: { id: current.id },
      })) as ServiceRow | null;
      throw new McpToolError(
        "CONCURRENT_MODIFICATION",
        "Service changed after it was read. Reload and retry with the current updatedAt.",
        {
          entity: "service",
          identifier: current.id,
          field: "updatedAt",
          retryable: true,
          current: latest ? serializeService(latest) : undefined,
          suggestedAction: "Call services_get and retry with the fresh updatedAt.",
        },
      );
    }
  } else {
    await ctx.db.service.update({
      where: { id: current.id },
      data: { elements },
    });
  }
  const saved = (await ctx.db.service.findFirst({
    where: { id: current.id },
  })) as ServiceRow | null;
  if (!saved) {
    throw new McpToolError("NOT_FOUND", "Service not found after update.", {
      entity: "service",
      identifier: current.id,
      field: "serviceId",
    });
  }
  await syncCache.invalidate(ctx.orgId, "services");
  return saved;
}

function findElement(
  elements: Array<Record<string, unknown>>,
  elementId: string,
): { index: number; element: Record<string, unknown> } {
  assertIdentifier(elementId, "serviceElement", "elementId");
  const index = elements.findIndex((element) => element.id === elementId);
  if (index < 0) {
    throw new McpToolError("NOT_FOUND", "Service element not found on this service.", {
      entity: "serviceElement",
      identifier: elementId,
      field: "elementId",
      suggestedAction: "Call services_get and use an existing element id.",
    });
  }
  return { index, element: elements[index]! };
}

function duplicateError(
  kind: "member" | "external",
  value: string,
  elementId: string,
): McpToolError {
  return new McpToolError(
    "DUPLICATE_ASSIGNMENT",
    "Assignee is already assigned to this service element.",
    {
      entity: "serviceElement",
      identifier: elementId,
      field: kind === "member" ? "memberIds" : "externalNames",
      details: { elementId, duplicate: value, duplicateKind: kind },
      suggestedAction: "Use services_element_unassign first or choose a different assignee.",
    },
  );
}

function notificationOutcome(result: {
  notification: {
    status: string;
    dispatchSaved: boolean;
    alreadyDispatched: boolean;
    dispatchId: string;
    idempotencyKey: string;
    deliveredMemberIds: string[];
    failedMemberIds: string[];
  };
  eventSync: unknown;
  idempotent: boolean;
}) {
  return {
    status: result.notification.status,
    dispatchSaved: result.notification.dispatchSaved,
    assignmentSaved: true,
    alreadyDispatched: result.notification.alreadyDispatched,
    dispatchId: result.notification.dispatchId,
    idempotencyKey: result.notification.idempotencyKey,
    deliveredMemberIds: result.notification.deliveredMemberIds,
    failedMemberIds: result.notification.failedMemberIds,
    idempotent: result.idempotent,
    elementSync: result.eventSync,
  };
}

async function notifyElement(
  ctx: McpContext,
  input: {
    serviceId: string;
    elementId: string;
    memberIds: string[];
    kind: NotificationKind;
    idempotencyKey?: string;
  },
) {
  if (input.memberIds.length === 0) {
    return {
      status: "not_requested",
      dispatchSaved: false,
      assignmentSaved: true,
      reason: "no_linked_members",
    };
  }
  try {
    const result = await sendServiceElementNotification(ctx, input);
    return notificationOutcome(result);
  } catch (error) {
    return {
      status: "failed",
      dispatchSaved: false,
      assignmentSaved: true,
      error: error instanceof Error ? error.message : String(error),
      retryable: error instanceof McpToolError ? error.retryable : false,
    };
  }
}

export async function assignServiceElement(
  ctx: McpContext,
  input: {
    serviceId: string;
    elementId: string;
    updatedAt: string;
    memberIds?: string[];
    externalNames?: string[];
    role?: string;
    status?: "pending" | "accepted" | "declined";
    notify?: boolean;
    notificationIdempotencyKey?: string;
  },
) {
  if (input.notify) assertCanNotify(ctx);
  const current = await loadServiceForUpdate(ctx, input.serviceId, input.updatedAt);
  const elements = elementList(current.elements).map((entry) => ({ ...entry }));
  const { index, element } = findElement(elements, input.elementId);
  const requestedMembers =
    input.memberIds && input.memberIds.length > 0
      ? await resolveOrgMembers(ctx, input.memberIds, { field: "memberIds" })
      : [];
  const externalNames = normalizeExternalNames(input.externalNames);
  if (requestedMembers.length === 0 && externalNames.length === 0) {
    throw new McpToolError("INVALID_INPUT", "Provide memberIds and/or externalNames to assign.", {
      entity: "serviceElement",
      identifier: input.elementId,
      field: "memberIds",
      suggestedAction:
        "Pass org member ids from members_list or externalNames for name-only guests.",
    });
  }
  const existing = normalizeElementAssignees(element.assignees);
  const memberSet = new Set(
    existing.flatMap((assignee) => (assignee.memberId ? [assignee.memberId] : [])),
  );
  const nameSet = new Set(
    existing
      .filter((assignee) => !assignee.memberId)
      .map((assignee) => normalizeComparableName(assignee.name)),
  );
  for (const member of requestedMembers) {
    if (memberSet.has(member.memberId)) {
      throw duplicateError("member", member.memberId, input.elementId);
    }
  }
  for (const name of externalNames) {
    if (nameSet.has(normalizeComparableName(name))) {
      throw duplicateError("external", name, input.elementId);
    }
  }
  const added: ElementAssignee[] = [
    ...requestedMembers.map((member) => ({
      id: randomUUID(),
      type: "member" as const,
      memberId: member.memberId,
      name: member.name,
      ...(input.role ? { role: input.role } : {}),
      status: input.status ?? ("pending" as const),
      notified: false,
    })),
    ...externalNames.map((name) => ({
      id: randomUUID(),
      type: "external" as const,
      name,
      ...(input.role ? { role: input.role } : {}),
      status: input.status ?? ("pending" as const),
      notified: false,
    })),
  ];
  const nextAssignees = [...existing, ...added];
  elements[index] = { ...element, assignees: nextAssignees };
  const saved = await updateServiceElementsCas(ctx, current, elements);
  const savedElement = elementList(saved.elements).find((entry) => entry.id === input.elementId);
  const savedAssignees = normalizeElementAssignees(savedElement?.assignees);
  const addedIds = new Set(added.map((assignee) => assignee.id));
  if (!added.every((assignee) => savedAssignees.some((stored) => stored.id === assignee.id))) {
    throw new McpToolError(
      "INTERNAL_ERROR",
      "Service element assignment was not confirmed after saving.",
      { entity: "serviceElement", identifier: input.elementId, retryable: true },
    );
  }
  const addedMemberIds = added.flatMap((assignee) =>
    assignee.memberId ? [assignee.memberId] : [],
  );
  const notification = input.notify
    ? await notifyElement(ctx, {
        serviceId: saved.id,
        elementId: input.elementId,
        memberIds: addedMemberIds,
        kind: existing.length > 0 ? "change" : "assignment",
        idempotencyKey: input.notificationIdempotencyKey,
      })
    : {
        status: "not_requested",
        dispatchSaved: false,
        assignmentSaved: true,
      };
  return {
    assigned: true,
    saved: true,
    service: serializeService(saved),
    element: savedElement ?? null,
    addedAssignees: savedAssignees.filter((assignee) => addedIds.has(assignee.id)),
    totalAssignees: savedAssignees.length,
    notification,
  };
}

export async function unassignServiceElement(
  ctx: McpContext,
  input: {
    serviceId: string;
    elementId: string;
    updatedAt: string;
    memberId?: string;
    externalName?: string;
    notify?: boolean;
    notificationIdempotencyKey?: string;
  },
) {
  if (input.notify) assertCanNotify(ctx);
  if (!input.memberId && !input.externalName?.trim()) {
    throw new McpToolError("INVALID_INPUT", "Provide memberId or externalName to remove.", {
      entity: "serviceElement",
      field: "memberId",
      suggestedAction: "Pass the memberId or externalName of the assignee to remove.",
    });
  }
  const current = await loadServiceForUpdate(ctx, input.serviceId, input.updatedAt);
  const elements = elementList(current.elements).map((entry) => ({ ...entry }));
  const { index, element } = findElement(elements, input.elementId);
  const existing = normalizeElementAssignees(element.assignees);
  const targetName = input.externalName ? normalizeComparableName(input.externalName) : undefined;
  const removed = existing.find((assignee) =>
    input.memberId
      ? assignee.memberId === input.memberId
      : !assignee.memberId && normalizeComparableName(assignee.name) === targetName,
  );
  if (!removed) {
    throw new McpToolError("NOT_FOUND", "Assignee not found on this service element.", {
      entity: "serviceElement",
      identifier: input.memberId ?? input.externalName,
      field: input.memberId ? "memberId" : "externalName",
      details: {
        elementId: input.elementId,
        currentAssignees: existing.map((assignee) => ({
          id: assignee.id,
          memberId: assignee.memberId ?? null,
          name: assignee.name,
        })),
      },
      suggestedAction:
        "Inspect the element assignees with services_get and pass an existing assignee.",
    });
  }
  const nextAssignees = existing.filter((assignee) => assignee.id !== removed.id);
  elements[index] = { ...element, assignees: nextAssignees };
  const saved = await updateServiceElementsCas(ctx, current, elements);
  const savedElement = elementList(saved.elements).find((entry) => entry.id === input.elementId);
  const savedAssignees = normalizeElementAssignees(savedElement?.assignees);
  if (savedAssignees.some((assignee) => assignee.id === removed.id)) {
    throw new McpToolError(
      "INTERNAL_ERROR",
      "Service element unassignment was not confirmed after saving.",
      { entity: "serviceElement", identifier: input.elementId, retryable: true },
    );
  }
  const notification = input.notify
    ? await notifyElement(ctx, {
        serviceId: saved.id,
        elementId: input.elementId,
        memberIds: removed.memberId ? [removed.memberId] : [],
        kind: "removal",
        idempotencyKey: input.notificationIdempotencyKey,
      })
    : {
        status: "not_requested",
        dispatchSaved: false,
        assignmentSaved: true,
      };
  return {
    removed: true,
    saved: true,
    service: serializeService(saved),
    element: savedElement ?? null,
    removedAssignee: removed,
    totalAssignees: savedAssignees.length,
    notification,
  };
}

export async function reorderServiceElements(
  ctx: McpContext,
  input: {
    serviceId: string;
    updatedAt: string;
    elementIds: string[];
  },
) {
  const current = await loadServiceForUpdate(ctx, input.serviceId, input.updatedAt);
  const elements = elementList(current.elements).map((entry) => ({ ...entry }));
  const currentIds = elements.map((element) => String(element.id));
  const requested = input.elementIds.map((id) =>
    assertIdentifier(id, "serviceElement", "elementIds"),
  );
  if (
    requested.length !== currentIds.length ||
    new Set(requested).size !== requested.length ||
    requested.some((id) => !currentIds.includes(id))
  ) {
    throw new McpToolError(
      "INVALID_INPUT",
      "elementIds must list every current element id exactly once.",
      {
        entity: "service",
        identifier: input.serviceId,
        field: "elementIds",
        details: { currentElementIds: currentIds, requestedElementIds: requested },
        suggestedAction: "Call services_get and pass all element ids in the desired order.",
      },
    );
  }
  const byId = new Map(elements.map((element) => [String(element.id), element]));
  const reordered = requested.map((id, position) => ({ ...byId.get(id)!, position }));
  const saved = await updateServiceElementsCas(ctx, current, reordered);
  const savedIds = sortElements(elementList(saved.elements)).map((element) => element.id);
  if (requested.some((id, index) => savedIds[index] !== id)) {
    throw new McpToolError(
      "INTERNAL_ERROR",
      "Service element reorder was not confirmed after saving.",
      { entity: "service", identifier: input.serviceId, retryable: true },
    );
  }
  return {
    reordered: true,
    saved: true,
    service: serializeService(saved),
    order: savedIds,
  };
}

export async function assertElementAssigneeMembers(
  ctx: McpContext,
  elements: unknown,
): Promise<void> {
  const memberIds = [
    ...new Set(
      elementList(elements).flatMap((element) =>
        normalizeElementAssignees(element.assignees).flatMap((assignee) =>
          assignee.memberId ? [assignee.memberId] : [],
        ),
      ),
    ),
  ];
  if (memberIds.length > 0) {
    await resolveOrgMembers(ctx, memberIds, { field: "elements.assignees.memberId" });
  }
}
