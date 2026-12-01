// SPDX-License-Identifier: AGPL-3.0-only
import { can, resolveRoles, type PermissionString, type RoleId } from "@hosanna/auth";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/db/prisma";

export type AuthRequestContext = {
  userId: string;
  sessionId: string;
  organizationId: string | null;
  roles: RoleId[];
  locale: string;
};

export async function requireAuthSession(): Promise<AuthRequestContext> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id || !session.session?.id) {
    throw new AuthHttpError(401, "Unauthenticated");
  }

  const organizationId =
    (session.session as { activeOrganizationId?: string | null }).activeOrganizationId ?? null;

  let roles: RoleId[] = [];
  if (organizationId) {
    const member = await prisma.member.findFirst({
      where: { organizationId, userId: session.user.id },
      select: { role: true },
    });
    roles = resolveRoles(member?.role);
  }

  return {
    userId: session.user.id,
    sessionId: session.session.id,
    organizationId,
    roles,
    locale: "pt-PT",
  };
}

export function assertPermission(ctx: AuthRequestContext, permission: PermissionString) {
  if (!ctx.organizationId) throw new AuthHttpError(403, "An active organization is required.");
  if (!can(ctx.roles, permission)) {
    throw new AuthHttpError(403, "Missing permission");
  }
}

export class AuthHttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = "AuthHttpError";
  }
}

export function jsonError(err: unknown): Response {
  if (err instanceof AuthHttpError) {
    return Response.json(
      { error: err.message, ...(err.code ? { code: err.code } : {}) },
      { status: err.status },
    );
  }
  console.error("[auth-api]", err);
  return Response.json(
    { error: err instanceof Error ? err.message : "Internal server error" },
    { status: 500 },
  );
}
