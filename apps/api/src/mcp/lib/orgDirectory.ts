// SPDX-License-Identifier: AGPL-3.0-only
import { RESPONSIBILITIES } from "@hosanna/auth";
import {
  ROLE_PRESETS,
  ROLE_PRIORITY,
  allPermissions,
  can,
  canAssignRole,
  effectivePermissions,
  normalizeAssignedRoles,
  parseRoles,
  permissionsForRole,
  roles as roleDefinitions,
  sanitizeStoredImageUrl,
  serializeAssignedRoles,
  whereMemberHasAnyRole,
} from "@hosanna/auth";
import { randomUUID } from "node:crypto";
import { prisma } from "../../database/prisma.js";
import { requireWriteEntitlement, type McpContext } from "../context.js";
import { normalizeComparableName } from "./identifiers.js";

export type OrgAssignee = {
  id: string;
  name: string;
  /** Optional — link to an existing org member when known. */
  memberId?: string;
  avatarUrl?: string;
  /** True when there is no memberId (external / guest name). */
  unlinked?: boolean;
  type?: "member" | "external";
  notified?: boolean;
};

export type OrgResponsibility = {
  id: string;
  /** Legacy category slug. Prefer definitionId for the responsibility system. */
  categoryId?: string;
  definitionId?: string;
  ruleId?: string;
  source?: string;
  status?: "pending" | "accepted" | "declined";
  assignees: OrgAssignee[];
};

type OrgMeta = {
  locale?: string;
  shortName?: string;
  settings?: {
    general?: { locale?: string; timezone?: string };
    agenda?: {
      responsibilityCategories?: Array<{
        id: string;
        label: string;
        icon?: string;
        color?: string;
      }>;
    };
  };
};

function parseOrgMeta(metadata: unknown): OrgMeta {
  try {
    const meta = typeof metadata === "string" ? JSON.parse(metadata) : metadata;
    return (meta && typeof meta === "object" ? meta : {}) as OrgMeta;
  } catch {
    return {};
  }
}

function localeKey(locale: string): keyof typeof RESPONSIBILITIES {
  if (locale.startsWith("pt")) return "pt-PT";
  if (locale.startsWith("es")) return "es";
  return "en";
}

/** Current user + org membership for "who am I?" */
export async function getMe(ctx: McpContext) {
  const [member, org] = await Promise.all([
    prisma.member.findFirst({
      where: { organizationId: ctx.orgId, userId: ctx.user.id },
      select: {
        id: true,
        role: true,
        userId: true,
        createdAt: true,
        user: {
          select: { id: true, name: true, email: true, image: true },
        },
      },
    }),
    prisma.organization.findUnique({
      where: { id: ctx.orgId },
      select: { id: true, name: true, slug: true, logo: true, metadata: true },
    }),
  ]);

  if (!member || !org) {
    throw new Error("Membership or organization not found for this session");
  }

  const meta = parseOrgMeta(org.metadata);
  const userImageUrl = compactImageRef(member.user.image);
  const orgLogoUrl = compactImageRef(org.logo);
  return {
    user: {
      id: member.user.id,
      name: member.user.name,
      email: member.user.email,
      imageUrl: userImageUrl,
      hasImage: Boolean(userImageUrl),
    },
    member: {
      id: member.id,
      role: member.role,
      roles: parseRoles(member.role),
      userId: member.userId,
    },
    organization: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      logoUrl: orgLogoUrl,
      hasLogo: Boolean(orgLogoUrl),
      locale: meta.settings?.general?.locale ?? meta.locale ?? ctx.locale,
      timezone: meta.settings?.general?.timezone ?? "Europe/Lisbon",
    },
    entitled: ctx.entitled,
  };
}

function compactImageRef(value: string | null | undefined): string | null {
  return sanitizeStoredImageUrl(value);
}

export type DuplicateNameGroup = {
  name: string;
  normalizedName: string;
  memberIds: string[];
  members: Array<{
    memberId: string;
    userId: string;
    name: string;
    email: string | null;
    role?: string | null;
  }>;
  note: string;
};

