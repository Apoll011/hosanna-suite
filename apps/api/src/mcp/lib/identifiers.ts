// SPDX-License-Identifier: AGPL-3.0-only
import { z } from "zod";
import type { McpContext } from "../context.js";
import { McpToolError } from "./toolErrors.js";

const IDENTIFIER_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export const identifierSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Entity id exactly as returned by the API (UUID, evt-…, Better Auth member id, etc.)");

export const optionalIdentifierSchema = identifierSchema.optional();

export function isValidIdentifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER_RE.test(value.trim()) && value === value.trim();
}

export function assertIdentifier(value: string, entity: string, field = "id"): string {
  if (!isValidIdentifier(value)) {
    throw new McpToolError("INVALID_IDENTIFIER", `Invalid ${entity} identifier.`, {
      entity,
      identifier: value,
      field,
      details: { field, value },
      suggestedAction:
        "Use the exact identifier returned by the matching list/get tool. Do not invent, strip, or reformat ids.",
    });
  }
  return value;
}

/** Candidate stored ids for an agenda event, exact id first. */
export function eventIdCandidates(eventId: string): string[] {
  const candidates = [eventId];
  if (eventId.startsWith("evt-")) {
    const stripped = eventId.slice(4);
    if (stripped) candidates.push(stripped);
  } else if (/^[0-9a-fA-F-]{36}$/.test(eventId)) {
    candidates.push(`evt-${eventId}`);
  }
  return candidates;
}

export async function findAgendaEventById<T extends Record<string, unknown>>(
  ctx: McpContext,
  eventId: string,
  opts?: { select?: unknown; includeDeleted?: boolean },
): Promise<T | null> {
  assertIdentifier(eventId, "agendaEvent", "eventId");
  const db = ctx.db.agendaEvent as unknown as {
    findFirst: (args: Record<string, unknown>) => Promise<T | null>;
  };
  for (const candidate of eventIdCandidates(eventId)) {
    const row = await db.findFirst({
      where: {
        id: candidate,
        ...(opts?.includeDeleted ? {} : { deleted: false }),
      },
      ...(opts?.select ? { select: opts.select } : {}),
    });
    if (row) return row;
  }
  return null;
}

export async function loadAgendaEvent<T extends Record<string, unknown>>(
  ctx: McpContext,
  eventId: string,
  opts?: { select?: unknown; includeDeleted?: boolean },
): Promise<T> {
  const event = await findAgendaEventById<T>(ctx, eventId, opts);
  if (!event) {
    throw new McpToolError("NOT_FOUND", "Agenda event not found.", {
      entity: "agendaEvent",
      identifier: eventId,
      field: "eventId",
      details: { eventId, organizationId: ctx.orgId },
      suggestedAction:
        "Call agenda_list and use event.id exactly as returned (for example evt-<uuid>).",
    });
  }
  return event;
}

export async function loadAgendaEventWithDeleteState<T extends Record<string, unknown>>(
  ctx: McpContext,
  eventId: string,
): Promise<{ event: T; deleted: boolean }> {
  const event = await loadAgendaEvent<T>(ctx, eventId, { includeDeleted: true });
  return { event, deleted: Boolean((event as { deleted?: unknown }).deleted) };
}

export type ResolvedOrgMember = {
  memberId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
};

export async function resolveOrgMembers(
  ctx: McpContext,
  memberIds: string[],
  opts?: { field?: string; allowEmpty?: boolean },
): Promise<ResolvedOrgMember[]> {
  const unique: string[] = [];
  for (const raw of memberIds) {
    const id = assertIdentifier(raw, "member", opts?.field ?? "memberId");
    if (!unique.includes(id)) unique.push(id);
  }
  if (unique.length === 0) {
    if (opts?.allowEmpty) return [];
    throw new McpToolError("INVALID_INPUT", "At least one member id is required.", {
      entity: "member",
      field: opts?.field ?? "memberId",
      suggestedAction: "Pass memberId/memberIds from members_list or me.",
    });
  }
  const db = ctx.db.member as unknown as {
    findMany: (args: Record<string, unknown>) => Promise<
      Array<{
        id: string;
        userId: string;
        role?: string;
        user?: { name?: string | null; email?: string | null } | null;
      }>
    >;
  };
  const rows = await db.findMany({
    where: { organizationId: ctx.orgId, id: { in: unique } },
    select: {
      id: true,
      userId: true,
      role: true,
      user: { select: { name: true, email: true } },
    },
  });
  const found = new Map(rows.map((row) => [row.id, row]));
  const missing = unique.filter((id) => !found.has(id));
  if (missing.length > 0) {
    throw new McpToolError(
      "MEMBER_NOT_IN_ORGANISATION",
      "One or more members do not belong to the active organization.",
      {
        entity: "member",
        identifier: missing[0],
        field: opts?.field ?? "memberId",
        details: { missingMemberIds: missing, memberIds: unique },
        suggestedAction:
          "Call members_list for the active organization and use memberId values from that list, or assign a name-only external guest with externalNames.",
      },
    );
  }
  return unique.map((id) => {
    const row = found.get(id)!;
    return {
      memberId: row.id,
      userId: row.userId,
      name: row.user?.name?.trim() || row.id,
      email: row.user?.email ?? "",
      role: row.role ?? "member",
    };
  });
}

