// SPDX-License-Identifier: AGPL-3.0-only
import type { RoleId } from "@hosanna/auth";
import type { OrgScopedPrisma } from "../database/prisma.js";

/** Request-scoped identity after `authenticate`. */
export interface AuthorizedUser {
  id: string;
  workspaceId: string;
  /** Union of the member's organization roles. */
  roles: RoleId[];
  /** @deprecated Display value. Use `roles`. */
  role: RoleId;
  teamId?: string;
}

declare global {
  namespace Express {
    interface Request {
      orgId?: string; //same as workspaceId
      db?: OrgScopedPrisma;
      user?: AuthorizedUser;
      /** BCP-47 locale resolved from the active organisation's settings. */
      locale: string;
    }
  }
}

export {};
