// SPDX-License-Identifier: AGPL-3.0-only
import { whereMemberHasAnyRole } from "@hosanna/auth";
import type { DispatchTarget } from "./types.js";

/**
 * Resolve dispatch targeting to a unique list of userIds.
 */
export async function resolveRecipients(prisma: any, target: DispatchTarget): Promise<string[]> {
  const { userId, userIds, organizationId, teamId, teamIds, roles } = target;
  const roleFilter = roles && roles.length > 0 ? roles : null;

  const directUserIds = Array.from(new Set([...(userId ? [userId] : []), ...(userIds ?? [])]));
  const targetTeamIds = Array.from(new Set([...(teamId ? [teamId] : []), ...(teamIds ?? [])]));

  if (organizationId && (directUserIds.length > 0 || targetTeamIds.length > 0)) {
    throw new Error("Provide either userId or organizationId/teamId, not both.");
  }

  if (organizationId) {
    const members = (await prisma.member.findMany({
      where: {
        organizationId,
        ...(roleFilter ? whereMemberHasAnyRole(roleFilter) : {}),
      },
      select: { userId: true },
    })) as Array<{ userId: string }>;
    return Array.from(new Set(members.map((m) => m.userId)));
  }

  if (directUserIds.length === 0 && targetTeamIds.length === 0) {
    throw new Error("Provide userId, organizationId, or teamId.");
  }

  const resolved = new Set<string>(directUserIds);

  if (targetTeamIds.length > 0) {
    const teams = (
      targetTeamIds.length === 1 && prisma.team?.findUnique
        ? await prisma.team
            .findUnique({
              where: { id: targetTeamIds[0] },
              select: { id: true, organizationId: true },
            })
            .then((t: { id: string; organizationId: string } | null) => (t ? [t] : []))
        : await prisma.team.findMany({
            where: { id: { in: targetTeamIds } },
            select: { id: true, organizationId: true },
          })
    ) as Array<{ id: string; organizationId: string }>;

    if (teams.length > 0) {
      const foundTeamIds = teams.map((t) => t.id);
      const teamMembers = (await prisma.teamMember.findMany({
        where:
          foundTeamIds.length === 1
            ? { teamId: foundTeamIds[0] }
            : { teamId: { in: foundTeamIds } },
        select: { userId: true },
      })) as Array<{ userId: string }>;
      let teamUserIds = Array.from(new Set(teamMembers.map((m) => m.userId)));

      if (roleFilter && teamUserIds.length > 0) {
        const orgIds = Array.from(new Set(teams.map((t) => t.organizationId)));
        const members = (await prisma.member.findMany({
          where: {
            organizationId: orgIds.length === 1 ? orgIds[0] : { in: orgIds },
            userId: { in: teamUserIds },
            ...whereMemberHasAnyRole(roleFilter),
          },
          select: { userId: true },
        })) as Array<{ userId: string }>;
        teamUserIds = members.map((m) => m.userId);
      }

      for (const id of teamUserIds) {
        resolved.add(id);
      }
    }
  }

  return Array.from(resolved);
}
