// SPDX-License-Identifier: AGPL-3.0-only
import { randomUUID } from "node:crypto";
import type { McpContext } from "../context.js";
import { dispatchAuthNotification } from "../../lib/authNotifications.js";
import { syncCache } from "../../services/syncCache.service.js";
import {
  identifierSchema,
  loadAgendaEvent,
  resolveOrgMembers,
  updateAgendaEventCas,
} from "./identifiers.js";
import { McpToolError } from "./toolErrors.js";

export type NotificationKind = "assignment" | "change" | "removal" | "reminder";
export type NotificationDispatchStatus = "queued" | "sent" | "partial" | "failed";

export type DispatchRecipient = {
  memberId: string;
  userId: string;
  name: string;
  email: string;
  status: "pending" | "sent" | "failed";
  delivered: boolean;
  channels?: {
    inbox: number;
    push: number;
    email: number;
    recipientCount: number;
  };
  error?: string;
  attemptedAt?: string;
  deliveredAt?: string;
};

export type DispatchRecipe = {
  targetType: "agendaEvent" | "serviceElement";
  targetId: string;
  eventId: string | null;
  serviceId: string | null;
  elementId: string | null;
  title: string;
  body: string;
  href: string;
  notificationType: string;
  kind: NotificationKind;
  data: Record<string, string>;
  definitionId: string | null;
  definitionLabel: string | null;
};

export type SerializedDispatch = {
  id: string;
  idempotencyKey: string;
  status: NotificationDispatchStatus;
  kind: NotificationKind | string;
  targetType: string;
  targetId: string;
  eventId: string | null;
  serviceId: string | null;
  elementId: string | null;
  attempts: number;
  recipients: DispatchRecipient[];
  summary: {
    total: number;
    sent: number;
    failed: number;
    pending: number;
    delivered: boolean;
  };
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
};

type DispatchRow = {
  id: string;
  orgId?: string;
  idempotencyKey: string;
  type: string;
  status: string;
  eventId: string | null;
  request: unknown;
  recipients: unknown;
  attempts: number;
  lastError: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
  sentAt: Date | null;
};

type DispatchDb = {
  findFirst: (args: Record<string, unknown>) => Promise<DispatchRow | null>;
  findMany: (args: Record<string, unknown>) => Promise<DispatchRow[]>;
  create: (args: Record<string, unknown>) => Promise<DispatchRow>;
  update: (args: Record<string, unknown>) => Promise<DispatchRow>;
};

function dispatchDb(ctx: McpContext): DispatchDb {
  const db = (ctx.db as unknown as { notificationDispatch?: DispatchDb }).notificationDispatch;
  if (!db) {
    throw new McpToolError("INTERNAL_ERROR", "Notification dispatch ledger is unavailable.", {
      retryable: true,
      suggestedAction: "Apply the database migration and retry.",
    });
  }
  return db;
}

function readRecipients(raw: unknown): DispatchRecipient[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Record<string, unknown>;
    if (
      typeof row.memberId !== "string" ||
      typeof row.userId !== "string" ||
      typeof row.name !== "string"
    ) {
      return [];
    }
    const status =
      row.status === "sent" || row.status === "failed" || row.status === "pending"
        ? row.status
        : "pending";
    return [
      {
        memberId: row.memberId,
        userId: row.userId,
        name: row.name,
        email: typeof row.email === "string" ? row.email : "",
        status,
        delivered: row.delivered === true,
        ...(row.channels && typeof row.channels === "object"
          ? { channels: row.channels as DispatchRecipient["channels"] }
          : {}),
        ...(typeof row.error === "string" ? { error: row.error } : {}),
        ...(typeof row.attemptedAt === "string" ? { attemptedAt: row.attemptedAt } : {}),
        ...(typeof row.deliveredAt === "string" ? { deliveredAt: row.deliveredAt } : {}),
      },
    ];
  });
}

