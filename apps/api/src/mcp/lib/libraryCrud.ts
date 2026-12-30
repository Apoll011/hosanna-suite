// SPDX-License-Identifier: AGPL-3.0-only
import { randomUUID } from "node:crypto";
import type { McpContext } from "../context.js";
import {
  folders as folderService,
  requirePermission,
  requireWriteEntitlement,
} from "../context.js";
import { syncCache } from "../../services/syncCache.service.js";
import { initializeAssignmentResponses } from "../../services/assignmentRequest.service.js";
import {
  loadResponsibilityMemberNames,
  normalizeResponsibilities,
  type OrgResponsibility,
} from "./orgDirectory.js";
import {
  assertIdentifier,
  loadAgendaEvent,
  findAgendaEventById,
  updateAgendaEventCas,
} from "./identifiers.js";
import { McpToolError } from "./toolErrors.js";

const PURGE_MS = 30 * 24 * 60 * 60 * 1000;
const DEFAULT_REMINDER = { enabled: false, label: "" };

function purgeAt() {
  return new Date(Date.now() + PURGE_MS);
}

function serializeFolder(f: {
  id: string;
  name: string;
  parentId: string | null;
  color?: string;
  icon?: string;
  updatedAt: Date;
}) {
  return {
    id: f.id,
    name: f.name,
    parentId: f.parentId,
    color: f.color,
    icon: f.icon,
    updatedAt: f.updatedAt.toISOString(),
  };
}

function serializeCollection(c: {
  id: string;
  name: string;
  description: string | null;
  color?: string;
  icon?: string;
  updatedAt: Date;
  songs?: { id: string }[];
  _count?: { songs: number };
}) {
  return {
    id: c.id,
    name: c.name,
    description: c.description,
    color: c.color,
    icon: c.icon,
    songCount: c._count?.songs ?? c.songs?.length ?? 0,
    updatedAt: c.updatedAt.toISOString(),
  };
}

function serializeAgenda(
  e: {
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
    reminder?: unknown;
    updatedAt: Date;
  },
  memberNameById?: ReadonlyMap<string, string>,
) {
  return {
    id: e.id,
    title: e.title,
    date: e.date,
    time: e.time,
    type: e.type,
    durationMinutes: e.durationMinutes,
    location: e.location,
    notes: e.notes,
    linkedServiceId: e.linkedServiceId,
    responsibilities: normalizeResponsibilities(e.responsibilities ?? [], memberNameById),
    reminder: e.reminder ?? DEFAULT_REMINDER,
    updatedAt: e.updatedAt.toISOString(),
  };
}

// ── Folders ────────────────────────────────────────────────────────────────

export async function listFolders(ctx: McpContext, parentId?: string | null) {
  requirePermission(ctx, "folder.access");
  const folders = await ctx.db.folder.findMany({
    where: {
      deleted: false,
      ...(parentId !== undefined ? { parentId } : {}),
    },
    select: {
      id: true,
      name: true,
      parentId: true,
      color: true,
      icon: true,
      updatedAt: true,
    },
    orderBy: { name: "asc" },
    take: 200,
  });
  return { folders: folders.map(serializeFolder), count: folders.length };
}

export async function createFolder(
  ctx: McpContext,
  args: {
    name: string;
    parentId?: string | null;
    color?: string;
    icon?: string;
  },
) {
  requirePermission(ctx, "folder.create");
  requireWriteEntitlement(ctx);
  const created = await folderService(ctx).create(args.name, args.parentId, args.color, args.icon);
  return { created: true, folder: serializeFolder(created) };
}

export async function updateFolder(
  ctx: McpContext,
  args: {
    folderId: string;
    updatedAt: string;
    name?: string;
    parentId?: string | null;
    color?: string;
    icon?: string;
  },
) {
  requirePermission(ctx, "folder.update");
  requireWriteEntitlement(ctx);
  const updated = await folderService(ctx).update(
    args.folderId,
    new Date(args.updatedAt),
    args.name,
    args.parentId,
    args.color,
    args.icon,
  );
  return { updated: true, folder: serializeFolder(updated) };
}

export async function deleteFolder(
  ctx: McpContext,
  args: {
    folderId: string;
    action?: "move_to_root" | "delete_songs";
  },
) {
  requirePermission(ctx, "folder.delete");
  requireWriteEntitlement(ctx);
  const action = args.action ?? "move_to_root";
  if (action === "delete_songs") {
    const result = await folderService(ctx).deleteWithContent(args.folderId);
    return { deleted: true, folderId: args.folderId, ...result };
  }
  const result = await folderService(ctx).deleteMovingContentToRoot(args.folderId);
  return { deleted: true, folderId: args.folderId, ...result };
}