export async function resolveOrgMember(
  ctx: McpContext,
  memberId: string,
  field = "memberId",
): Promise<ResolvedOrgMember> {
  const [member] = await resolveOrgMembers(ctx, [memberId], { field });
  return member!;
}

export type OrgRuntimeProfile = {
  id: string;
  name: string | null;
  slug: string | null;
  locale: string;
  timezone: string;
  metadata: Record<string, unknown>;
};

export async function getOrgRuntimeProfile(ctx: McpContext): Promise<OrgRuntimeProfile> {
  const db = ctx.db.organization as unknown as {
    findUnique?: (args: Record<string, unknown>) => Promise<{
      id: string;
      name?: string | null;
      slug?: string | null;
      metadata?: unknown;
    } | null>;
  };
  let row: { id: string; name?: string | null; slug?: string | null; metadata?: unknown } | null =
    null;
  try {
    row = db?.findUnique
      ? await db.findUnique({
          where: { id: ctx.orgId },
          select: { id: true, name: true, slug: true, metadata: true },
        })
      : null;
  } catch {
    row = null;
  }
  let meta: Record<string, unknown> = {};
  try {
    const parsed =
      typeof row?.metadata === "string" ? JSON.parse(row.metadata) : (row?.metadata ?? {});
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      meta = parsed as Record<string, unknown>;
    }
  } catch {
    meta = {};
  }
  const settings = (meta.settings ?? {}) as Record<string, unknown>;
  const general = (settings.general ?? {}) as Record<string, unknown>;
  const locale =
    typeof general.locale === "string"
      ? general.locale
      : typeof meta.locale === "string"
        ? meta.locale
        : ctx.locale;
  const timezone =
    typeof general.timezone === "string" && general.timezone.trim()
      ? general.timezone.trim()
      : "Europe/Lisbon";
  return {
    id: row?.id ?? ctx.orgId,
    name: row?.name ?? null,
    slug: row?.slug ?? null,
    locale,
    timezone,
    metadata: meta,
  };
}

export function normalizeComparableName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();
}

export async function updateAgendaEventCas<T extends Record<string, unknown>>(
  ctx: McpContext,
  current: { id: string; updatedAt: Date },
  data: Record<string, unknown>,
): Promise<T> {
  const db = ctx.db.agendaEvent as unknown as {
    updateMany?: (args: Record<string, unknown>) => Promise<{ count: number }>;
    update: (args: Record<string, unknown>) => Promise<T>;
    findFirst: (args: Record<string, unknown>) => Promise<T | null>;
  };
  if (typeof db.updateMany === "function") {
    const result = await db.updateMany({
      where: { id: current.id, deleted: false, updatedAt: current.updatedAt },
      data,
    });
    if (result.count === 0) {
      const latest = await findAgendaEventById<Record<string, unknown>>(ctx, current.id);
      throw new McpToolError(
        "CONCURRENT_MODIFICATION",
        "Agenda event changed after it was read. Reload and retry with the current updatedAt.",
        {
          entity: "agendaEvent",
          identifier: current.id,
          field: "eventId",
          retryable: true,
          current: latest,
          details: { eventId: current.id, expectedUpdatedAt: current.updatedAt.toISOString() },
          suggestedAction:
            "Fetch agenda_get again, re-apply only the intended changes, and retry using the fresh updatedAt.",
        },
      );
    }
    const updated = await db.findFirst({ where: { id: current.id } });
    if (!updated) {
      throw new McpToolError("NOT_FOUND", "Agenda event not found after update.", {
        entity: "agendaEvent",
        identifier: current.id,
        field: "eventId",
      });
    }
    return updated;
  }
  return db.update({ where: { id: current.id }, data });
}

export function requireUpdatedAt(
  value: string | undefined,
  entity: string,
  field = "updatedAt",
): Date {
  if (!value) {
    throw new McpToolError("INVALID_INPUT", `${field} is required for optimistic concurrency.`, {
      entity,
      field,
      suggestedAction: `Read the entity first and pass its current ${field}.`,
    });
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new McpToolError("INVALID_INPUT", `${field} must be an ISO timestamp.`, {
      entity,
      field,
      identifier: value,
      details: { value },
    });
  }
  return parsed;
}
