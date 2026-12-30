// SPDX-License-Identifier: AGPL-3.0-only
import type { McpContext } from "../context.js";
import { requirePermission } from "../context.js";
import { loadResponsibilityMemberNames, normalizeResponsibilities } from "./orgDirectory.js";
import {
  assertIdentifier,
  getOrgRuntimeProfile,
  loadAgendaEvent,
  resolveOrgMember,
} from "./identifiers.js";
import {
  findAssignmentConflicts,
  normalizeStoredAssignmentsForInsights,
  type AssignmentConflict,
} from "./responsibilityPlanning.js";
import { McpToolError } from "./toolErrors.js";

type StoredEvent = {
  id: string;
  title: string;
  date: string;
  time: string;
  type: string;
  durationMinutes: number;
  location: string | null;
  notes: string | null;
  linkedServiceId: string | null;
  responsibilities?: unknown;
  updatedAt: Date;
};

function serializeEvent(event: StoredEvent, memberNameById?: ReadonlyMap<string, string>) {
  return {
    id: event.id,
    title: event.title,
    date: event.date,
    time: event.time,
    type: event.type,
    durationMinutes: event.durationMinutes,
    location: event.location,
    notes: event.notes,
    linkedServiceId: event.linkedServiceId,
    responsibilities: normalizeResponsibilities(event.responsibilities ?? [], memberNameById),
    updatedAt: event.updatedAt.toISOString(),
  };
}

function timeRange(event: Pick<StoredEvent, "date" | "time" | "durationMinutes">) {
  const start = new Date(`${event.date}T${event.time}:00`).getTime();
  return { start, end: start + event.durationMinutes * 60_000 };
}

