/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

"use client";

import {
  BASELINE_ROLE,
  parseRoles,
  primaryRole,
  type PermissionString,
  type RoleId,
} from "@hosanna/auth";
import { createContext, useContext, useMemo, type ReactNode } from "react";

export interface PermissionsProviderProps {
  /** Full role list. Prefer this over the deprecated single-role prop. */
  roles?: readonly string[] | null;
  /** @deprecated Use `roles`. */
  role?: RoleId | string | null;
  roleLoading: boolean;
  cacheScope?: string;
  /** Remote check used when local role table can't decide */
  checkPermissions: (permissions: PermissionString[]) => Promise<boolean>;
  children: ReactNode;
}

export interface PermissionsContextValue {
  roles: RoleId[];
  /** @deprecated Display value. Use `roles`. */
  role: RoleId | null;
  roleLoading: boolean;
  cacheScope: string;
  checkPermissions: (permissions: PermissionString[]) => Promise<boolean>;
}

const PermissionsContext = createContext<PermissionsContextValue | null>(null);

function normalizeRoles(
  roles: readonly string[] | null | undefined,
  role: string | null | undefined,
): RoleId[] {
  if (roles !== undefined && roles !== null) {
    if (roles.length === 0) return [];
    const parsed = parseRoles(roles);
    return parsed.length > 0 ? parsed : [BASELINE_ROLE];
  }
  if (!role) return [];
  const parsed = parseRoles(role);
  return parsed.length > 0 ? parsed : [BASELINE_ROLE];
}

export function PermissionsProvider({
  roles,
  role,
  roleLoading,
  cacheScope = "global",
  checkPermissions,
  children,
}: PermissionsProviderProps) {
  const value = useMemo<PermissionsContextValue>(() => {
    const held = normalizeRoles(roles, role);
    return {
      roles: held,
      role: held.length > 0 ? primaryRole(held) : null,
      roleLoading,
      cacheScope,
      checkPermissions,
    };
  }, [roles, role, roleLoading, cacheScope, checkPermissions]);

  return <PermissionsContext.Provider value={value}>{children}</PermissionsContext.Provider>;
}

export function usePermissionsContext(): PermissionsContextValue {
  const ctx = useContext(PermissionsContext);
  if (!ctx) {
    throw new Error("usePermissionsContext must be used within a PermissionsProvider");
  }
  return ctx;
}
