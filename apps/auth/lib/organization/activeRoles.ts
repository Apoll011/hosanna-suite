// SPDX-License-Identifier: AGPL-3.0-only
import { resolveRoles, type RoleId } from "@hosanna/auth";

export type ViewerRoleSource = {
  userId: string;
  role: string;
};

/**
 * Prefer the live membership row, then the cached viewer snapshot. Returns null
 * when neither identifies the signed-in member.
 */
export function findViewerMember<T extends ViewerRoleSource>(
  members: readonly T[] | null | undefined,
  viewer: T | null | undefined,
  userId: string | null | undefined,
): T | null {
  if (!userId) return null;
  const live = members?.find((member) => member.userId === userId);
  if (live) return live;
  return viewer?.userId === userId ? viewer : null;
}

/**
 * Roles for the active organization. With an organization but no member
 * snapshot the roles are still unknown, so return none and let permission gates
 * show their loading state instead of assuming the baseline role.
 */
export function activeRolesForMember(
  member: ViewerRoleSource | null | undefined,
  hasOrganization: boolean,
): RoleId[] {
  if (member) return resolveRoles(member.role);
  return hasOrganization ? [] : resolveRoles(null);
}
