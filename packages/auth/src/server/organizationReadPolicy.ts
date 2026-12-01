// SPDX-License-Identifier: AGPL-3.0-only
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import type { PrismaClient } from "@hosanna/db";
import { can } from "../authorization/access.js";
import type { PermissionString } from "../authorization/permission.js";

type RecordValue = Record<string, unknown>;

function asRecord(value: unknown): RecordValue | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : null;
}

function readString(record: RecordValue | null, key: string): string | null {
  const value = record?.[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function filterOrganizationReadData(
  organization: RecordValue,
  userId: string,
  access: { members: boolean; teams: boolean },
): RecordValue {
  const filtered = { ...organization };
  if (!access.members && Array.isArray(filtered.members)) {
    filtered.members = filtered.members.filter(
      (member) => asRecord(member)?.userId === userId,
    );
  }
  if (!access.teams && Array.isArray(filtered.teams)) filtered.teams = [];
  return filtered;
}

export function organizationReadPolicy(prisma: PrismaClient) {
  const roleFor = async (organizationId: string, userId: string) => {
    const member = await prisma.member.findFirst({
      where: { organizationId, userId },
      select: { role: true },
    });
    return member?.role;
  };

  const requirePermission = async (
    ctx: Parameters<ReturnType<typeof createAuthMiddleware>>[0],
    permission: PermissionString,
  ) => {
    const session = await getSessionFromCtx(ctx);
    if (!session) throw APIError.from("UNAUTHORIZED", { message: "Unauthenticated" });

    const query = asRecord(ctx.query);
    const body = asRecord(ctx.body);
    const input = query ?? body;
    const teamId =
      ctx.path === "/organization/list-team-members"
        ? readString(input, "teamId") ?? session.session.activeTeamId
        : null;
    let organizationId =
      readString(input, "organizationId") ?? session.session.activeOrganizationId;

    if (teamId) {
      const team = await prisma.team.findFirst({
        where: { id: teamId },
        select: { organizationId: true },
      });
      organizationId = team?.organizationId ?? null;
    } else if (!organizationId) {
      const organizationSlug = readString(input, "organizationSlug");
      if (organizationSlug) {
        const organization = await prisma.organization.findFirst({
          where: { slug: organizationSlug },
          select: { id: true },
        });
        organizationId = organization?.id ?? null;
      }
    }

    if (ctx.path === "/organization/list-user-teams" && !organizationId) {
      const memberships = await prisma.member.findMany({
        where: { userId: session.user.id },
        select: { role: true },
      });
      if (memberships.every((member) => can(member.role, permission))) return;
    }

    if (!organizationId || !can(await roleFor(organizationId, session.user.id), permission)) {
      throw APIError.from("FORBIDDEN", { message: `Missing permission: ${permission}` });
    }

    if (ctx.path === "/organization/list-user-teams") {
      const requestedUserId = readString(input, "userId");
      if (
        requestedUserId &&
        requestedUserId !== session.user.id &&
        !can(await roleFor(organizationId, session.user.id), "member.access")
      ) {
        throw APIError.from("FORBIDDEN", { message: "Missing permission: member.access" });
      }
    }
  };

  return {
    id: "organization-read-policy",
    hooks: {
      before: [
        {
          matcher: (ctx: { path: string }) =>
            ctx.path === "/organization/list-members" ||
            ctx.path === "/organization/list-teams" ||
            ctx.path === "/organization/list-team-members" ||
            ctx.path === "/organization/list-user-teams",
          handler: createAuthMiddleware(async (ctx) => {
            const permission =
              ctx.path === "/organization/list-members" ? "member.access" : "team.access";
            await requirePermission(ctx, permission);
          }),
        },
      ],
      after: [
        {
          matcher: (ctx: { path: string }) =>
            ctx.path === "/organization/get-full-organization",
          handler: createAuthMiddleware(async (ctx) => {
            const returned = asRecord(ctx.context.returned);
            let data = returned;
            if (ctx.context.returned instanceof Response) {
              if (!ctx.context.returned.ok) return;
              try {
                data = asRecord(await ctx.context.returned.clone().json());
              } catch {
                return;
              }
            }
            if (!data) return;

            const session = await getSessionFromCtx(ctx);
            const organizationId = readString(data, "id");
            if (!session || !organizationId) return;
            const role = await roleFor(organizationId, session.user.id);
            const filtered = filterOrganizationReadData(data, session.user.id, {
              members: can(role, "member.access"),
              teams: can(role, "team.access"),
            });
            return ctx.json(filtered);
          }),
        },
      ],
    },
  };
}
