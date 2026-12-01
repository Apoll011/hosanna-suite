/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * React hooks for RBAC permission and role checks.
 */

"use client";

import {
  BASELINE_ROLE,
  allPermissions,
  can,
  canAll,
  canAny,
  parseRoles,
  primaryRole,
  type PermissionRequest,
  type PermissionString,
  type Resource,
  type RoleId,
  type RoleSource,
} from "@hosanna/auth";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePermissionsContext } from "./provider";

interface PermResult {
  granted: boolean;
  loading: boolean;
  error: Error | null;
}

const DEFAULT_RESULT: PermResult = {
  granted: false,
  loading: true,
  error: null,
};

const permCache = new Map<string, boolean>();
const pendingPerms = new Map<string, Promise<boolean>>();

export function clearPermissionCache(): void {
  permCache.clear();
  pendingPerms.clear();
}

/**
 * Groups ["project.create", "sale.create", "project.delete"]
 * into { project: ["create", "delete"], sale: ["create"] }
 */
export function groupPermissions(permissions: PermissionString[]): PermissionRequest {
  const grouped = {} as Record<Resource, string[]>;
  for (const perm of permissions) {
    const dotIndex = perm.indexOf(".");
    const resource = perm.slice(0, dotIndex) as Resource;
    const action = perm.slice(dotIndex + 1);

    if (!grouped[resource]) grouped[resource] = [];
    if (!grouped[resource].includes(action)) grouped[resource].push(action);
  }
  return grouped as PermissionRequest;
}

/** Creates a deterministic string key for caching (e.g., "project:create,delete|sale:create") */
function getCacheKey(permissions: PermissionString[], cacheScope = "global"): string {
  const grouped = groupPermissions(permissions);
  const permissionKey =
    Object.keys(grouped)
      .sort()
      .map((res) => `${res}:${grouped[res as Resource]!.sort().join(",")}`)
      .join("|") || "empty";
  return `${cacheScope}|${permissionKey}`;
}

/**
 * Persist an AND-batch permission result. A grant also marks each individual
 * permission as granted; a denial only records the batch key (individuals may
 * still be granted — see `lookupCachedAny`).
 */
export function rememberAndResult(
  permissions: PermissionString[],
  granted: boolean,
  cacheScope = "global",
): void {
  permCache.set(getCacheKey(permissions, cacheScope), granted);
  if (granted) {
    for (const p of permissions) {
      permCache.set(getCacheKey([p], cacheScope), true);
    }
  }
}

/**
 * Resolve an OR ("any") grant from the shared permission cache.
 *
 * The multi-permission cache key is written by AND checks (`useCanAll` /
 * `fetchPermissionsBatch`). A cached AND **true** implies ANY true, but a
 * cached AND **false** must not imply ANY false — one of the permissions may
 * still be granted. Returns `null` when the cache is not decisive.
 */
export function lookupCachedAny(
  permissions: PermissionString[],
  cacheScope = "global",
): boolean | null {
  if (permissions.length === 0) return true;

  for (const p of permissions) {
    if (permCache.get(getCacheKey([p], cacheScope)) === true) return true;
  }

  const batchKey = getCacheKey(permissions, cacheScope);
  if (permCache.get(batchKey) === true) return true;

  // Only treat as denied when every permission is individually known-false.
  if (permissions.every((p) => permCache.get(getCacheKey([p], cacheScope)) === false)) {
    return false;
  }

  return null;
}

/**
 * Core fetcher. Batches permissions, deduplicates requests, and pre-populates cache.
 */
function fetchPermissionsBatch(
  permissions: PermissionString[],
  checkPermissions: (permissions: PermissionString[]) => Promise<boolean>,
  cacheScope: string,
): Promise<boolean> {
  if (permissions.length === 0) return Promise.resolve(true);

  const cacheKey = getCacheKey(permissions, cacheScope);

  if (permCache.has(cacheKey)) return Promise.resolve(permCache.get(cacheKey)!);

  if (pendingPerms.has(cacheKey)) return pendingPerms.get(cacheKey)!;

  const promise = checkPermissions(permissions)
    .then((granted) => {
      rememberAndResult(permissions, granted, cacheScope);
      return granted;
    })
    .finally(() => {
      pendingPerms.delete(cacheKey);
    });

  pendingPerms.set(cacheKey, promise);
  return promise;
}

