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
    path: string,
  ) => {
    const session = await getSessionFromCtx(
      ctx as unknown as Parameters<typeof getSessionFromCtx>[0],
    );
    if (!session) {
      throw APIError.from("UNAUTHORIZED", {
        message: "Unauthenticated",
        code: "UNAUTHORIZED",
      });
    }

    const query = asRecord(ctx.query);
    const body = asRecord(ctx.body);
    const input = query ?? body;
    const teamId =
      path === "/organization/list-team-members"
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

    if (path === "/organization/list-user-teams" && !organizationId) {
      const memberships = await prisma.member.findMany({
        where: { userId: session.user.id },
        select: { role: true },
      });
      if (memberships.every((member) => can(member.role, permission))) return;
    }

    if (!organizationId || !can(await roleFor(organizationId, session.user.id), permission)) {
      throw APIError.from("FORBIDDEN", {
        message: `Missing permission: ${permission}`,
        code: "MISSING_PERMISSION",
      });
    }

    if (path === "/organization/list-user-teams") {
      const requestedUserId = readString(input, "userId");
      if (
        requestedUserId &&
        requestedUserId !== session.user.id &&
        !can(await roleFor(organizationId, session.user.id), "member.access")
      ) {
        throw APIError.from("FORBIDDEN", {
          message: "Missing permission: member.access",
          code: "MISSING_PERMISSION",
        });
      }
    }
  };

  const permissionHook = (path: string, permission: PermissionString) => ({
    matcher: (context: { path?: string }) => context.path === path,
    handler: createAuthMiddleware(async (ctx) => {
      await requirePermission(ctx, permission, path);
    }),
  });

  return {
    id: "organization-read-policy",
    hooks: {
      before: [
        permissionHook("/organization/list-members", "member.access"),
        permissionHook("/organization/list-teams", "team.access"),
        permissionHook("/organization/list-team-members", "team.access"),
        permissionHook("/organization/list-user-teams", "team.access"),
      ],
      after: [
        {
          matcher: (context: { path?: string }) =>
            context.path === "/organization/get-full-organization",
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

            const session = await getSessionFromCtx(
              ctx as unknown as Parameters<typeof getSessionFromCtx>[0],
            );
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