// ── Collections ────────────────────────────────────────────────────────────

export async function listCollections(ctx: McpContext) {
  requirePermission(ctx, "collection.access");
  const collections = await ctx.db.collection.findMany({
    where: { deleted: false },
    select: {
      id: true,
      name: true,
      description: true,
      color: true,
      icon: true,
      updatedAt: true,
      _count: { select: { songs: true } },
    },
    orderBy: { name: "asc" },
    take: 100,
  });
  return {
    collections: collections.map(serializeCollection),
    count: collections.length,
  };
}

export async function getCollection(
  ctx: McpContext,
  collectionId: string,
  opts?: { include?: "none" | "ids" | "songs"; page?: number; limit?: number },
) {
  requirePermission(ctx, "collection.access");
  const include = opts?.include ?? "none";
  const page = Math.max(1, opts?.page ?? 1);
  const limit = Math.min(Math.max(opts?.limit ?? 50, 1), 100);

  const collection = await ctx.db.collection.findFirst({
    where: { id: collectionId, deleted: false },
    include: {
      _count: { select: { songs: true } },
      ...(include === "none"
        ? {}
        : {
            songs: {
              select: include === "ids" ? { id: true } : { id: true, title: true, artist: true },
              skip: (page - 1) * limit,
              take: limit,
              orderBy: { title: "asc" },
            },
          }),
    },
  });
  if (!collection) throw new Error("Collection not found");

  const songCount = collection._count?.songs ?? 0;
  const base = serializeCollection(collection);
  if (include === "none") {
    return {
      collection: base,
      tip: "Pass include=ids|songs (+ page/limit) when you need song membership.",
    };
  }

  const songs = collection.songs ?? [];
  return {
    collection: {
      ...base,
      ...(include === "ids" ? { songIds: songs.map((s) => s.id) } : { songs }),
    },
    page,
    limit,
    total: songCount,
    totalPages: Math.ceil(songCount / limit) || 1,
    nextPage: page * limit < songCount ? page + 1 : null,
  };
}

export async function createCollection(
  ctx: McpContext,
  args: {
    name: string;
    description?: string;
    color?: string;
    icon?: string;
    songIds?: string[];
  },
) {
  requirePermission(ctx, "collection.create");
  requireWriteEntitlement(ctx);
  const created = await ctx.db.collection.create({
    data: {
      id: randomUUID(),
      orgId: ctx.orgId,
      name: args.name.trim(),
      description: args.description?.trim() || null,
      color: args.color ?? "default",
      icon: args.icon ?? "default",
      ...(args.songIds?.length ? { songs: { connect: args.songIds.map((id) => ({ id })) } } : {}),
    } as never,
    include: {
      songs: { select: { id: true } },
      _count: { select: { songs: true } },
    },
  });
  await syncCache.invalidate(ctx.orgId, "collections");
  return { created: true, collection: serializeCollection(created) };
}

export async function updateCollection(
  ctx: McpContext,
  args: {
    collectionId: string;
    updatedAt: string;
    name?: string;
    description?: string | null;
    color?: string;
    icon?: string;
  },
) {
  requirePermission(ctx, "collection.update");
  requireWriteEntitlement(ctx);
  const current = await ctx.db.collection.findFirst({
    where: { id: args.collectionId, deleted: false },
  });
  if (!current) throw new Error("Collection not found");
  if (current.updatedAt.getTime() !== new Date(args.updatedAt).getTime()) {
    throw new Error("Collection was modified elsewhere; refresh and retry with current updatedAt");
  }
  const updated = await ctx.db.collection.update({
    where: { id: args.collectionId },
    data: {
      ...(args.name !== undefined ? { name: args.name.trim() } : {}),
      ...(args.description !== undefined ? { description: args.description } : {}),
      ...(args.color !== undefined ? { color: args.color } : {}),
      ...(args.icon !== undefined ? { icon: args.icon } : {}),
    },
    include: {
      songs: { select: { id: true } },
      _count: { select: { songs: true } },
    },
  });
  await syncCache.invalidate(ctx.orgId, "collections");
  return { updated: true, collection: serializeCollection(updated) };
}

export async function deleteCollection(ctx: McpContext, collectionId: string) {
  requirePermission(ctx, "collection.delete");
  requireWriteEntitlement(ctx);
  const current = await ctx.db.collection.findFirst({
    where: { id: collectionId, deleted: false },
  });
  if (!current) throw new Error("Collection not found");
  await ctx.db.collection.update({
    where: { id: collectionId },
    data: { deleted: true, purgeAt: purgeAt() },
  });
  await syncCache.invalidate(ctx.orgId, "collections");
  return { deleted: true, collectionId };
}