function readRecipe(raw: unknown): DispatchRecipe | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const kind =
    row.kind === "assignment" ||
    row.kind === "change" ||
    row.kind === "removal" ||
    row.kind === "reminder"
      ? row.kind
      : null;
  if (
    !kind ||
    typeof row.title !== "string" ||
    typeof row.body !== "string" ||
    typeof row.href !== "string" ||
    typeof row.notificationType !== "string" ||
    typeof row.targetId !== "string"
  ) {
    return null;
  }
  const targetType = row.targetType === "serviceElement" ? "serviceElement" : "agendaEvent";
  return {
    targetType,
    targetId: row.targetId,
    eventId: typeof row.eventId === "string" ? row.eventId : null,
    serviceId: typeof row.serviceId === "string" ? row.serviceId : null,
    elementId: typeof row.elementId === "string" ? row.elementId : null,
    title: row.title,
    body: row.body,
    href: row.href,
    notificationType: row.notificationType,
    kind,
    data:
      row.data && typeof row.data === "object" && !Array.isArray(row.data)
        ? (Object.fromEntries(
            Object.entries(row.data as Record<string, unknown>).filter(
              (entry): entry is [string, string] => typeof entry[1] === "string",
            ),
          ) as Record<string, string>)
        : {},
    definitionId: typeof row.definitionId === "string" ? row.definitionId : null,
    definitionLabel: typeof row.definitionLabel === "string" ? row.definitionLabel : null,
  };
}

function summarizeRecipients(recipients: DispatchRecipient[]) {
  const sent = recipients.filter((recipient) => recipient.delivered).length;
  const failed = recipients.filter((recipient) => recipient.status === "failed").length;
  const pending = recipients.filter((recipient) => recipient.status === "pending").length;
  return {
    total: recipients.length,
    sent,
    failed,
    pending,
    delivered: recipients.length > 0 && sent === recipients.length,
  };
}

function isDispatchStatus(value: unknown): value is NotificationDispatchStatus {
  return value === "queued" || value === "sent" || value === "partial" || value === "failed";
}

export function serializeDispatch(row: DispatchRow): SerializedDispatch {
  const recipients = readRecipients(row.recipients);
  const recipe = readRecipe(row.request);
  const status = isDispatchStatus(row.status) ? row.status : "queued";
  return {
    id: row.id,
    idempotencyKey: row.idempotencyKey,
    status,
    kind: row.type,
    targetType: recipe?.targetType ?? "agendaEvent",
    targetId: recipe?.targetId ?? row.eventId ?? "",
    eventId: row.eventId,
    serviceId: recipe?.serviceId ?? null,
    elementId: recipe?.elementId ?? null,
    attempts: row.attempts,
    recipients,
    summary: summarizeRecipients(recipients),
    lastError: row.lastError,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    sentAt: row.sentAt?.toISOString() ?? null,
  };
}

function notificationTypeFor(kind: NotificationKind): string {
  if (kind === "removal") return "assignment_removed";
  if (kind === "reminder") return "agenda.reminder";
  return "assignment_created";
}

function notificationCopy(
  kind: NotificationKind,
  subject: string,
  targetLabel: string | null,
  when: string,
) {
  const responsibility = targetLabel ? `: ${targetLabel}` : "";
  const timing = when.trim() ? ` on ${when.trim()}` : "";
  if (kind === "removal") {
    return {
      title: `Assignment removed${responsibility}`,
      body: `Your assignment for "${subject}"${timing} was removed.`,
    };
  }
  if (kind === "reminder") {
    return {
      title: `Reminder${responsibility}`,
      body: `Reminder for "${subject}"${timing}.`,
    };
  }
  if (kind === "change") {
    return {
      title: `Assignment updated${responsibility}`,
      body: `Your assignment for "${subject}"${timing} was updated.`,
    };
  }
  return {
    title: `New assignment${responsibility}`,
    body: `You were assigned to "${subject}"${timing}.`,
  };
}