/** Checks a single permission. */
export function useCan(permission: PermissionString): PermResult {
  return useCanAll(useMemo(() => [permission], [permission]));
}

export function useCannot(permission: PermissionString): {
  denied: boolean;
  loading: boolean;
  error: Error | null;
} {
  const { granted, loading, error } = useCan(permission);
  return { denied: !granted, loading, error };
}

/**
 * Returns a value based on whether the permission is granted or denied.
 */
export function usePermissionValue<T, D = null>(
  permission: PermissionString,
  grantedValue: T,
  deniedValue: D = null as unknown as D,
): { value: T | D; loading: boolean; error: Error | null } {
  const { granted, loading, error } = useCan(permission);
  return {
    value: loading ? deniedValue : granted ? grantedValue : deniedValue,
    loading,
    error,
  };
}

function rolesFromSource(source: RoleSource): RoleId[] | null {
  if (!source) return null;
  if (Array.isArray(source) && source.length === 0) return null;
  if (typeof source === "string" && source.trim() === "") return null;
  const parsed = parseRoles(source);
  return parsed.length > 0 ? parsed : [BASELINE_ROLE];
}

export function checkPermissionsLocally(
  permissions: PermissionString[],
  roles: RoleSource,
): boolean | null {
  const held = rolesFromSource(roles);
  if (!held) return null;
  return canAll(held, permissions);
}

export function checkPermissionAnyLocally(
  permissions: PermissionString[],
  roles: RoleSource,
): boolean | null {
  const held = rolesFromSource(roles);
  if (!held) return null;
  return canAny(held, permissions);
}

/**
 * Checks if ALL permissions are granted.
 * Super efficient: Fires exactly ONE batched API request, checking synchronous cache/role first.
 */
export function useCanAll(permissions: PermissionString[]): PermResult {
  const {
    roles,
    roleLoading,
    cacheScope: providerCacheScope,
    checkPermissions,
  } = usePermissionsContext();
  const cacheScope = `${providerCacheScope}:${roles.join(",")}`;
  const cacheKey = useMemo(() => getCacheKey(permissions, cacheScope), [permissions, cacheScope]);
  const rolesKey = roles.join(",");

  const [result, setResult] = useState<PermResult>(() => {
    if (roleLoading) return DEFAULT_RESULT;
    if (permCache.has(cacheKey)) {
      return {
        granted: permCache.get(cacheKey)!,
        loading: false,
        error: null,
      };
    }
    const local = checkPermissionsLocally(permissions, roles);
    if (local !== null) {
      rememberAndResult(permissions, local, cacheScope);
      return {
        granted: local,
        loading: false,
        error: null,
      };
    }
    return DEFAULT_RESULT;
  });
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    // Wait for the org roles to resolve before deciding / calling the API.
    if (roleLoading) {
      setResult(DEFAULT_RESULT);
      return;
    }

    // Fast path: if already cached, skip setting loading state entirely to prevent flicker
    if (permCache.has(cacheKey)) {
      const cached = permCache.get(cacheKey)!;
      setResult((prev) => {
        if (!prev.loading && prev.granted === cached && prev.error === null) {
          return prev;
        }
        return { granted: cached, loading: false, error: null };
      });
      return;
    }

    const local = checkPermissionsLocally(permissions, roles);
    if (local !== null) {
      rememberAndResult(permissions, local, cacheScope);
      setResult({ granted: local, loading: false, error: null });
      return;
    }

    setResult({ granted: false, loading: true, error: null });

    fetchPermissionsBatch(permissions, checkPermissions, cacheScope)
      .then((granted) => {
        if (mounted.current) setResult({ granted, loading: false, error: null });
      })
      .catch((error) => {
        if (mounted.current) setResult({ granted: false, loading: false, error });
      });

    return () => {
      mounted.current = false;
    };
  }, [cacheKey, rolesKey, roleLoading, checkPermissions]);

  if (roleLoading) return DEFAULT_RESULT;
  const local = checkPermissionsLocally(permissions, roles);
  return local === null ? result : { granted: local, loading: false, error: null };
}

