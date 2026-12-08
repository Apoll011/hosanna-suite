// SPDX-License-Identifier: AGPL-3.0-only
import { can } from "../middleware/auth.js";
import type { AuthorizedUser } from "../types/express.js";
import { AppError } from "../utils/errors.js";
import { notifyOrg } from "../utils/notify.js";
import { prisma, type OrgScopedPrisma } from "../database/prisma.js";
import { syncCache } from "./syncCache.service.js";

type ResponseStatus = "pending" | "accepted" | "declined";

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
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

export async function automaticallyAccept(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { metadata: true } });
  return parseMetadata(user?.metadata ?? null).automaticallyAcceptResponsibilityAssignments === true;
}

export async function initializeAssignees<T>(
  assignees: T[],
  orgId: string,
  assignedByUserId: string,
): Promise<T[]> {
  const members = assignees.flatMap((raw) => {
    const item = object(raw);
    return item.type === "member" && typeof item.memberId === "string"
      ? [{ raw, memberId: item.memberId }]
      : [];
  });
  const rows = await prisma.member.findMany({
    where: { organizationId: orgId, id: { in: members.map((entry) => entry.memberId) } },
    select: { id: true, userId: true, user: { select: { metadata: true } } },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return assignees.map((raw) => {
    const item = object(raw);
    if (
      item.type !== "member" ||
      typeof item.memberId !== "string" ||
      item.responseStatus === "pending" ||
      item.responseStatus === "accepted" ||
      item.responseStatus === "declined"
    ) return raw;
    const member = byId.get(item.memberId);
    if (!member) return raw;
    const accepted = parseMetadata(member.user.metadata).automaticallyAcceptResponsibilityAssignments === true;
    return {
      ...item,
      responseStatus: accepted ? "accepted" : "pending",
      ...(accepted ? { responseAt: new Date().toISOString() } : {}),
      assignedByUserId,
    } as T;
  });
}

export class AssignmentRequestService {
  constructor(
    private readonly db: OrgScopedPrisma,
    private readonly orgId: string,
    private readonly user: AuthorizedUser,
  ) {}

  async list() {
    const member = await prisma.member.findUnique({
      where: { organizationId_userId: { organizationId: this.orgId, userId: this.user.id } },
      select: { id: true },
    });
    if (!member) return [];
    const events = await this.db.agendaEvent.findMany({
      where: { deleted: false },
      include: { linkedService: { select: { name: true } } },
      orderBy: [{ date: "asc" }, { time: "asc" }],
    });
    return events.flatMap((event) => {
      const responsibilities = Array.isArray(event.responsibilities) ? event.responsibilities : [];
      return responsibilities.flatMap((value) => {
        const responsibility = object(value);
        const assignees = Array.isArray(responsibility.assignees) ? responsibility.assignees : [];
        return assignees.flatMap((assigneeValue) => {
          const assignee = object(assigneeValue);
          if (assignee.type !== "member" || assignee.memberId !== member.id) return [];
          const responseStatus = assignee.responseStatus === "accepted" || assignee.responseStatus === "declined"
            ? assignee.responseStatus
            : "pending";
          return [{
            eventId: event.id,
            eventTitle: event.title,
            eventDate: event.date,
            serviceName: event.linkedService?.name ?? null,
            responsibilityId: responsibility.id,
            responsibilityName: responsibility.definitionId,
            responseStatus,
            createdAt: event.createdAt,
            assignedByUserId: typeof assignee.assignedByUserId === "string" ? assignee.assignedByUserId : null,
          }];
        });
      });
    });
  }

  async respond(eventId: string, responsibilityId: string, responseStatus: Exclude<ResponseStatus, "pending">) {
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
    const assignees = Array.isArray(responsibility.assignees) ? [...responsibility.assignees] : [];
    const assigneeIndex = assignees.findIndex((value) => {
      const assignee = object(value);
      return assignee.type === "member" && assignee.memberId === member?.id;
    });
    if (assigneeIndex < 0) throw AppError.forbidden();
    const assignee = object(assignees[assigneeIndex]);
    if (
      assignee.memberId !== member?.id &&
      (!can(this.user, "agenda.update") || typeof assignee.memberId !== "string")
    ) throw AppError.forbidden();
    const current = assignee.responseStatus === "accepted" || assignee.responseStatus === "declined"
      ? assignee.responseStatus
      : "pending";
    if (current !== "pending") return { eventId, responsibilityId, responseStatus: current };
    assignees[assigneeIndex] = { ...assignee, responseStatus, responseAt: new Date().toISOString() };
    rows[index] = { ...responsibility, assignees };
    const updated = await this.db.agendaEvent.updateMany({
      where: { id: eventId, updatedAt: event.updatedAt },
      data: { responsibilities: rows },
    });
    if (!updated.count) throw AppError.conflict();
    await syncCache.invalidate(this.orgId, "agendaEvents");
    const actor = await prisma.user.findUnique({ where: { id: this.user.id }, select: { name: true } });
    await notifyOrg({
      organizationId: this.orgId,
      roles: ["planning.coordinator", "planning.administrator"],
      type: `assignment.${responseStatus}`,
      title: `Assignment ${responseStatus}`,
      description: `${actor?.name ?? "A member"} ${responseStatus} ${String(responsibility.definitionId)} for ${event.title}.`,
      href: `/events/${eventId}`,
    });
    return { eventId, responsibilityId, responseStatus };
  }
}