export async function collectionAddSongs(
  ctx: McpContext,
  args: { collectionId: string; songIds: string[] },
) {
  requirePermission(ctx, "collection.update");
  requireWriteEntitlement(ctx);
  const current = await ctx.db.collection.findFirst({
    where: { id: args.collectionId, deleted: false },
  });
  if (!current) throw new Error("Collection not found");
  const updated = await ctx.db.collection.update({
    where: { id: args.collectionId },
    data: {
      songs: { connect: args.songIds.map((id) => ({ id })) },
      // Touch updatedAt so clients/concurrency see membership changes.
      updatedAt: new Date(),
    },
    include: {
      songs: { select: { id: true } },
      _count: { select: { songs: true } },
    },
  });
  await syncCache.invalidate(ctx.orgId, "collections");
  return { updated: true, collection: serializeCollection(updated) };
}

export async function collectionRemoveSongs(
  ctx: McpContext,
  args: { collectionId: string; songIds: string[] },
) {
  requirePermission(ctx, "collection.update");
  requireWriteEntitlement(ctx);
  const current = await ctx.db.collection.findFirst({
    where: { id: args.collectionId, deleted: false },
  });
  if (!current) throw new Error("Collection not found");
  const updated = await ctx.db.collection.update({
    where: { id: args.collectionId },
    data: {
      songs: { disconnect: args.songIds.map((id) => ({ id })) },
      updatedAt: new Date(),
    },
    include: {
      songs: { select: { id: true } },
      _count: { select: { songs: true } },
    },
  });
  await syncCache.invalidate(ctx.orgId, "collections");
  return { updated: true, collection: serializeCollection(updated) };
}

// ── Agenda ─────────────────────────────────────────────────────────────────

export async function listAgenda(
  ctx: McpContext,
  args?: { from?: string; to?: string; type?: string; limit?: number },
) {
  requirePermission(ctx, "agenda.access");
  const since = args?.from?.trim() || new Date().toISOString().slice(0, 10);
  const limit = args?.limit ?? 20;
  const where = {
    deleted: false,
    date: { gte: since, ...(args?.to?.trim() ? { lte: args.to.trim() } : {}) },
    ...(args?.type?.trim() ? { type: args.type.trim() } : {}),
  } as const;
  const [totalCount, events] = await Promise.all([
    ctx.db.agendaEvent.count({ where }),
    ctx.db.agendaEvent.findMany({
      where,
      orderBy: [{ date: "asc" }, { time: "asc" }],
      take: limit,
    }),
  ]);
  const memberNameById = await loadResponsibilityMemberNames(
    ctx,
    events.map((event) => event.responsibilities),
  );
  const mapped = events.map((event) => serializeAgenda(event, memberNameById));
  return {
    events: mapped,
    totalCount,
    from: since,
    ...(args?.to?.trim() ? { to: args.to.trim() } : {}),
    limit,
    hint:
      totalCount === 0
        ? `No agenda events on or after ${since}. Try an earlier from date, or confirm the org has events (linkedServiceId is included on each event when present).`
        : "Use event.id exactly as returned when calling agenda_get, agenda_update, responsibility, or notification tools.",
  };
}

export async function getAgendaEvent(ctx: McpContext, eventId: string) {
  requirePermission(ctx, "agenda.access");
  const event = await loadAgendaEvent<Record<string, unknown>>(ctx, eventId);
  const memberNameById = await loadResponsibilityMemberNames(ctx, [event.responsibilities]);
  return { event: serializeAgenda(event as never, memberNameById) };
}

async function initializeResponsibilityAssignees(
  responsibilities: OrgResponsibility[],
  ctx: McpContext,
): Promise<OrgResponsibility[]> {
  const validated = await validateResponsibilityReferences(responsibilities, ctx);
  return initializeAssignmentResponses(validated, ctx.orgId, ctx.user.id);
}

