// SPDX-License-Identifier: AGPL-3.0-only
import { can, hasUnscopedTeamPermission, type RoleSource } from "./access.js";
import type { PermissionString } from "./permission.js";

export type TeamAction = "create" | "update" | "delete";

export function canManageTeam(opts: {
  roles?: RoleSource;
  /** @deprecated Use `roles`. */
  role?: string | null;
  action: TeamAction;
  isTeamMember?: boolean;
}): boolean {
  const source = opts.roles ?? opts.role;
  const permission = `team.${opts.action}` satisfies PermissionString;
  if (!can(source, permission)) return false;
  if (hasUnscopedTeamPermission(source, opts.action)) return true;
  if (opts.action === "create") return true;
  return opts.isTeamMember === true;
}
