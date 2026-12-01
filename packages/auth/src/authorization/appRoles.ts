/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Compatibility shims for the old org-role + app-role split. All roles now live
 * in a single list on `member.role`; new code should import from `access.ts`.
 */

import {
  effectivePermissions,
  parseRoles,
  primaryRole,
  resolveRoles,
  type RoleSource,
} from "./access.js";
import type { PermissionString } from "./permission.js";
import { permissionsForRole } from "./access.js";
import type { SuiteAppId } from "./domains.js";
import { allDomainPermissions } from "./domains.js";
import type { RoleId } from "./roles.js";

/** @deprecated Use `RoleId`. Kept for discovery payload compatibility. */
export type AppRoleId = `${SuiteAppId}.${string}`;

/** @deprecated App roles are now regular entries in the role registry. */
export const APP_ROLE_PERMISSIONS: Readonly<
  Partial<Record<AppRoleId, readonly PermissionString[]>>
> = {};

const DOMAIN_PERMISSIONS = new Set<PermissionString>(allDomainPermissions());

function domainPermissionsForRole(role: RoleId): PermissionString[] {
  return permissionsForRole(role).filter((permission) => DOMAIN_PERMISSIONS.has(permission));
}

/** @deprecated Use `permissionsForRole`. */
export function permissionsForAppRole(appRole: AppRoleId): PermissionString[] {
  const parsed = parseRoles(appRole);
  return parsed.length === 1 ? domainPermissionsForRole(parsed[0]!) : [];
}

/** @deprecated Use `permissionsForRole`. */
export function permissionsForOrgRole(orgRole: string): PermissionString[] {
  const parsed = parseRoles(orgRole);
  if (parsed.length === 0) return [];
  const granted = new Set<PermissionString>();
  for (const role of parsed) {
    for (const permission of domainPermissionsForRole(role)) granted.add(permission);
  }
  return allDomainPermissions().filter((permission) => granted.has(permission));
}

/**
 * @deprecated Use `effectivePermissions`. Accepts the new `roles` input and the
 * old `orgRole` + `appRoles` pair so existing callers keep working.
 */
export function resolveEffectivePermissions(opts: {
  roles?: RoleSource;
  orgRole?: string | null;
  appRoles?: readonly AppRoleId[] | null;
}): {
  allowed: PermissionString[];
  denied: PermissionString[];
  roles: RoleId[];
  orgRole: string | null;
  appRoles: AppRoleId[];
} {
  const source =
    opts.roles ??
    [opts.orgRole ?? "", ...(opts.appRoles ?? [])]
      .filter(Boolean)
      .join(",");
  const held = resolveRoles(source);
  const granted = new Set(
    effectivePermissions(held).filter((permission) => DOMAIN_PERMISSIONS.has(permission)),
  );
  const all = allDomainPermissions();

  return {
    allowed: all.filter((permission) => granted.has(permission)),
    denied: all.filter((permission) => !granted.has(permission)),
    roles: held,
    orgRole: held.length > 0 ? primaryRole(held) : null,
    appRoles: [],
  };
}