async function validateResponsibilityReferences(
  responsibilities: OrgResponsibility[],
  ctx: McpContext,
): Promise<OrgResponsibility[]> {
  const memberIds = [
    ...new Set(
      responsibilities.flatMap((responsibility) =>
        responsibility.assignees.flatMap((assignee) =>
          assignee.memberId ? [assignee.memberId] : [],
        ),
      ),
    ),
  ];
  const definitionIds = [
    ...new Set(
      responsibilities.flatMap((responsibility) =>
        responsibility.definitionId ? [responsibility.definitionId] : [],
      ),
    ),
  ];
  if (memberIds.length > 0) {
    const members = await ctx.db.member.findMany({
      where: { organizationId: ctx.orgId, id: { in: memberIds } },
      select: { id: true, user: { select: { name: true } } },
    });
    const found = new Map(members.map((member) => [member.id, member]));
    const missing = memberIds.filter((id) => !found.has(id));
    if (missing.length > 0) {
      throw new McpToolError(
        "MEMBER_NOT_IN_ORGANISATION",
        "One or more assignees are not members of the active organization.",
        {
          entity: "member",
          identifier: missing[0],
          field: "responsibilities.assignees.memberId",
          details: { missingMemberIds: missing },
          suggestedAction:
            "Use memberId values from members_list, or pass a name-only external assignee without memberId.",
        },
      );
    }
    const nameById = new Map(
      members.flatMap((member) => {
        const name = member.user?.name?.trim();
        return name ? [[member.id, name] as const] : [];
      }),
    );
    responsibilities = responsibilities.map((responsibility) => ({
      ...responsibility,
      assignees: responsibility.assignees.map((assignee) =>
        assignee.memberId
          ? {
              ...assignee,
              name: nameById.get(assignee.memberId) ?? assignee.name ?? assignee.memberId,
            }
          : assignee,
      ),
    }));
  }
  if (definitionIds.length > 0) {
    const definitions = await ctx.db.responsibilityDefinition.findMany({
      where: { id: { in: definitionIds } },
      select: { id: true },
    });
    const found = new Set(definitions.map((definition) => definition.id));
    const missing = definitionIds.filter((id) => !found.has(id));
    if (missing.length > 0) {
      throw new McpToolError(
        "NOT_FOUND",
        "One or more responsibility definitions were not found in this organization.",
        {
          entity: "responsibilityDefinition",
          identifier: missing[0],
          field: "responsibilities.definitionId",
          details: { missingDefinitionIds: missing },
          suggestedAction:
            "Call responsibilities_list or responsibilities_get and use an existing definitionId.",
        },
      );
    }
  }
  return responsibilities;
}

export async function createAgendaEvent(
  ctx: McpContext,
  args: {
    title: string;
    date: string;
    time: string;
    type: string;
    durationMinutes?: number;
    location?: string;
    notes?: string;
    linkedServiceId?: string | null;
    responsibilities?: OrgResponsibility[] | unknown;
  },
) {
  requirePermission(ctx, "agenda.create");
  requireWriteEntitlement(ctx);
  if (args.linkedServiceId) {
    assertIdentifier(args.linkedServiceId, "service", "linkedServiceId");
    const linked = await ctx.db.service.findFirst({
      where: { id: args.linkedServiceId, deleted: false },
      select: { id: true },
    });
    if (!linked) {
      throw new McpToolError("NOT_FOUND", "Linked service not found in this organization.", {
        entity: "service",
        identifier: args.linkedServiceId,
        field: "linkedServiceId",
        suggestedAction: "Search services with services_search and use an existing service id.",
      });
    }
  }
  const responsibilities = await initializeResponsibilityAssignees(
    normalizeResponsibilities(args.responsibilities ?? []),
    ctx,
  );
  const durationProvided = args.durationMinutes != null;
  const durationMinutes = args.durationMinutes ?? 60;
  const created = await ctx.db.agendaEvent.create({
    data: {
      id: randomUUID(),
      orgId: ctx.orgId,
      title: args.title.trim(),
      date: args.date,
      time: args.time,
      type: args.type.trim(),
      durationMinutes,
      location: args.location?.trim() || null,
      notes: args.notes ?? null,
      linkedServiceId: args.linkedServiceId ?? null,
      reminder: DEFAULT_REMINDER,
      responsibilities,
    } as never,
  });
  await syncCache.invalidate(ctx.orgId, "agendaEvents");
  return {
    status: "saved" as const,
    created: true,
    event: serializeAgenda(created),
    /** Calendar dates are YYYY-MM-DD (org-local), not datetimes. */
    dateFormat: "YYYY-MM-DD",
    defaults: {
      durationMinutes: {
        value: durationMinutes,
        source: durationProvided ? ("user" as const) : ("default" as const),
      },
    },
    warnings: responsibilityWarnings(responsibilities),
  };
}

