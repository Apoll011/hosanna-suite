// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import type { PermissionString } from "@hosanna/auth";
import { PermissionsProvider, groupPermissions, usePreloadPermissions } from "@hosanna/ui";
import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import { authClient } from "@/lib/auth/client";
import { useCallback, type ReactNode } from "react";

function PreloadPermissions({ children }: { children: ReactNode }) {
  usePreloadPermissions();
  return <>{children}</>;
}

/** Bridges auth app active-org role + authClient into shared PermissionsProvider. */
export function AccountPermissionsProvider({ children }: { children: ReactNode }) {
  const { activeRoles, isLoading, isRefreshing, organization, user } = useActiveOrganization();

  const checkPermissions = useCallback(async (permissions: PermissionString[]) => {
    const { data, error } = await authClient.organization.hasPermission({
      permissions: groupPermissions(permissions) as Record<string, string[]>,
    });
    if (error) throw new Error(error.message ?? "Permission check failed");
    return data?.success ?? false;
  }, []);

  return (
    <PermissionsProvider
      roles={activeRoles}
      roleLoading={isLoading || isRefreshing}
      cacheScope={`${user?.id ?? "anonymous"}:${organization?.id ?? "no-organization"}`}
      checkPermissions={checkPermissions}
    >
      <PreloadPermissions>{children}</PreloadPermissions>
    </PermissionsProvider>
  );
}
