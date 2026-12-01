// SPDX-License-Identifier: AGPL-3.0-only
import { allPermissions, toPermissionRequest, type PermissionString } from "./permission.js";
import { BASELINE_ROLE, OWNER_ROLE, ROLE_PRIORITY, roles, type RoleId } from "./roles.js";

export type RoleSource =
  | string
  | readonly string[]
  | null
  | undefined
  | {
      roles?: readonly string[] | string | null;
      role?: string | null;
    };

const warnedUnknownRoles = new Set<string>();

function splitRoleTokens(source: RoleSource): string[] {
  if (!source) return [];
  if (typeof source === "string") {
    return source.split(",");
  }
  if (Array.isArray(source)) {
    return (source as readonly string[]).flatMap((value) => value.split(","));
  }
  const record = source as { roles?: readonly string[] | string | null; role?: string | null };
  if (record.roles !== undefined) {
    return splitRoleTokens(record.roles);
  }
  return record.role ? record.role.split(",") : [];
}

export function isRoleId(value: string): value is RoleId {
  return Object.hasOwn(roles, value);
}

/**
 * Split a stored role value into known role ids. Preserves case, order, and
 * de-duplicates. Unknown tokens are dropped and logged once per process.
 */
export function parseRoles(source: RoleSource): RoleId[] {
  const parsed: RoleId[] = [];
  const seen = new Set<string>();

  for (const raw of splitRoleTokens(source)) {
    const token = raw.trim();
    if (!token) continue;
    if (!isRoleId(token)) {
      if (!warnedUnknownRoles.has(token)) {
        warnedUnknownRoles.add(token);
        console.warn(`[auth] Ignoring unknown organization role "${token}"`);
      }
      continue;
    }
    if (seen.has(token)) continue;
    seen.add(token);
    parsed.push(token);
  }

  return parsed;
}

/** Parse, falling back to the read-only baseline when nothing known remains. */
export function resolveRoles(source: RoleSource): RoleId[] {
  const parsed = parseRoles(source);
  return parsed.length > 0 ? parsed : [BASELINE_ROLE];
}

export function serializeRoles(source: RoleSource): string {
  return parseRoles(source).join(",");
}

/**
 * Normalize a role assignment before writing it to `member.role` or
 * `invitation.role`: owner stays exclusive, every other assignment gets the
 * baseline, and the order is stable.
 */
export function normalizeAssignedRoles(source: RoleSource): RoleId[] {
  const parsed = parseRoles(source);
  if (parsed.includes(OWNER_ROLE)) return [OWNER_ROLE];

  const withBaseline = parsed.includes(BASELINE_ROLE) ? parsed : [BASELINE_ROLE, ...parsed];
  return [...withBaseline].sort((a, b) => ROLE_PRIORITY.indexOf(a) - ROLE_PRIORITY.indexOf(b));
}

export function serializeAssignedRoles(source: RoleSource): string {
  return normalizeAssignedRoles(source).join(",");
}

export function primaryRole(source: RoleSource): RoleId {
  const held = resolveRoles(source);
  return ROLE_PRIORITY.find((role) => held.includes(role)) ?? held[0] ?? BASELINE_ROLE;
}

export function hasRole(source: RoleSource, role: RoleId): boolean {
  return resolveRoles(source).includes(role);
}

export function isOwner(source: RoleSource): boolean {
  return hasRole(source, OWNER_ROLE);
}

export function permissionsForRole(role: RoleId): PermissionString[] {
  const definition = roles[role];
  return allPermissions().filter(
    (permission) => definition.authorize(toPermissionRequest(permission)).success,
  );
}

/** Union of every permission granted by any held role. */
export function effectivePermissions(source: RoleSource): PermissionString[] {
  const held = resolveRoles(source);
  if (held.includes(OWNER_ROLE)) return allPermissions();

  const granted = new Set<PermissionString>();
  for (const role of held) {
    for (const permission of permissionsForRole(role)) granted.add(permission);
  }
  return allPermissions().filter((permission) => granted.has(permission));
}

export function can(source: RoleSource, permission: PermissionString): boolean {
  const held = resolveRoles(source);
  if (held.includes(OWNER_ROLE)) return true;

  for (const role of held) {
    if (roles[role].authorize(toPermissionRequest(permission)).success) return true;
  }
  return false;
}

/** Each permission is evaluated independently across the union of roles. */
export function canAll(source: RoleSource, permissions: readonly PermissionString[]): boolean {
  return permissions.every((permission) => can(source, permission));
}

export function canAny(source: RoleSource, permissions: readonly PermissionString[]): boolean {
  return permissions.some((permission) => can(source, permission));
}

/**
 * Roles that may manage teams workspace-wide. `planning.lead` is deliberately
 * excluded because its team grant is scoped to teams the user belongs to.
 */
export function hasUnscopedTeamPermission(
  source: RoleSource,
  action: "create" | "update" | "delete",
): boolean {
  const permission = `team.${action}` as PermissionString;
  return resolveRoles(source).some((role) => role !== "planning.lead" && can([role], permission));
}

/**
 * No privilege escalation: owner may assign any non-owner role, governance
 * admins may assign any non-owner role, and everyone else may assign only
 * roles whose permissions are a subset of their own effective permissions.
 * `owner` is never assignable here; it changes only through transfer.
 */
export function canAssignRole(actor: RoleSource, target: RoleSource): boolean {
  const targetRoles = parseRoles(target);
  if (targetRoles.length === 0) return true;
  if (targetRoles.includes(OWNER_ROLE)) return false;

  const actorRoles = resolveRoles(actor);
  if (actorRoles.includes(OWNER_ROLE)) return true;
  if (actorRoles.includes("admin") || actorRoles.includes("org.admin")) return true;

  const actorPermissions = new Set(effectivePermissions(actorRoles));
  const targetNeedsUnscopedTeamUpdate = targetRoles.some(
    (role) => role !== "planning.lead" && can([role], "team.update"),
  );
  if (
    targetNeedsUnscopedTeamUpdate &&
    !hasUnscopedTeamPermission(actorRoles, "update")
  ) {
    return false;
  }

  return targetRoles.every((role) =>
    permissionsForRole(role).every((permission) => actorPermissions.has(permission)),
  );
}
