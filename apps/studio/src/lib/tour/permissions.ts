// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Sync permission checks against the static role statements.
 * Used by the tour block composer (no network round-trip).
 */

import { can, type PermissionString, type RoleSource } from "@hosanna/auth";

export function roleHasPermission(role: RoleSource, permission: PermissionString): boolean {
  return can(role, permission);
}

export function roleHasAnyPermission(
  role: RoleSource,
  permissions: PermissionString[],
): boolean {
  return permissions.some((permission) => roleHasPermission(role, permission));
}