function deliveredFromResult(result: {
  recipientCount?: number;
  inbox?: { created?: number };
  push?: { sent?: number };
  email?: { sent?: number; failed?: number };
}) {
  const channels = {
    inbox: result.inbox?.created ?? 0,
    push: result.push?.sent ?? 0,
    email: result.email?.sent ?? 0,
    recipientCount: result.recipientCount ?? 0,
  };
  const delivered =
    channels.recipientCount > 0 && channels.inbox + channels.push + channels.email > 0;
  return { channels, delivered };
}

async function dispatchToRecipients(
  recipe: DispatchRecipe,
  recipients: DispatchRecipient[],
): Promise<DispatchRecipient[]> {
  const result: DispatchRecipient[] = [];
  for (const recipient of recipients) {
    if (recipient.status === "sent" && recipient.delivered) {
      result.push(recipient);
      continue;
    }
    const attemptedAt = new Date().toISOString();
    try {
      const response = await dispatchAuthNotification({
        userId: recipient.userId,
        type: recipe.notificationType,
        title: recipe.title,
        body: recipe.body,
        href: recipe.href,
        data: recipe.data,
      });
      const { channels, delivered } = deliveredFromResult(response);
      result.push({
        ...recipient,
        status: delivered ? "sent" : "failed",
        delivered,
        channels,
        ...(delivered
          ? { deliveredAt: attemptedAt, error: undefined }
          : { error: "No notification channel accepted the message." }),
        attemptedAt,
      });
    } catch (error) {
      result.push({
        ...recipient,
        status: "failed",
        delivered: false,
        error: error instanceof Error ? error.message : String(error),
        attemptedAt,
      });
    }
  }
  return result;
}

function statusForRecipients(recipients: DispatchRecipient[]): NotificationDispatchStatus {
  const summary = summarizeRecipients(recipients);
  if (summary.sent === 0) return "failed";
  if (summary.failed > 0 || summary.pending > 0) return "partial";
  return "sent";
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown };
  return (
    candidate.code === "P2002" ||
    (typeof candidate.message === "string" &&
      /unique constraint|duplicate key/i.test(candidate.message))
  );
}

