// SPDX-License-Identifier: AGPL-3.0-only
import { createScopedCache } from "@hosanna/cache";
import { isOwner, parseRoles, resolveRoles } from "@hosanna/auth";
import { withAuthCors } from "@hosanna/auth/server";
import { z } from "zod";
import { env } from "@/lib/config/env";
import { prisma } from "@/lib/db/prisma";
import { sendRoleChangedEmail } from "@/lib/services/email";
import { planOrganizationOwnershipTransfer } from "@/lib/organization/memberRoles";
import { AuthHttpError, jsonError, requireAuthSession } from "@/lib/notifications/session";

const transferSchema = z.object({ targetMemberId: z.string().trim().min(1).max(191) });

function organizationLocale(metadata: string | null): string | undefined {
  if (!metadata) return undefined;
  try {
    const parsed = JSON.parse(metadata) as {
      locale?: unknown;
      settings?: { general?: { locale?: unknown } };
    };
    const locale = parsed.settings?.general?.locale ?? parsed.locale;
    return typeof locale === "string" && locale.length > 0 ? locale : undefined;
  } catch {
    return undefined;
  }
}

function recordRoleChange(input: {
  organizationId: string;
  memberId: string;
  userId: string;
  role: string;
  previousRole: string;
}) {
  console.info(
    JSON.stringify({
      event: "member.roles.changed",
      entityType: "member",
      entityId: input.memberId,
      organizationId: input.organizationId,
      userId: input.userId,
      roles: parseRoles(input.role),
      previousRoles: parseRoles(input.previousRole),
      timestamp: new Date().toISOString(),
    }),
  );
}

async function transferOwnership(req: Request) {
  try {
    const ctx = await requireAuthSession();
    const organizationId = ctx.organizationId;
    if (!organizationId || !isOwner(ctx.roles)) {
      throw new AuthHttpError(403, "Only an organization owner can transfer ownership.");
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      throw new AuthHttpError(400, "Invalid ownership transfer payload.");
    }
    const parsed = transferSchema.safeParse(body);
    if (!parsed.success) {
      throw new AuthHttpError(400, "Invalid ownership transfer payload.");
    }

    const result = await prisma.$transaction(async (tx) => {
      const organization = await tx.organization.findUnique({
        where: { id: organizationId },
        select: { id: true, name: true, slug: true, metadata: true },
      });
      if (!organization) throw new AuthHttpError(404, "Organization not found.");

      const members = await tx.member.findMany({
        where: { organizationId: organization.id },
        include: { user: { select: { id: true, name: true, email: true } } },
      });
      const plan = planOrganizationOwnershipTransfer(
        members,
        ctx.userId,
        parsed.data.targetMemberId,
      );
      if (!plan.ok) {
        if (plan.reason === "not_owner") {
          throw new AuthHttpError(403, "Only an organization owner can transfer ownership.");
        }
        if (plan.reason === "not_sole_owner") {
          throw new AuthHttpError(409, "Ownership has changed. Refresh and try again.");
        }
        throw new AuthHttpError(400, "Choose another existing organization member.");
      }

      const { currentOwner, targetOwner, currentOwnerNextRole } = plan.plan;
      const demoted = await tx.member.updateMany({
        where: {
          id: currentOwner.id,
          organizationId: organization.id,
          role: currentOwner.role,
        },
        data: { role: currentOwnerNextRole },
      });
      if (demoted.count !== 1) {
        throw new AuthHttpError(409, "Ownership has changed. Refresh and try again.");
      }

      const promoted = await tx.member.updateMany({
        where: {
          id: targetOwner.id,
          organizationId: organization.id,
          role: targetOwner.role,
        },
        data: { role: "owner" },
      });
      if (promoted.count !== 1) {
        throw new AuthHttpError(409, "The selected member has changed. Refresh and try again.");
      }

      return {
        organization,
        locale: organizationLocale(organization.metadata),
        currentOwner: {
          id: currentOwner.id,
          userId: currentOwner.userId,
          email: currentOwner.user.email,
          name: currentOwner.user.name,
          previousRole: currentOwner.role,
          role: currentOwnerNextRole,
        },
        targetOwner: {
          id: targetOwner.id,
          userId: targetOwner.userId,
          email: targetOwner.user.email,
          name: targetOwner.user.name,
          previousRole: targetOwner.role,
          role: "owner",
        },
      };
    });

    recordRoleChange({
      organizationId: result.organization.id,
      memberId: result.currentOwner.id,
      userId: result.currentOwner.userId,
      role: result.currentOwner.role,
      previousRole: result.currentOwner.previousRole,
    });
    recordRoleChange({
      organizationId: result.organization.id,
      memberId: result.targetOwner.id,
      userId: result.targetOwner.userId,
      role: result.targetOwner.role,
      previousRole: result.targetOwner.previousRole,
    });

    const roleCaches = ["auth:ctx", "auth:role"].map((namespace) =>
      createScopedCache({ namespace, redisUrl: env.redisUrl }),
    );
    await Promise.all(
      roleCaches.map((cache) =>
        cache.clear().catch((error: unknown) => {
          console.error("[auth] Failed to invalidate role cache after ownership transfer:", error);
        }),
      ),
    );

    const emailTasks: Promise<unknown>[] = [];
    if (result.currentOwner.email) {
      emailTasks.push(
        sendRoleChangedEmail(result.currentOwner.email, {
          church_name: result.organization.name,
          first_name: result.currentOwner.name,
          new_role: resolveRoles(result.currentOwner.role).join(" + "),
          roles: resolveRoles(result.currentOwner.role),
          added_roles: ["org.admin", "org.member"],
          removed_roles: ["owner"],
          locale: result.locale,
        }),
      );
    }
    if (result.targetOwner.email) {
      emailTasks.push(
        sendRoleChangedEmail(result.targetOwner.email, {
          church_name: result.organization.name,
          first_name: result.targetOwner.name,
          new_role: "owner",
          roles: ["owner"],
          added_roles: ["owner"],
          removed_roles: resolveRoles(result.targetOwner.previousRole),
          locale: result.locale,
        }),
      );
    }
    await Promise.all(
      emailTasks.map((task) =>
        task.catch((error: unknown) => {
          console.error("[auth] Failed to send ownership transfer role email:", error);
        }),
      ),
    );

    return Response.json({ success: true });
  } catch (error) {
    return jsonError(error);
  }
}

export const POST = withAuthCors(transferOwnership);