export async function updateAgendaEvent(
  ctx: McpContext,
  args: {
    eventId: string;
    updatedAt: string;
    title?: string;
    date?: string;
    time?: string;
    type?: string;
    durationMinutes?: number;
    location?: string | null;
    notes?: string | null;
    linkedServiceId?: string | null;
    responsibilities?: OrgResponsibility[] | unknown;
  },
) {
  requirePermission(ctx, "agenda.update");
  requireWriteEntitlement(ctx);
  const current = await loadAgendaEvent<{
    id: string;
    updatedAt: Date;
    responsibilities?: unknown;
  }>(ctx, args.eventId);
  const parsedUpdatedAt = new Date(args.updatedAt);
  if (Number.isNaN(parsedUpdatedAt.getTime())) {
    throw new McpToolError("INVALID_INPUT", "updatedAt must be a valid ISO timestamp.", {
      entity: "agendaEvent",
      identifier: args.eventId,
      field: "updatedAt",
      details: { value: args.updatedAt },
    });
  }
  if (current.updatedAt.getTime() !== parsedUpdatedAt.getTime()) {
    throw new McpToolError(
      "CONCURRENT_MODIFICATION",
      "Event was modified elsewhere; refresh and retry with current updatedAt.",
      {
        entity: "agendaEvent",
        identifier: args.eventId,
        field: "updatedAt",
        retryable: true,
        current: serializeAgenda(current as never),
        suggestedAction:
          "Call agenda_get, re-apply intended changes, and retry with the new updatedAt.",
      },
    );
  }
  if (args.linkedServiceId) {
    assertIdentifier(args.linkedServiceId, "service", "linkedServiceId");
    const linked = await ctx.db.service.findFirst({
      where: { id: args.linkedServiceId, deleted: false },
      select: { id: true },
    });
    if (!linked) {
      throw new McpToolError("NOT_FOUND", "Linked service not found in this organization.", {
        entity: "service",
        identifier: args.linkedServiceId,
        field: "linkedServiceId",
        suggestedAction: "Search services with services_search and use an existing service id.",
      });
    }
  }
  const nextResponsibilities =
    args.responsibilities !== undefined
      ? await initializeResponsibilityAssignees(
          normalizeResponsibilities(args.responsibilities),
          ctx,
        )
      : undefined;
  const updated = await updateAgendaEventCas<Record<string, unknown>>(ctx, current, {
    ...(args.title !== undefined ? { title: args.title.trim() } : {}),
    ...(args.date !== undefined ? { date: args.date } : {}),
    ...(args.time !== undefined ? { time: args.time } : {}),
    ...(args.type !== undefined ? { type: args.type.trim() } : {}),
    ...(args.durationMinutes !== undefined ? { durationMinutes: args.durationMinutes } : {}),
    ...(args.location !== undefined ? { location: args.location } : {}),
    ...(args.notes !== undefined ? { notes: args.notes } : {}),
    ...(args.linkedServiceId !== undefined ? { linkedServiceId: args.linkedServiceId } : {}),
    ...(nextResponsibilities !== undefined ? { responsibilities: nextResponsibilities } : {}),
  });
  await syncCache.invalidate(ctx.orgId, "agendaEvents");
  const responsibilities =
    args.responsibilities !== undefined
      ? normalizeResponsibilities(args.responsibilities)
      : normalizeResponsibilities(updated.responsibilities);
  return {
    updated: true,
    event: serializeAgenda(updated as never),
    warnings: responsibilityWarnings(responsibilities),
  };
}

function responsibilityWarnings(responsibilities: OrgResponsibility[]): string[] {
  const warnings: string[] = [];
  let unlinked = false;
  for (const r of responsibilities) {
    for (const a of r.assignees) {
      if (!a.memberId || a.unlinked) {
        unlinked = true;
        warnings.push(
          `Assignee "${a.name}" on responsibility "${r.definitionId ?? r.categoryId}" has no memberId — not linked to an org member`,
        );
      }
    }
  }
  // Stable machine code first (agents must not treat name-only as a hard error).
  if (unlinked && !warnings.includes("assignee_unlinked")) {
    warnings.unshift("assignee_unlinked");
  }
  return warnings;
}

export async function deleteAgendaEvent(ctx: McpContext, eventId: string) {
  requirePermission(ctx, "agenda.delete");
  requireWriteEntitlement(ctx);
  const current = await loadAgendaEvent<{ id: string; updatedAt: Date }>(ctx, eventId);
  await updateAgendaEventCas(ctx, current, { deleted: true, purgeAt: purgeAt() });
  await syncCache.invalidate(ctx.orgId, "agendaEvents");
  return { deleted: true, eventId: current.id };
}
