/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ResponsibilityCategory } from "@hosanna/workspace-data/types";
import type { Organization } from "@/src/contexts/AuthContext";

export function getEligibleResponsibilityMemberIds(
  category: Pick<ResponsibilityCategory, "memberIds" | "teamIds">,
  organization: Organization | null | undefined,
  teams: NonNullable<Organization["teams"]> = organization?.teams ?? [],
): string[] {
  const memberIds = new Set(category.memberIds);
  const eligibleUserIds = new Set(
    teams.filter((team) => category.teamIds.includes(team.id)).flatMap((team) => team.userIds),
  );

  for (const member of organization?.members ?? []) {
    if (eligibleUserIds.has(member.userId)) memberIds.add(member.id);
  }

  return [...memberIds].filter((id) =>
    (organization?.members ?? []).some((member) => member.id === id),
  );
}
