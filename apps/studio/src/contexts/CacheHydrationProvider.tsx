/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { useEffect, useRef } from "react";
import { ensureOrgScopedData, getDatabase } from "@hosanna/workspace-data/db";
import { isDemoMode } from "../demo/index";
import { useAuth } from "./AuthContext";

interface Props {
  children: React.ReactNode;
}

/**
 * CacheHydrationProvider
 *
 * Responsibilities:
 *  1. On logout: clear ALL local collections + org-scope meta so stale data
 *     from a previous user/org session never leaks into the next session.
 *
 * What it does NOT do (and why):
 *  - It no longer triggers an initial sync on login. SyncContext.SyncProvider
 *    already calls `repl.start()` which runs an immediate sync. Triggering a
 *    second sync here would race with the first and double-push any pending
 *    local changes.
 *  - Org-switch wipes live in AuthContext + SyncContext (slug stamp on IDB).
 */
export const CacheHydrationProvider: React.FC<Props> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const prevAuthRef = useRef<boolean | undefined>(undefined);

  useEffect(() => {
    if (isDemoMode()) {
      // Demo data is ephemeral — never clear on "logout"
      prevAuthRef.current = isAuthenticated;
      return;
    }

    const wasAuthenticated = prevAuthRef.current;
    prevAuthRef.current = isAuthenticated;

    // Only act on a genuine logout transition (true → false).
    // Skip on the very first render (prevAuthRef is still undefined).
    if (wasAuthenticated === true && !isAuthenticated) {
      void (async () => {
        try {
          const db = await getDatabase();
          // Null org slug clears collections, replication state, and meta.
          await ensureOrgScopedData(db, null);
        } catch {}
      })();
    }
  }, [isAuthenticated]);

  return <>{children}</>;
};