/**
 * Checks if ANY permissions are granted.
 * Better-Auth API is an AND check by default, so we evaluate them individually
 * concurrently. Caching handles the efficiency natively.
 */
export function useCanAny(permissions: PermissionString[]): PermResult {
  const {
    roles,
    roleLoading,
    cacheScope: providerCacheScope,
    checkPermissions,
  } = usePermissionsContext();
  const cacheScope = `${providerCacheScope}:${roles.join(",")}`;
  const cacheKey = useMemo(() => getCacheKey(permissions, cacheScope), [permissions, cacheScope]);
  const rolesKey = roles.join(",");

  const [result, setResult] = useState<PermResult>(() => {
    if (roleLoading) return DEFAULT_RESULT;
    const cached = lookupCachedAny(permissions, cacheScope);
    if (cached !== null) {
      return { granted: cached, loading: false, error: null };
    }
    const local = checkPermissionAnyLocally(permissions, roles);
    if (local !== null) {
      return { granted: local, loading: false, error: null };
    }
    return DEFAULT_RESULT;
  });
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    const checkAny = async () => {
      if (roleLoading) {
        if (mounted.current) setResult(DEFAULT_RESULT);
        return;
      }

      const cached = lookupCachedAny(permissions, cacheScope);
      if (cached !== null) {
        if (mounted.current) {
          setResult((prev) =>
            !prev.loading && prev.granted === cached && prev.error === null
              ? prev
              : { granted: cached, loading: false, error: null },
          );
        }
        return;
      }

      const local = checkPermissionAnyLocally(permissions, roles);
      if (local !== null) {
        if (mounted.current) {
          setResult({ granted: local, loading: false, error: null });
        }
        return;
      }

      setResult({ granted: false, loading: true, error: null });

      try {
        const results = await Promise.all(
          permissions.map((p) => fetchPermissionsBatch([p], checkPermissions, cacheScope)),
        );
        const granted = results.some(Boolean);

        if (mounted.current) setResult({ granted, loading: false, error: null });
      } catch (error) {
        if (mounted.current) setResult({ granted: false, loading: false, error: error as Error });
      }
    };

    void checkAny();

    return () => {
      mounted.current = false;
    };
  }, [cacheKey, rolesKey, roleLoading, checkPermissions]);

  if (roleLoading) return DEFAULT_RESULT;
  const local = checkPermissionAnyLocally(permissions, roles);
  return local === null ? result : { granted: local, loading: false, error: null };
}

export function useActiveRole(): {
  roles: RoleId[];
  role: RoleId | null;
  loading: boolean;
  error: Error | null;
} {
  const { roles, role, roleLoading } = usePermissionsContext();

  return {
    roles,
    role,
    loading: roleLoading,
    error: null,
  };
}

export function useActiveRoles(): {
  roles: RoleId[];
  loading: boolean;
  error: Error | null;
} {
  const { roles, roleLoading } = usePermissionsContext();
  return { roles, loading: roleLoading, error: null };
}

export function useRole(role: RoleId) {
  const { roles, loading, error } = useActiveRole();
  return { matched: roles.includes(role), loading, error };
}

export function useAnyRole(...rolesToMatch: RoleId[]) {
  const { roles, loading, error } = useActiveRole();
  return {
    matched: roles.some((role) => rolesToMatch.includes(role)),
    loading,
    error,
  };
}

/**
 * Evaluates and pre-caches all permissions for a role or role list.
 */
export function preloadPermissionsForRole(roles: RoleSource, cacheScope = "global"): void {
  const held = rolesFromSource(roles);
  if (!held) return;

  for (const permission of allPermissions()) {
    permCache.set(getCacheKey([permission], cacheScope), can(held, permission));
  }
}

/**
 * React hook to automatically hydrate the cache
 * as soon as the authenticated user's roles are loaded.
 */
export function usePreloadPermissions(): { isReady: boolean } {
  const { roles, roleLoading, cacheScope } = usePermissionsContext();
  const scopedCacheKey = `${cacheScope}:${roles.join(",")}`;

  useEffect(() => {
    if (roles.length > 0 && !roleLoading) {
      preloadPermissionsForRole(roles, scopedCacheKey);
    }
  }, [roles, roleLoading, scopedCacheKey]);

  return { isReady: !roleLoading && roles.length > 0 };
}

export { primaryRole };
