// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { identify, reset } from "@/lib/analytics";
import { buildPersonProperties } from "@hosanna/analytics";
import { authClient } from "@/lib/auth/client";
import { clearCachedOrg } from "@/lib/organization/cache";
import {
  clearCachedUser,
  readCachedUser,
  toCachedUser,
  writeCachedUser,
  type CachedAuthUser,
} from "@/lib/session/cache";
import {
  clearPersonalSettingsCache,
  getPersistedSettingsJson,
  syncSettingsFromMetadata,
} from "@hosanna/auth";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

function parseMetadata(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

type UseAuthUserOptions = {
  /** User from a server session — skips the cold-load spinner. */
  initialUser?: CachedAuthUser | null;
  loginRedirect?: string;
  requireAuth?: boolean;
};

type UseAuthUserResult = {
  user: CachedAuthUser | null;
  /** No user yet (no server seed, no cache) and network has not resolved. */
  isLoading: boolean;
  /** Background getSession in flight; UI should stay visible. */
  isRefreshing: boolean;
  refresh: () => Promise<CachedAuthUser | null>;
  setUser: Dispatch<SetStateAction<CachedAuthUser | null>>;
  clear: () => void;
};

/**
 * Prefer a server-provided user, then localStorage, then network.
 * Never blank the page for a background session refresh.
 */
export function useAuthUser(options: UseAuthUserOptions = {}): UseAuthUserResult {
  const {
    initialUser = null,
    loginRedirect = "/login?redirect=/account",
    requireAuth = true,
  } = options;
  const loginRedirectRef = useRef(loginRedirect);
  const requireAuthRef = useRef(requireAuth);
  loginRedirectRef.current = loginRedirect;
  requireAuthRef.current = requireAuth;

  const [user, setUser] = useState<CachedAuthUser | null>(initialUser);
  const [isLoading, setIsLoading] = useState(initialUser === null);
  const [isRefreshing, setIsRefreshing] = useState(initialUser !== null);

  useLayoutEffect(() => {
    if (initialUser) return;
    const cached = readCachedUser();
    if (!cached) return;
    setUser((prev) => prev ?? cached);
    setIsLoading(false);
    setIsRefreshing(true);
  }, [initialUser]);

  const clear = useCallback(() => {
    clearCachedUser();
    clearPersonalSettingsCache();
    reset();
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const session = await authClient.getSession();

      // Network / client errors: keep cached UI, do not bounce to login.
      if (session.error) {
        console.warn("[auth] getSession failed:", session.error);
        return readCachedUser();
      }

      const rawUser = session.data?.user as CachedAuthUser | undefined;
      const next = rawUser ? toCachedUser(rawUser) : null;

      if (!next) {
        clearCachedUser();
        clearCachedOrg();
        clearPersonalSettingsCache();
        reset();
        setUser(null);
        if (requireAuthRef.current && typeof window !== "undefined") {
          window.location.replace(loginRedirectRef.current);
        }
        return null;
      }

      const previous = readCachedUser();
      if (previous?.id && previous.id !== next.id) {
        // Different account in the same browser — drop the prior org snapshot.
        clearCachedOrg();
        clearPersonalSettingsCache();
        try {
          localStorage.removeItem("active_org_slug");
        } catch {
          /* ignore */
        }
      }

      syncSettingsFromMetadata(rawUser?.metadata ?? next.metadata);

      // Local settings win without dropping metadata keys this store does not own.
      const localSettingsJson = getPersistedSettingsJson();
      const serverMetadata = parseMetadata(rawUser?.metadata ?? next.metadata);
      const localMetadata = parseMetadata(localSettingsJson);
      const mergedMetadata = localSettingsJson
        ? JSON.stringify({ ...serverMetadata, ...localMetadata })
        : next.metadata;
      const userToCache: CachedAuthUser = { ...next, metadata: mergedMetadata };

      writeCachedUser(userToCache);
      identify(userToCache.id, buildPersonProperties(userToCache));
      setUser(userToCache);
      return userToCache;
    } catch (err) {
      console.warn("[auth] getSession threw:", err);
      return readCachedUser();
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (initialUser) writeCachedUser(initialUser);
    void refresh();
  }, [initialUser, refresh]);

  return { user, isLoading, isRefreshing, refresh, setUser, clear };
}
