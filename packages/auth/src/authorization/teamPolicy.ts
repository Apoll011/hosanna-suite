// SPDX-License-Identifier: AGPL-3.0-only
import { can, type RoleSource } from "./access.js";
import type { PermissionString } from "./permission.js";

export type TeamAction = "create" | "update" | "delete";

export function canManageTeam(opts: {
  roles?: RoleSource;
  role?: string | null;
  action: TeamAction;
}): boolean {
  const source = opts.roles ?? opts.role;
  const permission = `team.${opts.action}` satisfies PermissionString;
  return can(source, permission);
}
