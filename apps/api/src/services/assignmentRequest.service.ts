// SPDX-License-Identifier: AGPL-3.0-only
import type { AuthorizedUser } from "../types/express.js";
import { AppError } from "../utils/errors.js";
import { notifyOrg, notifyUser, notifyUserStrict } from "../utils/notify.js";
import { prisma, type OrgScopedPrisma } from "../database/prisma.js";
import { DEFAULT_LOCALE, t } from "../lib/i18n.js";
import { syncCache } from "./syncCache.service.js";

export type AssignmentResponseStatus = "pending" | "accepted" | "declined";

type AssignmentRecord = Record<string, unknown> & {
  assignees: unknown[];
  status?: AssignmentResponseStatus;
};

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function parseMetadata(value: string | null): Record<string, unknown> {
  if (!value) return {};
  try {
    return object(JSON.parse(value));
  } catch {
    return {};
  }
}

function readResponseStatus(value: unknown): AssignmentResponseStatus {
  return value === "accepted" || value === "declined" ? value : "pending";
}

function memberAssignee(value: unknown) {
  const assignee = object(value);
  return assignee.type === "member" && typeof assignee.memberId === "string"
    ? { assignee, memberId: assignee.memberId }
    : null;
}

export function aggregateAssignmentStatus(
  assignees: unknown[],
  fallback: AssignmentResponseStatus = "pending",
): AssignmentResponseStatus {
  const memberStatuses = assignees
    .map(memberAssignee)
    .flatMap((entry) => (entry ? [readResponseStatus(entry.assignee.responseStatus)] : []));
  if (memberStatuses.length === 0) return fallback;
  if (memberStatuses.includes("declined")) return "declined";
  return memberStatuses.every((status) => status === "accepted") ? "accepted" : "pending";
}