export async function getAgendaConflicts(ctx: McpContext, input: { eventId: string }) {
  requirePermission(ctx, "agenda.access");
  const event = await loadAgendaEvent<StoredEvent>(ctx, input.eventId);
  const [sameDay, memberRows, definitionRows] = await Promise.all([
    ctx.db.agendaEvent.findMany({
      where: { date: event.date, deleted: false },
      orderBy: [{ time: "asc" }],
      take: 200,
    }),
    ctx.db.member.findMany({
      where: { organizationId: ctx.orgId },
      select: { id: true, user: { select: { name: true } } },
    }),
    ctx.db.responsibilityDefinition.findMany({
      where: { archivedAt: null },
      select: { id: true, label: true, incompatibleDefinitionIds: true },
    }),
  ]);
  const memberNameById = new Map(
    memberRows.map((member) => [member.id, member.user?.name ?? member.id]),
  );
  const definitionsById = new Map(definitionRows.map((definition) => [definition.id, definition]));
  const targetAssignments = normalizeStoredAssignmentsForInsights(event.responsibilities);
  const targetRange = timeRange(event);
  const overlappingEvents = (sameDay as StoredEvent[])
    .filter((other) => other.id !== event.id)
    .map((other) => {
      const range = timeRange(other);
      const overlapStart = Math.max(targetRange.start, range.start);
      const overlapEnd = Math.min(targetRange.end, range.end);
      if (overlapEnd <= overlapStart) return null;
      return {
        eventId: other.id,
        title: other.title,
        date: other.date,
        time: other.time,
        durationMinutes: other.durationMinutes,
        definitionIds: normalizeStoredAssignmentsForInsights(other.responsibilities).map(
          (assignment) => assignment.definitionId,
        ),
        overlapStart: new Date(overlapStart).toISOString(),
        overlapEnd: new Date(overlapEnd).toISOString(),
        overlapMinutes: Math.round((overlapEnd - overlapStart) / 60_000),
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  const eventsForConflicts = [
    event,
    ...(sameDay as StoredEvent[]).filter((other) => other.id !== event.id),
  ].map((entry) => ({
    id: entry.id,
    title: entry.title,
    date: entry.date,
    time: entry.time,
    type: entry.type,
    durationMinutes: entry.durationMinutes,
    responsibilities: normalizeResponsibilities(entry.responsibilities ?? []),
  }));

  const conflicts: AssignmentConflict[] = [];
  const seen = new Set<string>();
  for (const assignment of targetAssignments) {
    const memberIds = assignment.assignees.flatMap((assignee) =>
      assignee.type === "member" && assignee.memberId ? [assignee.memberId] : [],
    );
    if (memberIds.length === 0) continue;
    const incompatible = new Set<string>(
      assignment.incompatibleDefinitionIds ??
        definitionsById.get(assignment.definitionId)?.incompatibleDefinitionIds ??
        [],
    );
    for (const definition of definitionRows) {
      if (
        definition.incompatibleDefinitionIds?.includes(assignment.definitionId) ||
        assignment.incompatibleDefinitionIds?.includes(definition.id)
      ) {
        incompatible.add(definition.id);
      }
    }
    const found = findAssignmentConflicts({
      events: eventsForConflicts,
      targetEvent: eventsForConflicts[0]!,
      memberIds,
      targetDefinitionId: assignment.definitionId,
      memberNameById,
      exclusiveDefinitionIds: [...incompatible],
    });
    for (const conflict of found) {
      const key = `${conflict.memberId}|${conflict.eventId}|${conflict.definitionId}|${conflict.reason}`;
      if (seen.has(key)) continue;
      seen.add(key);
      conflicts.push(conflict);
    }
  }

  return {
    eventId: event.id,
    date: event.date,
    time: event.time,
    durationMinutes: event.durationMinutes,
    overlappingEvents,
    conflicts,
    conflictCount: conflicts.length + overlappingEvents.length,
    hasConflicts: conflicts.length > 0 || overlappingEvents.length > 0,
    checkedMemberIds: [
      ...new Set(
        targetAssignments.flatMap((assignment) =>
          assignment.assignees.flatMap((assignee) =>
            assignee.type === "member" && assignee.memberId ? [assignee.memberId] : [],
          ),
        ),
      ),
    ],
    notes: [
      "member conflicts cover linked org members assigned to overlapping events or incompatible responsibilities on the same event.",
      "external/name-only assignees cannot be matched by identity and are excluded from member conflicts.",
    ],
  };
}

export async function getAgendaHistory(
  ctx: McpContext,
  input: {
    from?: string;
    to?: string;
    memberId?: string;
    definitionId?: string;
    type?: string;
    limit?: number;
  },
) {
  requirePermission(ctx, "agenda.access");
  if (input.memberId) {
    assertIdentifier(input.memberId, "member", "memberId");
    await resolveOrgMember(ctx, input.memberId, "memberId");
  }
  if (input.definitionId) {
    assertIdentifier(input.definitionId, "responsibilityDefinition", "definitionId");
    const definition = await ctx.db.responsibilityDefinition.findFirst({
      where: { id: input.definitionId },
      select: { id: true, label: true },
    });
    if (!definition) {
      throw new McpToolError(
        "NOT_FOUND",
        "Responsibility definition not found in this organization.",
        {
          entity: "responsibilityDefinition",
          identifier: input.definitionId,
          field: "definitionId",
          suggestedAction: "Call responsibilities_list and use an existing id.",
        },
      );
    }
  }
  const limit = Math.min(Math.max(input.limit ?? 30, 1), 100);
  const profile = await getOrgRuntimeProfile(ctx);
  const rows = (await ctx.db.agendaEvent.findMany({
    where: {
      deleted: false,
      ...(input.from ? { date: { gte: input.from } } : {}),
      ...(input.to ? { date: { ...(input.from ? { gte: input.from } : {}), lte: input.to } } : {}),
      ...(input.type ? { type: input.type } : {}),
    },
    orderBy: [{ date: "desc" }, { time: "desc" }],
    take: 500,
  })) as StoredEvent[];
  const memberNameById = await loadResponsibilityMemberNames(
    ctx,
    rows.map((row) => row.responsibilities),
  );
  const events = rows
    .map((row) => ({ raw: row, serialized: serializeEvent(row, memberNameById) }))
    .filter(({ serialized }) => {
      if (input.memberId) {
        const hasMember = serialized.responsibilities.some((responsibility) =>
          responsibility.assignees.some((assignee) => assignee.memberId === input.memberId),
        );
        if (!hasMember) return false;
      }
      if (input.definitionId) {
        const hasDefinition = serialized.responsibilities.some(
          (responsibility) => responsibility.definitionId === input.definitionId,
        );
        if (!hasDefinition) return false;
      }
      return true;
    })
    .slice(0, limit);
  const assignments = events.flatMap(({ serialized }) =>
    serialized.responsibilities
      .filter(
        (responsibility) =>
          !input.definitionId || responsibility.definitionId === input.definitionId,
      )
      .flatMap((responsibility) =>
        responsibility.assignees
          .filter((assignee) => !input.memberId || assignee.memberId === input.memberId)
          .map((assignee) => ({
            eventId: serialized.id,
            eventTitle: serialized.title,
            eventDate: serialized.date,
            eventTime: serialized.time,
            definitionId: responsibility.definitionId ?? null,
            categoryId: responsibility.categoryId ?? null,
            ruleId: responsibility.ruleId ?? null,
            source: responsibility.source ?? null,
            status: responsibility.status ?? "pending",
            assignee,
          })),
      ),
  );
  return {
    from: input.from ?? null,
    to: input.to ?? input.from ?? null,
    timezone: profile.timezone,
    events: events.map(({ serialized }) => serialized),
    assignments,
    count: events.length,
    assignmentCount: assignments.length,
    hint:
      events.length === 0
        ? "No matching agenda events. Widen from/to dates or omit memberId/definitionId filters."
        : "History returns saved event responsibilities, including manual and auto sources.",
  };
}