type MemberNameRow = {
  id: string;
  userId: string;
  role?: string | null;
  user: { name: string | null; email?: string | null };
};

export function buildDuplicateNameGroups(rows: MemberNameRow[]): DuplicateNameGroup[] {
  const groups = new Map<
    string,
    {
      displayName: string;
      rows: Array<{
        memberId: string;
        userId: string;
        name: string;
        email: string | null;
        role?: string | null;
      }>;
    }
  >();
  for (const row of rows) {
    const rawName = (row.user?.name ?? "").trim();
    if (!rawName) continue;
    const key = normalizeComparableName(rawName);
    if (!key) continue;
    const existing = groups.get(key);
    const entry = {
      memberId: row.id,
      userId: row.userId,
      name: rawName,
      email: row.user?.email ?? null,
      ...(row.role !== undefined ? { role: row.role } : {}),
    };
    if (existing) existing.rows.push(entry);
    else groups.set(key, { displayName: rawName, rows: [entry] });
  }
  return [...groups.entries()]
    .filter(([, group]) => group.rows.length > 1)
    .map(([normalizedName, group]) => ({
      name: group.displayName,
      normalizedName,
      memberIds: group.rows.map((row) => row.memberId),
      members: group.rows,
      note: "Multiple organization members share this display name. Identify people by memberId, never merge or delete accounts automatically.",
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function loadDuplicateNameGroups(orgId: string): Promise<DuplicateNameGroup[]> {
  const rows = await prisma.member.findMany({
    where: { organizationId: orgId },
    select: {
      id: true,
      userId: true,
      user: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "asc" },
    take: 1000,
  });
  return buildDuplicateNameGroups(rows);
}

export async function listMembers(
  ctx: McpContext,
  args?: { search?: string; role?: string; limit?: number },
) {
  const limit = Math.min(args?.limit ?? 100, 200);
  const search = args?.search?.trim();
  const role = args?.role?.trim();

  const [members, duplicateNames] = await Promise.all([
    prisma.member.findMany({
      where: {
        organizationId: ctx.orgId,
        ...(role || search
          ? {
              AND: [
                ...(role ? [whereMemberHasAnyRole(role)] : []),
                ...(search
                  ? [
                      {
                        OR: [
                          { user: { name: { contains: search, mode: "insensitive" as const } } },
                          { user: { email: { contains: search, mode: "insensitive" as const } } },
                        ],
                      },
                    ]
                  : []),
              ],
            }
          : {}),
      },
      select: {
        id: true,
        role: true,
        userId: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { createdAt: "asc" },
      take: limit,
    }),
    loadDuplicateNameGroups(ctx.orgId),
  ]);
  const duplicateMemberIds = new Set(duplicateNames.flatMap((group) => group.memberIds));

  return {
    members: members.map((m) => {
      const imageUrl = compactImageRef(m.user.image);
      return {
        memberId: m.id,
        userId: m.userId,
        role: m.role,
        name: m.user.name,
        email: m.user.email,
        imageUrl,
        hasImage: Boolean(imageUrl),
        createdAt: m.createdAt.toISOString(),
        duplicateDisplayName: duplicateMemberIds.has(m.id),
      };
    }),
    count: members.length,
    duplicateNames,
    warnings:
      duplicateNames.length > 0
        ? [
            "Duplicate display names detected. Use memberId from this list (or members_get) to identify people; never choose by name alone or merge accounts.",
          ]
        : [],
  };
}

function serializeMemberRow(m: {
  id: string;
  role: string;
  userId: string;
  createdAt: Date;
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
}) {
  const imageUrl = compactImageRef(m.user.image);
  return {
    memberId: m.id,
    userId: m.userId,
    role: m.role,
    name: m.user.name,
    email: m.user.email,
    imageUrl,
    hasImage: Boolean(imageUrl),
    createdAt: m.createdAt.toISOString(),
  };
}

/**
 * Preflight: optionally map people names to memberIds.
 * Exact name match preferred; a single partial match counts as resolved;
 * zero or multiple matches → unresolved (+ candidates).
 * Unresolved names are still valid agenda assignees (name only) — never block.
 * Inviting people into the org is a separate tool (`members_invite`) — not part of agenda.
 */
export async function resolveMembers(
  ctx: McpContext,
  names: Array<{ name: string; category?: string }>,
) {
  const all = await prisma.member.findMany({
    where: { organizationId: ctx.orgId },
    select: {
      id: true,
      role: true,
      userId: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true, image: true } },
    },
    take: 500,
  });

  const resolved: Array<{
    name: string;
    category?: string;
    memberId: string;
    email: string;
    role: string;
    match: "exact" | "partial";
  }> = [];
  const unresolved: Array<{
    name: string;
    category?: string;
    reason: "not_found" | "ambiguous";
    candidates: ReturnType<typeof serializeMemberRow>[];
    nameOnlyOk: true;
  }> = [];

  for (const entry of names) {
    const raw = entry.name?.trim();
    if (!raw) continue;
    const needle = raw.toLowerCase();
    const exact = all.filter((m) => m.user.name.trim().toLowerCase() === needle);
    const partial = all.filter((m) => m.user.name.toLowerCase().includes(needle));
    const pool = exact.length ? exact : partial;
    const matchKind = exact.length ? ("exact" as const) : ("partial" as const);

    if (pool.length === 1) {
      const m = pool[0]!;
      resolved.push({
        name: raw,
        category: entry.category,
        memberId: m.id,
        email: m.user.email,
        role: m.role,
        match: matchKind,
      });
    } else if (pool.length === 0) {
      unresolved.push({
        name: raw,
        category: entry.category,
        reason: "not_found",
        candidates: [],
        nameOnlyOk: true,
      });
    } else {
      unresolved.push({
        name: raw,
        category: entry.category,
        reason: "ambiguous",
        candidates: pool.slice(0, 8).map(serializeMemberRow),
        nameOnlyOk: true,
      });
    }
  }

  const allResolved = unresolved.length === 0;
  return {
    resolved,
    unresolved,
    allResolved,
    nameOnlyOk: true as const,
    tip: allResolvedTip(allResolved, unresolved.length),
  };
}

function allResolvedTip(ok: boolean, unresolvedCount: number): string {
  return ok
    ? "All names matched org members — you may pass memberId. Name-only assignees remain valid too."
    : `${unresolvedCount} name(s) are not org members. Assign them by name on the agenda anyway; after saving, you may mention they have no account. Do not block the agenda or call members_invite unless the user asks to invite someone.`;
}

/**
 * Invite by email via the auth app HTTP API (sends the invitation email).
 * Slim in-API Better Auth has no mail — never create invitations locally.
 */
export async function inviteMember(
  ctx: McpContext,
  args: {
    email: string;
    name?: string;
    role?: string | string[];
    roles?: string[];
    resend?: boolean;
  },
) {
  requireInvitePermission(ctx);
  requireWriteEntitlement(ctx);
  const email = args.email.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    throw new Error("Valid email is required for members_invite");
  }
  const requestedRoles = args.roles ?? args.role ?? "org.member";
  const assignedRoles = normalizeAssignedRoles(requestedRoles);
  if (assignedRoles.includes("owner")) {
    throw new Error("Owner is exclusive and cannot be invited.");
  }
  if (!canAssignRole(ctx.user.roles, assignedRoles)) {
    throw new Error("You cannot grant permissions you do not hold.");
  }
  const role = serializeAssignedRoles(assignedRoles);
  if (!ctx.token) {
    throw new Error("Session token required to invite via the auth app");
  }

  const existingMember = await prisma.member.findFirst({
    where: { organizationId: ctx.orgId, user: { email } },
    select: { id: true },
  });
  if (existingMember) {
    return {
      invited: false as const,
      alreadyMember: true as const,
      memberId: existingMember.id,
      email,
      hint: "User is already an org member.",
    };
  }

  const pending = await prisma.invitation.findFirst({
    where: { organizationId: ctx.orgId, email, status: "pending" },
    select: { id: true, expiresAt: true, role: true },
  });
  const resend = args.resend === true || Boolean(pending);

  const { inviteMemberViaAuthApp } = await import("../../lib/authAppClient.js");
  const result = await inviteMemberViaAuthApp({
    bearerToken: ctx.token,
    email,
    role,
    organizationId: ctx.orgId,
    resend,
  });

  if (!result.ok) {
    // Auth already treats pending invites specially — surface a clean payload.
    if (pending && /already invited/i.test(result.message)) {
      return {
        invited: false as const,
        alreadyPending: true as const,
        invitation: {
          id: pending.id,
          email,
          role: pending.role,
          expiresAt: pending.expiresAt.toISOString(),
          name: args.name?.trim() || null,
        },
        hint: "Invitation already pending. Pass resend=true to send the email again via the auth app.",
      };
    }
    throw new Error(result.message);
  }

  return {
    invited: true as const,
    resent: result.resent,
    invitation: {
      ...result.invitation,
      name: args.name?.trim() || null,
    },
    hint: result.resent
      ? "Invitation email resent via the auth app."
      : "Invitation created and email sent via the auth app.",
  };
}

function requireInvitePermission(ctx: McpContext): void {
  if (can(ctx.user, "invitation.create")) return;
  throw new Error("Missing permission: invitation.create");
}

export async function getMember(
  ctx: McpContext,
  args: { memberId?: string; userId?: string; name?: string },
) {
  if (!args.memberId && !args.userId && !args.name?.trim()) {
    throw new Error("Provide memberId, userId, or name");
  }

  const name = args.name?.trim();
  const select = {
    id: true,
    role: true,
    userId: true,
    createdAt: true,
    user: { select: { id: true, name: true, email: true, image: true } },
  } as const;

  // Exact id lookups
  if (args.memberId || args.userId) {
    const member = await prisma.member.findFirst({
      where: {
        organizationId: ctx.orgId,
        ...(args.memberId ? { id: args.memberId } : {}),
        ...(args.userId ? { userId: args.userId } : {}),
      },
      select,
    });
    if (!member) {
      return {
        notFound: true as const,
        member: null,
        suggestions: [] as ReturnType<typeof serializeMemberRow>[],
        message: "Member not found in this organization",
      };
    }
    return { notFound: false as const, member: serializeMemberRow(member) };
  }

  // Name search — surface ambiguity
  const matches = await prisma.member.findMany({
    where: {
      organizationId: ctx.orgId,
      user: { name: { contains: name!, mode: "insensitive" } },
    },
    select,
    take: 10,
    orderBy: { createdAt: "asc" },
  });

  if (matches.length === 0) {
    const loose = await prisma.member.findMany({
      where: { organizationId: ctx.orgId },
      select,
      take: 8,
      orderBy: { createdAt: "asc" },
    });
    return {
      notFound: true as const,
      member: null,
      suggestions: loose.map(serializeMemberRow),
      message: `No member matches name "${name}". suggestions are recent org members.`,
    };
  }

  if (matches.length > 1) {
    return {
      notFound: false as const,
      ambiguous: true as const,
      member: null,
      candidates: matches.map(serializeMemberRow),
      message: `Multiple members match "${name}" — pick by memberId`,
    };
  }

  return {
    notFound: false as const,
    member: serializeMemberRow(matches[0]!),
  };
}

export async function getOrganization(ctx: McpContext) {
  const org = await prisma.organization.findUnique({
    where: { id: ctx.orgId },
    select: {
      id: true,
      name: true,
      slug: true,
      logo: true,
      metadata: true,
      createdAt: true,
    },
  });
  if (!org) throw new Error("Organization not found");

  const meta = parseOrgMeta(org.metadata);
  const locale = meta.settings?.general?.locale ?? meta.locale ?? ctx.locale;
  const builtIn = RESPONSIBILITIES[localeKey(locale)];
  const categories = meta.settings?.agenda?.responsibilityCategories?.length
    ? meta.settings.agenda.responsibilityCategories
    : builtIn.map((c) => ({
        id: c.id,
        label: c.label,
        icon: c.icon,
        color: c.color,
      }));

  const [memberCount, responsibilities] = await Promise.all([
    prisma.member.count({
      where: { organizationId: ctx.orgId },
    }),
    prisma.responsibilityDefinition.findMany({
      where: { orgId: ctx.orgId, archivedAt: null },
      select: {
        id: true,
        label: true,
        icon: true,
        color: true,
        strategy: true,
        teamIds: true,
        memberIds: true,
        sortOrder: true,
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      take: 200,
    }),
  ]);

  const logoUrl = compactImageRef(org.logo);
  return {
    organization: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      logoUrl,
      hasLogo: Boolean(logoUrl),
      shortName: meta.shortName ?? null,
      locale,
      timezone: meta.settings?.general?.timezone ?? "Europe/Lisbon",
      responsibilityCategories: categories,
      responsibilities,
      memberCount,
      createdAt: org.createdAt.toISOString(),
    },
  };
}

/** Teams for responsibility pools and assignment rules. */
export async function listTeams(ctx: McpContext) {
  const teams = await prisma.team.findMany({
    where: { organizationId: ctx.orgId },
    select: {
      id: true,
      name: true,
      createdAt: true,
      teammembers: {
        select: {
          userId: true,
          user: { select: { name: true, email: true } },
        },
      },
    },
    orderBy: { name: "asc" },
    take: 200,
  });
  const members = await prisma.member.findMany({
    where: { organizationId: ctx.orgId },
    select: { id: true, userId: true },
  });
  const memberIdByUserId = new Map(members.map((member) => [member.userId, member.id]));

  return {
    teams: teams.map((team) => ({
      id: team.id,
      name: team.name,
      memberCount: team.teammembers.length,
      members: team.teammembers.map((entry) => ({
        memberId: memberIdByUserId.get(entry.userId) ?? null,
        userId: entry.userId,
        name: entry.user.name,
        email: entry.user.email,
      })),
      memberIds: team.teammembers
        .map((entry) => memberIdByUserId.get(entry.userId))
        .filter((memberId): memberId is string => Boolean(memberId)),
      createdAt: team.createdAt.toISOString(),
    })),
    count: teams.length,
  };
}

export async function getOrgDiagnostics(ctx: McpContext) {
  const [org, members, teams, definitions, agendaEvents, services, blockouts, settings] =
    await Promise.all([
      prisma.organization.findUnique({
        where: { id: ctx.orgId },
        select: { id: true, name: true, slug: true, metadata: true },
      }),
      prisma.member.findMany({
        where: { organizationId: ctx.orgId },
        select: {
          id: true,
          userId: true,
          role: true,
          user: { select: { name: true, email: true } },
        },
        orderBy: { createdAt: "asc" },
        take: 1000,
      }),
      prisma.team.findMany({
        where: { organizationId: ctx.orgId },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
        take: 500,
      }),
      prisma.responsibilityDefinition.findMany({
        where: { orgId: ctx.orgId },
        select: {
          id: true,
          label: true,
          strategy: true,
          memberIds: true,
          teamIds: true,
          archivedAt: true,
        },
        orderBy: { createdAt: "asc" },
        take: 500,
      }),
      prisma.agendaEvent.count({ where: { orgId: ctx.orgId, deleted: false } }),
      prisma.service.count({ where: { orgId: ctx.orgId, deleted: false } }),
      prisma.availabilityBlockout.findMany({
        where: { orgId: ctx.orgId, deleted: false },
        select: { memberId: true },
        take: 2000,
      }),
      prisma.availabilitySettings.findMany({
        where: { orgId: ctx.orgId },
        select: { memberId: true },
        take: 1000,
      }),
    ]);
  if (!org) throw new Error("Organization not found");
  const meta = parseOrgMeta(org.metadata);
  const duplicateNameGroups = buildDuplicateNameGroups(members);
  const activeDefinitions = definitions.filter((definition) => !definition.archivedAt);
  const availabilityMemberIds = new Set(
    [...blockouts.map((row) => row.memberId), ...settings.map((row) => row.memberId)].filter(
      Boolean,
    ),
  );
  const membersWithoutAvailabilityData = members
    .filter((member) => !availabilityMemberIds.has(member.id))
    .map((member) => ({ memberId: member.id, name: member.user?.name ?? member.id }));
  const definitionsWithoutPool = activeDefinitions
    .filter(
      (definition) =>
        definition.strategy !== "manual" &&
        (definition.memberIds?.length ?? 0) === 0 &&
        (definition.teamIds?.length ?? 0) === 0 &&
        definition.strategy !== "fixed",
    )
    .map((definition) => ({
      definitionId: definition.id,
      label: definition.label,
      strategy: definition.strategy,
    }));
  const warnings: string[] = [];
  if (duplicateNameGroups.length > 0) {
    warnings.push(
      `${duplicateNameGroups.length} duplicate display name group(s) found. Use memberId values; accounts are never merged automatically.`,
    );
  }
  if (definitionsWithoutPool.length > 0) {
    warnings.push(
      `${definitionsWithoutPool.length} automatic responsibility definition(s) have no eligible pool.`,
    );
  }
  return {
    organization: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      locale: meta.settings?.general?.locale ?? meta.locale ?? ctx.locale,
      timezone: meta.settings?.general?.timezone ?? "Europe/Lisbon",
    },
    counts: {
      members: members.length,
      teams: teams.length,
      responsibilityDefinitions: activeDefinitions.length,
      archivedResponsibilityDefinitions: definitions.length - activeDefinitions.length,
      agendaEvents,
      services,
      availabilityBlockouts: blockouts.length,
      availabilitySettings: settings.length,
    },
    duplicateDisplayNames: {
      groups: duplicateNameGroups,
      count: duplicateNameGroups.length,
      memberIds: duplicateNameGroups.flatMap((group) => group.memberIds),
      note: "Duplicate display names are reported only. Never auto-merge, rename, or delete accounts.",
    },
    membersWithoutAvailabilityData: {
      count: membersWithoutAvailabilityData.length,
      members: membersWithoutAvailabilityData,
      note: "No blockout or settings data exists for these members; availability_check reports them as unknown, never available.",
    },
    definitionsWithoutPool,
    warnings,
    lookup: {
      memberById: "members_get",
      memberByNameOrEmail: "members_list (search)",
      resolveNames: "members_resolve",
      currentMember: "me",
      rolesAndPermissions: "org_roles",
    },
  };
}

export function getOrgRoles(ctx: McpContext) {
  const roleIds = Object.keys(roleDefinitions);
  return {
    roleIds,
    rolePriority: [...ROLE_PRIORITY],
    presets: ROLE_PRESETS,
    allPermissions: allPermissions(),
    roles: roleIds.map((id) => ({
      id,
      permissions: permissionsForRole(id as keyof typeof roleDefinitions),
    })),
    currentUser: {
      roles: parseRoles(ctx.user.roles),
      effectivePermissions: effectivePermissions(ctx.user.roles),
      entitled: ctx.entitled,
    },
    assignableRoleIds: roleIds.filter(
      (id) => id !== "owner" && canAssignRole(ctx.user.roles, [id]),
    ),
    notes: [
      "owner is exclusive and can only change through ownership transfer.",
      "Roles combine additively; use hosanna_permissions to see allowed tools for the current session.",
    ],
  };
}

export async function loadResponsibilityMemberNames(
  ctx: McpContext,
  responsibilitiesList: unknown[],
): Promise<Map<string, string>> {
  const memberIds = [
    ...new Set(
      responsibilitiesList.flatMap((responsibilities) =>
        Array.isArray(responsibilities)
          ? responsibilities.flatMap((responsibility) => {
              if (!responsibility || typeof responsibility !== "object") return [];
              const assignees = (responsibility as { assignees?: unknown }).assignees;
              return Array.isArray(assignees)
                ? assignees.flatMap((assignee) => {
                    if (!assignee || typeof assignee !== "object") return [];
                    const memberId = (assignee as { memberId?: unknown }).memberId;
                    return typeof memberId === "string" && memberId.trim() ? [memberId.trim()] : [];
                  })
                : [];
            })
          : [],
      ),
    ),
  ];
  if (memberIds.length === 0) return new Map();
  const memberDb = (
    ctx.db as {
      member?: {
        findMany?: (
          args: Record<string, unknown>,
        ) => Promise<Array<{ id: string; user?: { name?: string | null } | null }>>;
      };
    }
  ).member;
  if (typeof memberDb?.findMany !== "function") return new Map();
  const rows = await memberDb.findMany({
    where: { organizationId: ctx.orgId, id: { in: memberIds } },
    select: { id: true, user: { select: { name: true } } },
  });
  return new Map(
    rows.flatMap((row) => {
      const name = row.user?.name?.trim();
      return name ? [[row.id, name] as const] : [];
    }),
  );
}

/** Normalize responsibilities for agenda create/update. Accepts legacy categoryId and definitionId. */
export function normalizeResponsibilities(
  input: unknown,
  memberNameById?: ReadonlyMap<string, string>,
): OrgResponsibility[] {
  if (!Array.isArray(input)) return [];
  const out: OrgResponsibility[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const definitionId = typeof r.definitionId === "string" ? r.definitionId.trim() : "";
    const categoryId = typeof r.categoryId === "string" ? r.categoryId.trim() : "";
    if (!definitionId && !categoryId) continue;
    const assigneesRaw = Array.isArray(r.assignees) ? r.assignees : [];
    const assignees: OrgAssignee[] = [];
    for (const a of assigneesRaw) {
      if (!a || typeof a !== "object") continue;
      const asg = a as Record<string, unknown>;
      const id = typeof asg.id === "string" && asg.id.trim() ? asg.id.trim() : randomUUID();
      const notified = typeof asg.notified === "boolean" ? asg.notified : undefined;
      const memberId =
        typeof asg.memberId === "string" && asg.memberId.trim() ? asg.memberId.trim() : undefined;
      const name = typeof asg.name === "string" ? asg.name.trim() : "";
      const canonicalName = memberId ? memberNameById?.get(memberId)?.trim() : undefined;

      if (definitionId) {
        if (memberId) {
          assignees.push({
            id,
            name: canonicalName || name || memberId,
            memberId,
            type: "member",
            ...(notified !== undefined ? { notified } : {}),
          });
        } else if (name) {
          assignees.push({
            id,
            name,
            type: "external",
            unlinked: true,
            ...(notified !== undefined ? { notified } : {}),
          });
        }
        continue;
      }

      const resolvedName = canonicalName || name;
      if (!resolvedName) continue;
      const avatarUrl = typeof asg.avatarUrl === "string" ? asg.avatarUrl : undefined;
      const unlinked =
        asg.unlinked === true || (!memberId && asg.unlinked !== false) ? true : undefined;
      assignees.push({
        id,
        name: resolvedName,
        memberId,
        avatarUrl,
        ...(memberId ? {} : { unlinked: unlinked ?? true }),
      });
    }
    if (definitionId) {
      out.push({
        id: typeof r.id === "string" && r.id.trim() ? r.id.trim() : randomUUID(),
        definitionId,
        ...(typeof r.ruleId === "string" && r.ruleId.trim() ? { ruleId: r.ruleId.trim() } : {}),
        source: typeof r.source === "string" && r.source.trim() ? r.source.trim() : "manual",
        status: r.status === "accepted" || r.status === "declined" ? r.status : "pending",
        assignees,
      });
      continue;
    }
    out.push({
      id: typeof r.id === "string" && r.id.trim() ? r.id.trim() : randomUUID(),
      categoryId,
      assignees,
    });
  }
  return out;
}