export async function initializeAssignees<T>(
  assignees: T[],
  orgId: string,
  assignedByUserId: string,
  fallbackStatus?: AssignmentResponseStatus,
): Promise<T[]> {
  const members = assignees.flatMap((raw) => {
    const entry = memberAssignee(raw);
    return entry ? [entry] : [];
  });
  const rows = await prisma.member.findMany({
    where: { organizationId: orgId, id: { in: members.map((entry) => entry.memberId) } },
    select: { id: true, userId: true, user: { select: { metadata: true } } },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return assignees.map((raw) => {
    const entry = memberAssignee(raw);
    if (!entry || entry.assignee.responseStatus !== undefined) return raw;
    const member = byId.get(entry.memberId);
    if (!member) return raw;
    const accepted =
      fallbackStatus === "accepted" ||
      (fallbackStatus !== "declined" &&
        parseMetadata(member.user.metadata).automaticallyAcceptResponsibilityAssignments === true);
    return {
      ...entry.assignee,
      responseStatus: accepted
        ? "accepted"
        : fallbackStatus === "declined"
          ? "declined"
          : "pending",
      ...(accepted || fallbackStatus === "declined"
        ? { responseAt: new Date().toISOString() }
        : {}),
      assignedByUserId,
    } as T;
  });
}

export function mergeAssigneeResponseState<T>(
  assignees: T[],
  previous: unknown[] | undefined,
): T[] {
  if (!previous?.length) return assignees;
  const previousByMemberId = new Map(
    previous.flatMap((value) => {
      const entry = memberAssignee(value);
      return entry ? [[entry.memberId, entry.assignee] as const] : [];
    }),
  );
  return assignees.map((raw) => {
    const entry = memberAssignee(raw);
    if (!entry) return raw;
    const prior = previousByMemberId.get(entry.memberId);
    return prior ? ({ ...entry.assignee, ...prior } as T) : raw;
  });
}

export async function initializeAssignmentResponses<T extends AssignmentRecord>(
  responsibilities: T[],
  orgId: string,
  assignedByUserId: string,
): Promise<T[]> {
  return Promise.all(
    responsibilities.map(async (responsibility) => {
      const hasResponseState = responsibility.assignees.some(
        (value) => memberAssignee(value)?.assignee.responseStatus !== undefined,
      );
      const assignees = await initializeAssignees(
        responsibility.assignees,
        orgId,
        assignedByUserId,
        hasResponseState ? undefined : responsibility.status,
      );
      return {
        ...responsibility,
        assignees,
        status: aggregateAssignmentStatus(assignees, responsibility.status ?? "pending"),
      };
    }),
  );
}

export type PendingAssignmentRequest = {
  eventId: string;
  responsibilityId: string;
  memberId: string;
  userId: string;
};

export type NotifyPendingAssigneesResult = {
  requested: PendingAssignmentRequest[];
  alreadyRequested: PendingAssignmentRequest[];
  failed: Array<{ eventId: string; responsibilityId: string; memberId: string; error: string }>;
};

type NotificationClaim = {
  scoped: boolean;
  eventId: string;
  responsibilityId: string;
  memberId: string;
  userId: string;
};

function isUniqueViolation(error: unknown): boolean {
  return !!error && typeof error === "object" && (error as { code?: unknown }).code === "P2002";
}

async function claimAssignmentRequest(input: {
  organizationId: string;
  eventId?: string;
  responsibilityId?: string;
  memberId: string;
  userId: string;
}): Promise<NotificationClaim | null> {
  const eventId = input.eventId?.trim() ?? "";
  const responsibilityId = input.responsibilityId?.trim() ?? "";
  if (!eventId || !responsibilityId) {
    return {
      scoped: false,
      eventId,
      responsibilityId,
      memberId: input.memberId,
      userId: input.userId,
    };
  }

  const existing = await prisma.assignmentRequestNotification.findUnique({
    where: {
      eventId_responsibilityId_memberId: {
        eventId,
        responsibilityId,
        memberId: input.memberId,
      },
    },
    select: { id: true },
  });
  if (existing) return null;

  try {
    await prisma.assignmentRequestNotification.create({
      data: {
        organizationId: input.organizationId,
        eventId,
        responsibilityId,
        memberId: input.memberId,
        userId: input.userId,
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) return null;
    throw error;
  }

  return {
    scoped: true,
    eventId,
    responsibilityId,
    memberId: input.memberId,
    userId: input.userId,
  };
}

async function releaseAssignmentRequest(claim: NotificationClaim): Promise<void> {
  if (!claim.scoped) return;
  try {
    await prisma.assignmentRequestNotification.deleteMany({
      where: {
        eventId: claim.eventId,
        responsibilityId: claim.responsibilityId,
        memberId: claim.memberId,
      },
    });
  } catch (error) {
    console.error("[assignment-request] failed to release notification claim:", error);
  }
}

export async function notifyPendingAssignees(input: {
  organizationId: string;
  eventId?: string;
  responsibilityId?: string;
  assignees: unknown[];
  responsibility: string;
  eventTitle: string;
  href: string;
  locale?: string;
  onlyMemberIds?: string[];
  notify?: (payload: {
    userId: string;
    type: string;
    title: string;
    description?: string;
    href?: string;
    data?: Record<string, string>;
  }) => Promise<void>;
}): Promise<NotifyPendingAssigneesResult> {
  const result: NotifyPendingAssigneesResult = {
    requested: [],
    alreadyRequested: [],
    failed: [],
  };
  const only = input.onlyMemberIds ? new Set(input.onlyMemberIds) : null;
  const pendingMemberIds = [
    ...new Set(
      input.assignees.flatMap((value) => {
        const entry = memberAssignee(value);
        return entry &&
          readResponseStatus(entry.assignee.responseStatus) === "pending" &&
          (!only || only.has(entry.memberId))
          ? [entry.memberId]
          : [];
      }),
    ),
  ];
  if (pendingMemberIds.length === 0) return result;

  const members = await prisma.member.findMany({
    where: { organizationId: input.organizationId, id: { in: pendingMemberIds } },
    select: { id: true, userId: true },
  });
  const recipients = members.flatMap((member) =>
    typeof member.id === "string" && typeof member.userId === "string"
      ? [{ memberId: member.id, userId: member.userId }]
      : [],
  );
  const locale = input.locale ?? DEFAULT_LOCALE;
  const notify = input.notify ?? notifyUserStrict;
  const data = {
    ...(input.eventId ? { eventId: input.eventId } : {}),
    ...(input.responsibilityId ? { responsibilityId: input.responsibilityId } : {}),
  };

  for (const recipient of recipients) {
    let claim: NotificationClaim | null = null;
    try {
      claim = await claimAssignmentRequest({
        organizationId: input.organizationId,
        eventId: input.eventId,
        responsibilityId: input.responsibilityId,
        memberId: recipient.memberId,
        userId: recipient.userId,
      });
      if (!claim) {
        result.alreadyRequested.push({
          eventId: input.eventId ?? "",
          responsibilityId: input.responsibilityId ?? "",
          memberId: recipient.memberId,
          userId: recipient.userId,
        });
        continue;
      }
      await notify({
        userId: recipient.userId,
        type: "assignment.requested",
        title: t(locale, "notification.assignment_requested_title"),
        description: t(locale, "notification.assignment_requested_description", {
          responsibility: input.responsibility,
          event: input.eventTitle,
        }),
        href: input.href,
        ...(Object.keys(data).length > 0 ? { data } : {}),
      });
      result.requested.push({
        eventId: input.eventId ?? "",
        responsibilityId: input.responsibilityId ?? "",
        memberId: recipient.memberId,
        userId: recipient.userId,
      });
    } catch (error) {
      if (claim) await releaseAssignmentRequest(claim);
      result.failed.push({
        eventId: input.eventId ?? "",
        responsibilityId: input.responsibilityId ?? "",
        memberId: recipient.memberId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return result;
}

export type NotifyPendingAssignmentsResult = {
  eventId: string;
  requested: number;
  alreadyRequested: number;
  failed: Array<{ responsibilityId: string; memberId: string; error: string }>;
  notifiedAssignments: Array<{
    eventId: string;
    responsibilityId: string;
    memberId: string;
  }>;
  alreadyRequestedAssignments: Array<{
    eventId: string;
    responsibilityId: string;
    memberId: string;
  }>;
  responsibilities: Array<{
    responsibilityId: string;
    responsibilityName: string;
    requested: number;
    alreadyRequested: number;
    failed: number;
  }>;
};

export class AssignmentRequestService {
  constructor(
    private readonly db: OrgScopedPrisma,
    private readonly orgId: string,
    private readonly user: AuthorizedUser,
    private readonly locale: string = DEFAULT_LOCALE,
  ) {}

  async list() {
    const member = await prisma.member.findUnique({
      where: { organizationId_userId: { organizationId: this.orgId, userId: this.user.id } },
      select: { id: true },
    });
    if (!member) return [];
    const events = await this.db.agendaEvent.findMany({
      where: { deleted: false },
      include: { linkedService: { select: { id: true, name: true } } },
      orderBy: [{ date: "asc" }, { time: "asc" }],
    });
    const definitionIds = [
      ...new Set(
        events.flatMap((event) =>
          (Array.isArray(event.responsibilities) ? event.responsibilities : []).flatMap((value) => {
            const definitionId = object(value).definitionId;
            return typeof definitionId === "string" ? [definitionId] : [];
          }),
        ),
      ),
    ];
    const definitions = await this.db.responsibilityDefinition.findMany({
      where: { id: { in: definitionIds } },
      select: { id: true, label: true, description: true },
    });
    const labelById = new Map(definitions.map((definition) => [definition.id, definition.label]));
    const descriptionById = new Map(
      definitions.map((definition) => [definition.id, definition.description]),
    );
    const assignerIds = [
      ...new Set(
        events.flatMap((event) =>
          (Array.isArray(event.responsibilities) ? event.responsibilities : []).flatMap((value) => {
            const assignees = object(value).assignees;
            return Array.isArray(assignees)
              ? assignees.flatMap((assignee) => {
                  const assignedByUserId = object(assignee).assignedByUserId;
                  return typeof assignedByUserId === "string" ? [assignedByUserId] : [];
                })
              : [];
          }),
        ),
      ),
    ];
    const assigners = await prisma.user.findMany({
      where: { id: { in: assignerIds } },
      select: { id: true, name: true },
    });
    const assignerNameById = new Map(assigners.map((assigner) => [assigner.id, assigner.name]));

    return events.flatMap((event) =>
      (Array.isArray(event.responsibilities) ? event.responsibilities : []).flatMap((value) => {
        const responsibility = object(value);
        const assignees = Array.isArray(responsibility.assignees) ? responsibility.assignees : [];
        return assignees.flatMap((assigneeValue) => {
          const entry = memberAssignee(assigneeValue);
          if (!entry || entry.memberId !== member.id) return [];
          const assignedByUserId =
            typeof entry.assignee.assignedByUserId === "string"
              ? entry.assignee.assignedByUserId
              : null;
          return [
            {
              eventId: event.id,
              eventTitle: event.title,
              eventDate: event.date,
              eventTime: event.time,
              serviceId: event.linkedService?.id ?? null,
              serviceName: event.linkedService?.name ?? null,
              responsibilityId: String(responsibility.id ?? ""),
              responsibilityName:
                labelById.get(String(responsibility.definitionId ?? "")) ??
                String(responsibility.definitionId ?? ""),
              responsibilityDescription:
                descriptionById.get(String(responsibility.definitionId ?? "")) ?? null,
              responseStatus: readResponseStatus(entry.assignee.responseStatus),
              responseAt:
                typeof entry.assignee.responseAt === "string" ? entry.assignee.responseAt : null,
              createdAt: event.createdAt.toISOString(),
              assignedByUserId,
              assignedByName: assignedByUserId
                ? (assignerNameById.get(assignedByUserId) ?? null)
                : null,
            },
          ];
        });
      }),
    );
  }

  protected deliverPendingAssignees(
    input: Parameters<typeof notifyPendingAssignees>[0],
  ): Promise<NotifyPendingAssigneesResult> {
    return notifyPendingAssignees(input);
  }

  async notifyPending(eventId: string): Promise<NotifyPendingAssignmentsResult> {
    const event = await this.db.agendaEvent.findFirst({
      where: { id: eventId, deleted: false },
    });
    if (!event) throw AppError.notFound("AGENDA_EVENT_NOT_FOUND", "Agenda event not found.");

    const responsibilities = Array.isArray(event.responsibilities) ? event.responsibilities : [];
    const definitionIds = [
      ...new Set(
        responsibilities.flatMap((value) => {
          const definitionId = object(value).definitionId;
          return typeof definitionId === "string" ? [definitionId] : [];
        }),
      ),
    ];
    const definitions = await this.db.responsibilityDefinition.findMany({
      where: { id: { in: definitionIds } },
      select: { id: true, label: true },
    });
    const labelById = new Map(definitions.map((definition) => [definition.id, definition.label]));

    const result: NotifyPendingAssignmentsResult = {
      eventId: event.id,
      requested: 0,
      alreadyRequested: 0,
      failed: [],
      notifiedAssignments: [],
      alreadyRequestedAssignments: [],
      responsibilities: [],
    };

    for (const value of responsibilities) {
      const responsibility = object(value);
      const responsibilityId = typeof responsibility.id === "string" ? responsibility.id : "";
      const definitionId =
        typeof responsibility.definitionId === "string" ? responsibility.definitionId : "";
      const responsibilityName = labelById.get(definitionId) ?? (definitionId || "Responsibility");
      const assignees = Array.isArray(responsibility.assignees) ? responsibility.assignees : [];
      if (!responsibilityId) {
        const error = "Responsibility has no stable id; notification skipped.";
        result.failed.push({ responsibilityId: "", memberId: "", error });
        result.responsibilities.push({
          responsibilityId: "",
          responsibilityName,
          requested: 0,
          alreadyRequested: 0,
          failed: 1,
        });
        continue;
      }
      const fallbackStatus =
        responsibility.status === "accepted" ||
        responsibility.status === "declined" ||
        responsibility.status === "pending"
          ? responsibility.status
          : undefined;
      const hasResponseState = assignees.some(
        (assignee) => memberAssignee(assignee)?.assignee.responseStatus !== undefined,
      );
      const initialized = await initializeAssignees(
        assignees,
        this.orgId,
        this.user.id,
        hasResponseState ? undefined : fallbackStatus,
      );

      const outcome = await this.deliverPendingAssignees({
        organizationId: this.orgId,
        eventId: event.id,
        responsibilityId,
        assignees: initialized,
        responsibility: responsibilityName,
        eventTitle: event.title,
        href: "/account/assignment-requests",
        locale: this.locale,
        notify: notifyUserStrict,
      });

      result.requested += outcome.requested.length;
      result.alreadyRequested += outcome.alreadyRequested.length;
      result.notifiedAssignments.push(
        ...outcome.requested.map((entry) => ({
          eventId: event.id,
          responsibilityId: entry.responsibilityId,
          memberId: entry.memberId,
        })),
      );
      result.alreadyRequestedAssignments.push(
        ...outcome.alreadyRequested.map((entry) => ({
          eventId: event.id,
          responsibilityId: entry.responsibilityId,
          memberId: entry.memberId,
        })),
      );
      result.failed.push(
        ...outcome.failed.map((entry) => ({
          responsibilityId: entry.responsibilityId,
          memberId: entry.memberId,
          error: entry.error,
        })),
      );
      result.responsibilities.push({
        responsibilityId,
        responsibilityName,
        requested: outcome.requested.length,
        alreadyRequested: outcome.alreadyRequested.length,
        failed: outcome.failed.length,
      });
    }

    return result;
  }

  async respond(
    eventId: string,
    responsibilityId: string,
    responseStatus: Exclude<AssignmentResponseStatus, "pending">,
  ) {
    const event = await this.db.agendaEvent.findFirst({ where: { id: eventId, deleted: false } });
    if (!event) throw AppError.notFound("AGENDA_EVENT_NOT_FOUND", "Agenda event not found.");
    const rows = Array.isArray(event.responsibilities) ? [...event.responsibilities] : [];
    const index = rows.findIndex((value) => object(value).id === responsibilityId);
    if (index < 0) throw AppError.notFound("RESPONSIBILITY_NOT_FOUND", "Assignment not found.");
    const responsibility = object(rows[index]);
    const member = await prisma.member.findUnique({
      where: { organizationId_userId: { organizationId: this.orgId, userId: this.user.id } },
      select: { id: true },
    });
    if (!member) throw AppError.forbidden();
    const assignees = Array.isArray(responsibility.assignees) ? [...responsibility.assignees] : [];
    const assigneeIndex = assignees.findIndex((value) => {
      const entry = memberAssignee(value);
      return entry?.memberId === member.id;
    });
    if (assigneeIndex < 0) throw AppError.forbidden();
    const assignee = object(assignees[assigneeIndex]);
    const current = readResponseStatus(assignee.responseStatus);
    if (current === "accepted" || current === "declined") {
      return { eventId, responsibilityId, responseStatus: current };
    }
    assignees[assigneeIndex] = {
      ...assignee,
      responseStatus,
      responseAt: new Date().toISOString(),
    };
    rows[index] = {
      ...responsibility,
      assignees,
      status: aggregateAssignmentStatus(assignees),
    };
    const updated = await this.db.agendaEvent.updateMany({
      where: { id: eventId, updatedAt: event.updatedAt },
      data: { responsibilities: rows },
    });
    if (!updated.count) throw AppError.conflict();
    await syncCache.invalidate(this.orgId, "agendaEvents");
    try {
      await prisma.assignmentRequestNotification.deleteMany({
        where: { eventId, responsibilityId, memberId: member.id },
      });
    } catch (error) {
      console.error("[assignment-request] failed to clear notification ledger:", error);
    }
    await this.notifyResponse(event, responsibility, assignee, responseStatus);
    return { eventId, responsibilityId, responseStatus };
  }

  protected async notifyResponse(
    event: { id: string; title: string; linkedServiceId: string | null },
    responsibility: Record<string, unknown>,
    assignee: Record<string, unknown>,
    responseStatus: Exclude<AssignmentResponseStatus, "pending">,
  ) {
    const [actor, definition] = await Promise.all([
      prisma.user.findUnique({ where: { id: this.user.id }, select: { name: true } }),
      prisma.responsibilityDefinition.findFirst({
        where: { id: String(responsibility.definitionId ?? "") },
        select: { label: true },
      }),
    ]);
    const label = definition?.label ?? String(responsibility.definitionId ?? "Responsibility");
    const actorName = actor?.name ?? "A member";
    const title = t(this.locale, `notification.assignment_${responseStatus}_title`);
    const description = t(this.locale, `notification.assignment_${responseStatus}_description`, {
      name: actorName,
      responsibility: label,
      event: event.title,
    });
    const href = event.linkedServiceId
      ? `/services/${event.linkedServiceId}?tab=responsibilities`
      : `/events/${event.id}`;
    await notifyOrg({
      organizationId: this.orgId,
      roles: ["planning.coordinator", "planning.administrator"],
      type: `assignment.${responseStatus}`,
      title,
      description,
      href,
    });
    const assignedByUserId = object(assignee).assignedByUserId;
    if (typeof assignedByUserId === "string") {
      await notifyUser({
        userId: assignedByUserId,
        type: `assignment.${responseStatus}`,
        title,
        description,
        href,
      });
    }
  }
}