async function markEventNotifiedMembers(
  ctx: McpContext,
  eventId: string,
  deliveredMemberIds: string[],
): Promise<{ updated: boolean; reason?: string }> {
  if (deliveredMemberIds.length === 0) return { updated: false, reason: "no_delivered_members" };
  try {
    const event = await loadAgendaEvent<{
      id: string;
      updatedAt: Date;
      responsibilities?: unknown;
    }>(ctx, eventId, {
      select: { id: true, updatedAt: true, responsibilities: true },
    });
    const delivered = new Set(deliveredMemberIds);
    let changed = false;
    const responsibilities = (
      Array.isArray(event.responsibilities) ? event.responsibilities : []
    ).map((responsibility) => {
      if (!responsibility || typeof responsibility !== "object") return responsibility;
      const record = responsibility as Record<string, unknown>;
      const assignees = Array.isArray(record.assignees) ? record.assignees : [];
      let assigneeChanged = false;
      const nextAssignees = assignees.map((assignee) => {
        if (!assignee || typeof assignee !== "object") return assignee;
        const row = assignee as Record<string, unknown>;
        const memberId =
          typeof row.memberId === "string"
            ? row.memberId
            : row.type === "member" && typeof row.id === "string"
              ? row.id
              : null;
        if (memberId && delivered.has(memberId) && row.notified !== true) {
          assigneeChanged = true;
          changed = true;
          return { ...row, notified: true };
        }
        return assignee;
      });
      return assigneeChanged ? { ...record, assignees: nextAssignees } : responsibility;
    });
    if (!changed) return { updated: true, reason: "already_marked" };
    await updateAgendaEventCas(ctx, event, { responsibilities });
    await syncCache.invalidate(ctx.orgId, "agendaEvents");
    return { updated: true };
  } catch (error) {
    if (error instanceof McpToolError && error.canonicalCode === "CONCURRENT_MODIFICATION") {
      return { updated: false, reason: "concurrent_modification" };
    }
    return {
      updated: false,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

async function markServiceElementNotified(
  ctx: McpContext,
  serviceId: string,
  elementId: string | null,
  deliveredMemberIds: string[],
): Promise<{ updated: boolean; reason?: string }> {
  if (deliveredMemberIds.length === 0) return { updated: false, reason: "no_delivered_members" };
  try {
    const service = await ctx.db.service.findFirst({
      where: { id: serviceId, deleted: false },
      select: { id: true, updatedAt: true, elements: true },
    });
    if (!service) return { updated: false, reason: "service_not_found" };
    const delivered = new Set(deliveredMemberIds);
    let changed = false;
    const elements = (Array.isArray(service.elements) ? service.elements : []).map((element) => {
      if (!element || typeof element !== "object") return element;
      const record = element as Record<string, unknown>;
      if (elementId && record.id !== elementId) return element;
      const assignees = Array.isArray(record.assignees) ? record.assignees : [];
      let assigneeChanged = false;
      const nextAssignees = assignees.map((assignee) => {
        if (!assignee || typeof assignee !== "object") return assignee;
        const row = assignee as Record<string, unknown>;
        const memberId = typeof row.memberId === "string" ? row.memberId : null;
        if (memberId && delivered.has(memberId) && row.notified !== true) {
          assigneeChanged = true;
          changed = true;
          return { ...row, notified: true };
        }
        return assignee;
      });
      return assigneeChanged ? { ...record, assignees: nextAssignees } : element;
    });
    if (!changed) return { updated: true, reason: "already_marked" };
    const updateMany = (
      ctx.db.service as unknown as {
        updateMany?: (args: Record<string, unknown>) => Promise<{ count: number }>;
      }
    ).updateMany;
    if (typeof updateMany === "function") {
      const result = await updateMany({
        where: { id: service.id, deleted: false, updatedAt: service.updatedAt },
        data: { elements },
      });
      if (result.count === 0) return { updated: false, reason: "concurrent_modification" };
    } else {
      await ctx.db.service.update({
        where: { id: service.id },
        data: { elements },
      });
    }
    await syncCache.invalidate(ctx.orgId, "services");
    return { updated: true };
  } catch (error) {
    return {
      updated: false,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

async function createAndDispatch(
  ctx: McpContext,
  input: {
    recipe: DispatchRecipe;
    recipients: Array<{ memberId: string; userId: string; name: string; email: string }>;
    idempotencyKey?: string;
  },
) {
  const idempotencyKey = input.idempotencyKey?.trim() || randomUUID();
  const db = dispatchDb(ctx);
  const existing = await db.findFirst({ where: { idempotencyKey } });
  if (existing) {
    return {
      idempotent: true,
      sent: false,
      dispatch: serializeDispatch(existing),
      deliveredMemberIds: readRecipients(existing.recipients)
        .filter((recipient) => recipient.delivered)
        .map((recipient) => recipient.memberId),
    };
  }
  const initialRecipients: DispatchRecipient[] = input.recipients.map((member) => ({
    memberId: member.memberId,
    userId: member.userId,
    name: member.name,
    email: member.email,
    status: "pending",
    delivered: false,
  }));
  let created: DispatchRow;
  try {
    created = await db.create({
      data: {
        id: randomUUID(),
        idempotencyKey,
        type: input.recipe.kind,
        status: "queued",
        eventId: input.recipe.eventId ?? null,
        request: input.recipe,
        recipients: initialRecipients,
        attempts: 0,
        createdById: ctx.user.id,
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      const raced = await db.findFirst({ where: { idempotencyKey } });
      if (raced) {
        return {
          idempotent: true,
          sent: false,
          dispatch: serializeDispatch(raced),
          deliveredMemberIds: readRecipients(raced.recipients)
            .filter((recipient) => recipient.delivered)
            .map((recipient) => recipient.memberId),
        };
      }
    }
    throw error;
  }
  const recipients = await dispatchToRecipients(input.recipe, initialRecipients);
  const status = statusForRecipients(recipients);
  const firstError = recipients.find((recipient) => recipient.error)?.error ?? null;
  const deliveredMemberIds = recipients
    .filter((recipient) => recipient.delivered)
    .map((recipient) => recipient.memberId);
  const updated = await db.update({
    where: { id: created.id },
    data: {
      status,
      recipients,
      attempts: created.attempts + 1,
      lastError: firstError,
      ...(status === "sent" || status === "partial" ? { sentAt: new Date() } : {}),
    },
  });
  return {
    idempotent: false,
    sent: deliveredMemberIds.length > 0,
    dispatch: serializeDispatch(updated),
    deliveredMemberIds,
  };
}

function outcomeFromDispatch(result: Awaited<ReturnType<typeof createAndDispatch>>) {
  const dispatch = result.dispatch;
  const notification = {
    status: dispatch.status,
    dispatchSaved: true,
    assignmentSaved: true,
    alreadyDispatched: result.idempotent,
    dispatchId: dispatch.id,
    idempotencyKey: dispatch.idempotencyKey,
    deliveredMemberIds: result.deliveredMemberIds,
    failedMemberIds: dispatch.recipients
      .filter((recipient) => !recipient.delivered)
      .map((recipient) => recipient.memberId),
  };
  return {
    idempotent: result.idempotent,
    sent: result.sent,
    dispatch,
    notification,
  };
}

function assignmentMemberIdsFromEvent(raw: unknown, definitionId?: string): string[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set<string>();
  for (const responsibility of raw) {
    if (!responsibility || typeof responsibility !== "object") continue;
    const record = responsibility as Record<string, unknown>;
    if (definitionId && record.definitionId !== definitionId) continue;
    for (const assignee of Array.isArray(record.assignees) ? record.assignees : []) {
      if (!assignee || typeof assignee !== "object") continue;
      const row = assignee as Record<string, unknown>;
      if (typeof row.memberId === "string" && row.memberId.trim()) {
        ids.add(row.memberId.trim());
      }
    }
  }
  return [...ids];
}

function elementMemberIdsFromService(raw: unknown, elementId?: string): string[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set<string>();
  for (const element of raw) {
    if (!element || typeof element !== "object") continue;
    const record = element as Record<string, unknown>;
    if (elementId && record.id !== elementId) continue;
    for (const assignee of Array.isArray(record.assignees) ? record.assignees : []) {
      if (!assignee || typeof assignee !== "object") continue;
      const row = assignee as Record<string, unknown>;
      if (typeof row.memberId === "string" && row.memberId.trim()) {
        ids.add(row.memberId.trim());
      }
    }
  }
  return [...ids];
}

export async function sendAgendaNotification(
  ctx: McpContext,
  input: {
    eventId: string;
    definitionId?: string;
    memberIds?: string[];
    kind?: NotificationKind;
    idempotencyKey?: string;
  },
) {
  const kind = input.kind ?? "assignment";
  const event = await loadAgendaEvent<{
    id: string;
    title: string;
    date: string;
    time: string;
    responsibilities?: unknown;
  }>(ctx, input.eventId, {
    select: { id: true, title: true, date: true, time: true, responsibilities: true },
  });
  if (input.definitionId) identifierSchema.parse(input.definitionId);
  const definition = input.definitionId
    ? await ctx.db.responsibilityDefinition.findFirst({
        where: { id: input.definitionId },
        select: { id: true, label: true },
      })
    : null;
  if (input.definitionId && !definition) {
    throw new McpToolError(
      "NOT_FOUND",
      "Responsibility definition not found in this organization.",
      {
        entity: "responsibilityDefinition",
        identifier: input.definitionId,
        field: "definitionId",
        suggestedAction: "Call responsibilities_list and use an active id.",
      },
    );
  }
  const assignedMemberIds = new Set(
    assignmentMemberIdsFromEvent(event.responsibilities, input.definitionId),
  );
  const requested =
    input.memberIds !== undefined
      ? await resolveOrgMembers(ctx, input.memberIds, { field: "memberIds" })
      : await resolveOrgMembers(ctx, [...assignedMemberIds], {
          field: "event.responsibilities",
          allowEmpty: true,
        });
  if (input.memberIds !== undefined && requested.length === 0) {
    throw new McpToolError(
      "INVALID_INPUT",
      "At least one memberId is required to send a notification.",
      {
        entity: "notification",
        field: "memberIds",
      },
    );
  }
  if (input.memberIds !== undefined && kind !== "removal") {
    const notAssigned = requested
      .map((member) => member.memberId)
      .filter((memberId) => !assignedMemberIds.has(memberId));
    if (notAssigned.length > 0) {
      throw new McpToolError(
        "INVALID_INPUT",
        "Notification recipients must be assigned to this event responsibility (except removal notices).",
        {
          entity: "notification",
          field: "memberIds",
          details: {
            eventId: event.id,
            definitionId: input.definitionId ?? null,
            notAssignedMemberIds: notAssigned,
            assignedMemberIds: [...assignedMemberIds],
          },
          suggestedAction:
            "Use memberIds from the event's current assignees, or use kind=removal when notifying about a removal.",
        },
      );
    }
  }
  if (requested.length === 0) {
    throw new McpToolError("INVALID_INPUT", "No member assignees were found to notify.", {
      entity: "notification",
      field: "eventId",
      details: { eventId: event.id, definitionId: input.definitionId ?? null },
      suggestedAction: "Assign a linked org member first, then notify.",
    });
  }
  const copy = notificationCopy(
    kind,
    event.title,
    definition?.label ?? null,
    `${event.date} ${event.time}`,
  );
  const recipe: DispatchRecipe = {
    targetType: "agendaEvent",
    targetId: event.id,
    eventId: event.id,
    serviceId: null,
    elementId: null,
    title: copy.title,
    body: copy.body,
    href: `/events/${event.id}`,
    notificationType: notificationTypeFor(kind),
    kind,
    data: {
      eventId: event.id,
      ...(definition?.id ? { responsibilityId: definition.id } : {}),
      kind,
    },
    definitionId: definition?.id ?? null,
    definitionLabel: definition?.label ?? null,
  };
  const result = await createAndDispatch(ctx, {
    recipe,
    recipients: requested,
    idempotencyKey: input.idempotencyKey,
  });
  const eventSync = await markEventNotifiedMembers(ctx, event.id, result.deliveredMemberIds);
  return { ...outcomeFromDispatch(result), eventSync };
}

export async function sendServiceElementNotification(
  ctx: McpContext,
  input: {
    serviceId: string;
    elementId: string;
    memberIds?: string[];
    kind?: NotificationKind;
    idempotencyKey?: string;
  },
) {
  const kind = input.kind ?? "assignment";
  const service = await ctx.db.service.findFirst({
    where: { id: input.serviceId, deleted: false },
    select: { id: true, name: true, date: true, elements: true },
  });
  if (!service) {
    throw new McpToolError("NOT_FOUND", "Service not found in this organization.", {
      entity: "service",
      identifier: input.serviceId,
      field: "serviceId",
      suggestedAction: "Call services_search and use an existing service id.",
    });
  }
  const elements = Array.isArray(service.elements) ? service.elements : [];
  const element = elements.find(
    (entry) =>
      entry && typeof entry === "object" && (entry as { id?: unknown }).id === input.elementId,
  ) as { id?: string; title?: string; assignees?: unknown } | undefined;
  if (!element) {
    throw new McpToolError("NOT_FOUND", "Service element not found on this service.", {
      entity: "serviceElement",
      identifier: input.elementId,
      field: "elementId",
      suggestedAction: "Call services_get and use an existing element id.",
    });
  }
  const assigned = new Set(elementMemberIdsFromService([element]));
  const explicit = input.memberIds !== undefined;
  const requested = explicit
    ? await resolveOrgMembers(ctx, input.memberIds ?? [], { field: "memberIds" })
    : await resolveOrgMembers(ctx, [...assigned], { field: "element.assignees", allowEmpty: true });
  if (explicit && requested.length === 0) {
    throw new McpToolError(
      "INVALID_INPUT",
      "At least one memberId is required to send a notification.",
      {
        entity: "notification",
        field: "memberIds",
      },
    );
  }
  if (explicit && kind !== "removal") {
    const notAssigned = requested
      .map((member) => member.memberId)
      .filter((memberId) => !assigned.has(memberId));
    if (notAssigned.length > 0) {
      throw new McpToolError(
        "INVALID_INPUT",
        "Notification recipients must be assigned to this service element (except removal notices).",
        {
          entity: "notification",
          field: "memberIds",
          details: {
            serviceId: service.id,
            elementId: input.elementId,
            notAssignedMemberIds: notAssigned,
          },
        },
      );
    }
  }
  if (requested.length === 0) {
    throw new McpToolError("INVALID_INPUT", "No member assignees were found to notify.", {
      entity: "notification",
      field: "elementId",
      details: { serviceId: service.id, elementId: input.elementId },
    });
  }
  const dateKey =
    service.date instanceof Date
      ? service.date.toISOString().slice(0, 10)
      : String(service.date).slice(0, 10);
  const copy = notificationCopy(kind, service.name, element.title ?? input.elementId, dateKey);
  const recipe: DispatchRecipe = {
    targetType: "serviceElement",
    targetId: service.id,
    eventId: null,
    serviceId: service.id,
    elementId: input.elementId,
    title: copy.title,
    body: copy.body,
    href: `/services/${service.id}?element=${encodeURIComponent(input.elementId)}`,
    notificationType: notificationTypeFor(kind),
    kind,
    data: {
      serviceId: service.id,
      elementId: input.elementId,
      kind,
    },
    definitionId: null,
    definitionLabel: element.title ?? null,
  };
  const result = await createAndDispatch(ctx, {
    recipe,
    recipients: requested,
    idempotencyKey: input.idempotencyKey,
  });
  const eventSync = await markServiceElementNotified(
    ctx,
    service.id,
    input.elementId,
    result.deliveredMemberIds,
  );
  return { ...outcomeFromDispatch(result), eventSync };
}

export async function getNotificationStatus(
  ctx: McpContext,
  input: { dispatchId?: string; idempotencyKey?: string },
) {
  if (!input.dispatchId && !input.idempotencyKey) {
    throw new McpToolError(
      "INVALID_INPUT",
      "Provide dispatchId or idempotencyKey to look up a notification dispatch.",
      { entity: "notification", field: "dispatchId" },
    );
  }
  const db = dispatchDb(ctx);
  const row = await db.findFirst({
    where: {
      ...(input.dispatchId ? { id: input.dispatchId } : {}),
      ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
    },
  });
  if (!row) {
    throw new McpToolError("NOT_FOUND", "Notification dispatch not found in this organization.", {
      entity: "notification",
      identifier: input.dispatchId ?? input.idempotencyKey,
      field: input.dispatchId ? "dispatchId" : "idempotencyKey",
      suggestedAction: "Use the dispatchId or idempotencyKey returned by notifications_send.",
    });
  }
  const dispatch = serializeDispatch(row);
  return {
    dispatch,
    notification: {
      status: dispatch.status,
      deliveryConfirmed: dispatch.summary.delivered,
      deliveredMemberIds: dispatch.recipients
        .filter((recipient) => recipient.delivered)
        .map((recipient) => recipient.memberId),
      failedMemberIds: dispatch.recipients
        .filter((recipient) => !recipient.delivered)
        .map((recipient) => recipient.memberId),
    },
  };
}

export async function retryNotificationDispatch(
  ctx: McpContext,
  input: { dispatchId?: string; idempotencyKey?: string },
) {
  if (!input.dispatchId && !input.idempotencyKey) {
    throw new McpToolError(
      "INVALID_INPUT",
      "Provide dispatchId or idempotencyKey to retry a notification dispatch.",
      { entity: "notification", field: "dispatchId" },
    );
  }
  const db = dispatchDb(ctx);
  const row = await db.findFirst({
    where: {
      ...(input.dispatchId ? { id: input.dispatchId } : {}),
      ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
    },
  });
  if (!row) {
    throw new McpToolError("NOT_FOUND", "Notification dispatch not found in this organization.", {
      entity: "notification",
      identifier: input.dispatchId ?? input.idempotencyKey,
      field: input.dispatchId ? "dispatchId" : "idempotencyKey",
      suggestedAction: "Use the dispatchId or idempotencyKey returned by notifications_send.",
    });
  }
  const recipe = readRecipe(row.request);
  const existing = readRecipients(row.recipients);
  const toRetry = existing.filter(
    (recipient) => !(recipient.status === "sent" && recipient.delivered),
  );
  if (toRetry.length === 0) {
    return {
      retried: false,
      alreadyDelivered: true,
      dispatch: serializeDispatch(row),
      notification: {
        status: row.status,
        dispatchSaved: true,
        message: "All recipients were already delivered; nothing was resent.",
      },
    };
  }
  if (!recipe) {
    throw new McpToolError(
      "INTERNAL_ERROR",
      "Notification dispatch ledger row is missing its retry recipe.",
      { entity: "notification", identifier: row.id, retryable: false },
    );
  }
  const retryTargets = new Set(toRetry.map((recipient) => recipient.memberId));
  const reset = existing.map((recipient) =>
    retryTargets.has(recipient.memberId) ? { ...recipient, status: "pending" as const } : recipient,
  );
  const recipients = await dispatchToRecipients(recipe, reset);
  const status = statusForRecipients(recipients);
  const firstError =
    recipients.find((recipient) => !recipient.delivered && recipient.error)?.error ?? null;
  const updated = await db.update({
    where: { id: row.id },
    data: {
      status,
      recipients,
      attempts: row.attempts + 1,
      lastError: firstError,
      ...(status === "sent" || status === "partial" ? { sentAt: new Date() } : {}),
    },
  });
  const deliveredMemberIds = recipients
    .filter((recipient) => recipient.delivered)
    .map((recipient) => recipient.memberId);
  const eventSync =
    recipe.targetType === "serviceElement" && recipe.serviceId
      ? await markServiceElementNotified(
          ctx,
          recipe.serviceId,
          recipe.elementId,
          deliveredMemberIds,
        )
      : recipe.eventId
        ? await markEventNotifiedMembers(ctx, recipe.eventId, deliveredMemberIds)
        : { updated: false, reason: "no_target" };
  const dispatch = serializeDispatch(updated);
  return {
    retried: true,
    dispatch,
    eventSync,
    notification: {
      status,
      dispatchSaved: true,
      assignmentSaved: true,
      dispatchId: updated.id,
      idempotencyKey: updated.idempotencyKey,
      deliveredMemberIds,
      failedMemberIds: recipients
        .filter((recipient) => !recipient.delivered)
        .map((recipient) => recipient.memberId),
    },
  };
}

export async function listNotificationDispatches(
  ctx: McpContext,
  input?: { eventId?: string; idempotencyKey?: string; limit?: number },
) {
  if (input?.eventId) identifierSchema.parse(input.eventId);
  const db = dispatchDb(ctx);
  const rows = await db.findMany({
    where: {
      ...(input?.eventId ? { eventId: input.eventId } : {}),
      ...(input?.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(input?.limit ?? 20, 1), 100),
  });
  return {
    dispatches: rows.map(serializeDispatch),
    count: rows.length,
    note: "Status describes notification delivery only; assignment saved state is tracked separately on the agenda event or service.",
  };
}
