/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { getAuthAppUrl } from "@hosanna/auth/client";
import { InvitationStatus } from "better-auth/plugins/organization";
import { clearDemoData, getDemoOrganization, getDemoUser, isDemoMode } from "@hosanna/demo";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  clearPersonalSettingsCache,
  getPersistedSettingsJson,
  syncSettingsFromMetadata,
} from "../hooks/usePersonalSettings";
import { authClient } from "../lib/authClient";
import {
  CACHED_ORG_KEY,
  CACHED_ORGS_KEY,
  CACHED_TRIAL_KEY,
  CACHED_USER_KEY,
  canTrustCachedSessionForPaint,
  createResumeRefetchGate,
  createSessionFetchCoordinator,
  fetchSubscriptionRows,
  readCachedUserId,
} from "@hosanna/auth/client";
import { clearPermissionCache } from "@hosanna/ui";
import { effectivePermissions, parseRoles, primaryRole } from "@hosanna/auth";
import {
  createScopeLifecycleTelemetry,
  identifyUserWithOrganization,
} from "@hosanna/analytics";
import { isTransientNetworkError } from "@hosanna/replication/replication";
import { captureException, group, identify, reset, track } from "../lib/posthog";
import {
  beginLocalScopeTransition,
  clearReplicationState,
  closeDatabase,
  drainReplication,
  finishLocalScopeTransition,
  getDatabaseGeneration,
  getReplicationDiagnostics,
  isDatabaseResetError,
  isLocalScopeGenerationCurrent,
  resetReplication,
  setLocalScopeIdentityTarget,
  stopReplication,
  transitionLocalScope,
  withLocalLifecycleLock,
} from "@hosanna/workspace-data/db";
import {
  deleteIndexedDbByName,
  PROD_CHECKPOINT_DB_NAME,
  PROD_DB_NAME,
} from "@hosanna/workspace-data/db/dbNames";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image?: string;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
  role?: string;
  /** Full organization role list; `role` is the primary display value. */
  roles?: string[];
  metadata?: string | null;
  [key: string]: unknown;
}

export type Organization = {
  id: string;
  name: string;
  slug: string;
  logo?: string | null;
  createdAt: Date;
  metadata?: {
    description?: string;
    shortName?: string;
    settings?: {
      general?: {
        locale?: string;
        timezone?: string;
        weekStartsOn?: number;
      };
      services?: {
        defaultDurations?: {
          sermon?: number;
          song?: number;
        };
        usualStartTime?: string;
        showNotes?: boolean;
        showServiceDuration?: boolean;
        autoSave?: boolean;
      };
      appearance?: {
        accentColor?: string;
        showBranding?: boolean;
      };
    };
    [key: string]: unknown;
  } | null;
  teams?: {
    id: string;
    name: string;
    userIds: string[];
  }[];
  members?: {
    id: string;
    organizationId: string;
    role: string;
    createdAt: Date;
    userId: string;
    teamId?: string;
    user: {
      id: string;
      email: string;
      name: string;
      image?: string;
    };
  }[];
  invitations?: {
    id: string;
    organizationId: string;
    email: string;
    role: string;
    status: InvitationStatus;
    inviterId: string;
    expiresAt: Date;
    createdAt: Date;
    teamId?: string;
  }[];
};

const normalizeOrganization = (org: unknown): Organization => {
  const organization = org as Organization & { metadata?: unknown };

  if (typeof organization.metadata === "string") {
    try {
      organization.metadata = JSON.parse(organization.metadata) as Record<string, unknown>;
    } catch {
      organization.metadata = null;
    }
  }

  return organization;
};

async function fetchOrganizationTeams(): Promise<NonNullable<Organization["teams"]>> {
  try {
    const response = await fetch(`${getAuthAppUrl()}/api/organization/teams`, {
      credentials: "include",
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as {
      teams?: Array<{
        id: string;
        name: string;
        members?: Array<{ userId: string }>;
      }>;
    };
    return (payload.teams ?? []).map((team) => ({
      id: team.id,
      name: team.name,
      userIds: (team.members ?? []).map((member) => member.userId),
    }));
  } catch {
    return [];
  }
}

interface AuthContextType {
  user: SessionUser | null;
  organization: Organization | null;
  teams: NonNullable<Organization["teams"]>;
  /** Every organization the user is a member of (drives the workspace switcher). */
  organizations: Organization[];
  hasAcceptedTrial: boolean | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** True after the current identity/session has been confirmed by Auth. */
  sessionVerified: boolean;
  /** True while a session reconciliation request is running. */
  isSessionChecking: boolean;
  refetch: () => Promise<void>;
  /** Set the active workspace for the session and land on it. */
  switchOrganization: (org: Organization) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DemoAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState(false);
  const user = useMemo(() => getDemoUser() as unknown as SessionUser, []);
  const organization = useMemo(() => getDemoOrganization() as unknown as Organization, []);
  const noOp = useCallback(async () => {}, []);
  const logout = useCallback(async () => {
    setIsLoading(true);
    localStorage.clear();
    await clearDemoData();
    window.location.assign("/login");
  }, []);
  const value = useMemo<AuthContextType>(
    () => ({
      user,
      organization,
      teams: (organization.teams ?? []).map((team) => ({
        id: team.id,
        name: team.name,
        userIds: (organization.members ?? [])
          .filter((member) => member.teamId === team.id)
          .map((member) => member.userId),
      })),
      organizations: [organization],
      hasAcceptedTrial: true,
      isAuthenticated: true,
      isLoading,
      sessionVerified: true,
      isSessionChecking: false,
      refetch: noOp,
      switchOrganization: noOp,
      logout,
    }),
    [isLoading, logout, noOp, organization, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

const StandardAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Stale-While-Revalidate only for positive snapshots (user + org). Cached
  // "no org" / "trial not accepted" must not unlock routing — they redirect to
  // onboarding and race with invite accept / auth-app org switches.
  const [isLoading, setIsLoading] = useState<boolean>(() => !canTrustCachedSessionForPaint());
  const [sessionVerified, setSessionVerified] = useState(false);
  const [isSessionChecking, setIsSessionChecking] = useState(true);

  const [user, setUser] = useState<SessionUser | null>(() => {
    try {
      const stored = localStorage.getItem(CACHED_USER_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [organization, setOrganization] = useState<Organization | null>(() => {
    try {
      const stored = localStorage.getItem(CACHED_ORG_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [teams, setTeams] = useState<NonNullable<Organization["teams"]>>([]);
  const [organizations, setOrganizations] = useState<Organization[]>(() => {
    try {
      const stored = localStorage.getItem(CACHED_ORGS_KEY);
      return stored ? (JSON.parse(stored) as Organization[]) : [];
    } catch {
      return [];
    }
  });
  const [hasAcceptedTrial, setHasAcceptedTrial] = useState<boolean | null>(() => {
    try {
      const stored = localStorage.getItem(CACHED_TRIAL_KEY);
      return stored === null ? null : stored === "true";
    } catch {
      return null;
    }
  });

  const resumeRefetchGate = useRef(createResumeRefetchGate());
  const sessionCoordinatorRef = useRef(createSessionFetchCoordinator());
  const fetchSessionRef = useRef<() => Promise<void>>(async () => {});
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    };
  }, []);

  const handleClearSession = useCallback(() => {
    const generation = beginLocalScopeTransition();
    finishLocalScopeTransition(generation);
    setUser(null);
    setOrganization(null);
    setTeams([]);
    setOrganizations([]);
    setHasAcceptedTrial(null);
    setLocalScopeIdentityTarget(null, null);
    setIsSessionChecking(false);
    setSessionVerified(true);
    resetReplication();
    localStorage.removeItem("active_org_slug");
    localStorage.removeItem(CACHED_USER_KEY);
    localStorage.removeItem(CACHED_ORG_KEY);
    localStorage.removeItem(CACHED_ORGS_KEY);
    localStorage.removeItem(CACHED_TRIAL_KEY);
    clearPermissionCache();

    setIsLoading(false);
  }, []);

  const reconcileSession = useCallback(
    async (runId: number) => {
      let keepLoading = false;
      let verified = false;
      const isCurrent = () => sessionCoordinatorRef.current.isCurrent(runId);
      const setLoadingIfCurrent = (value: boolean) => {
        if (isCurrent()) setIsLoading(value);
      };
      if (isCurrent()) setIsSessionChecking(true);

      if (!canTrustCachedSessionForPaint()) {
        setLoadingIfCurrent(true);
      }

      const restoreCachedSession = (): "complete" | "incomplete" | "empty" => {
        if (!isCurrent()) return "incomplete";
        try {
          const cachedUserStr = localStorage.getItem(CACHED_USER_KEY);
          const cachedOrgStr = localStorage.getItem(CACHED_ORG_KEY);
          const cachedUser = cachedUserStr ? (JSON.parse(cachedUserStr) as SessionUser) : null;
          const cachedOrg = cachedOrgStr ? (JSON.parse(cachedOrgStr) as Organization) : null;
          if (cachedUser) setUser(cachedUser);
          if (cachedOrg) setOrganization(cachedOrg);
          setLocalScopeIdentityTarget(
            cachedOrg?.slug ?? null,
            cachedUser?.id ?? null,
          );
          const cachedTrialStr = localStorage.getItem(CACHED_TRIAL_KEY);
          setHasAcceptedTrial(cachedTrialStr !== null ? cachedTrialStr === "true" : null);
          const cachedOrgsStr = localStorage.getItem(CACHED_ORGS_KEY);
          if (cachedOrgsStr) {
            setOrganizations(JSON.parse(cachedOrgsStr));
          }
          if (!cachedUser) return "empty";
          return cachedOrg ? "complete" : "incomplete";
        } catch (err) {
          console.error("Failed to restore offline cached session:", err);
          return "empty";
        }
      };

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const restored = restoreCachedSession();
        if (isCurrent()) {
          setIsSessionChecking(false);
          setSessionVerified(restored !== "incomplete");
          setIsLoading(false);
        }
        return;
      }

      try {
        const previousCachedUserId = readCachedUserId();
        const { data: sessionData, error: sessionError } = await authClient.getSession({
          query: {},
        });
        if (!isCurrent()) return;
        const sessionUser = sessionData?.user;

        if (!sessionUser || sessionError) {
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            const restored = restoreCachedSession();
            if (isCurrent()) {
              setIsSessionChecking(false);
              setSessionVerified(restored !== "incomplete");
              setIsLoading(false);
            }
            return;
          }
          return handleClearSession();
        }

        let previousCachedOrgId: string | null = null;
        let previousCachedOrgSlug: string | null = localStorage.getItem("active_org_slug");
        try {
          const cachedOrgStr = localStorage.getItem(CACHED_ORG_KEY);
          if (cachedOrgStr) {
            const cached = JSON.parse(cachedOrgStr) as { id?: string; slug?: string };
            previousCachedOrgId = cached.id ?? null;
            if (!previousCachedOrgSlug && cached.slug) previousCachedOrgSlug = cached.slug;
          }
        } catch {
          // ignore corrupt cache
        }

        const userSwitched =
          Boolean(previousCachedUserId) && previousCachedUserId !== sessionUser.id;

        let activeOrg: Organization | null = null;
        let orgList: Organization[] = [];

        const [initialOrgRes, orgsRes] = await Promise.all([
          authClient.organization.getFullOrganization({ query: {} }),
          authClient.organization.list({ query: {} }),
        ]);
        if (!isCurrent()) return;

        orgList = (orgsRes.data ?? []).map((o) => normalizeOrganization(o));

        if (initialOrgRes.data) {
          activeOrg = normalizeOrganization(initialOrgRes.data);
        } else if (orgList.length > 0) {
          const storedSlug = localStorage.getItem("active_org_slug");
          const targetOrg = orgList.find((o) => o.slug === storedSlug) || orgList[0];

          await authClient.organization.setActive({
            organizationSlug: targetOrg.slug,
          });
          if (!isCurrent()) return;

          const { data: newlyActiveOrg } = await authClient.organization.getFullOrganization({
            query: {},
          });
          if (!isCurrent()) return;
          activeOrg = normalizeOrganization(newlyActiveOrg);
        }

        const orgChanged = Boolean(
          activeOrg &&
            ((previousCachedOrgId && previousCachedOrgId !== activeOrg.id) ||
              (previousCachedOrgSlug && previousCachedOrgSlug !== activeOrg.slug)),
        );
        const identityTransitionNeeded = userSwitched || orgChanged;

        if (identityTransitionNeeded) {
          setIsLoading(true);
          setSessionVerified(false);
          setLocalScopeIdentityTarget(activeOrg?.slug ?? null, sessionUser.id);
          const telemetry = createScopeLifecycleTelemetry({
            previousPrincipalId: previousCachedUserId,
            nextPrincipalId: sessionUser.id,
            previousOrgSlug: previousCachedOrgSlug,
            orgSlug: activeOrg?.slug ?? null,
          });
          try {
            const transition = await transitionLocalScope({
              orgSlug: activeOrg?.slug ?? null,
              principalId: sessionUser.id,
              closeDatabase: true,
              clearWhenUnbound: true,
              clearOnUnboundPrincipal: userSwitched,
              shouldAbort: () => !isCurrent(),
              onPhase: (phase, info) => {
                telemetry.emit(phase, {
                  transition_generation: info.generation,
                  db_generation: info.dbGeneration,
                  replication_state: info.replication.status,
                  replication_running: info.replication.running,
                  replication_in_flight: info.replication.inFlight,
                  error_name: info.errorName ?? null,
                  outcome:
                    phase === "complete"
                      ? (info.scope?.state ?? "completed")
                      : phase === "stale"
                        ? "stale"
                        : null,
                  backed_up_docs: info.scope?.backedUpDocs ?? null,
                });
              },
            });
            if (!isCurrent()) return;
            if (transition.stale) {
              keepLoading = true;
              if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
              retryTimerRef.current = setTimeout(() => {
                retryTimerRef.current = null;
                void fetchSessionRef.current();
              }, 500);
              return;
            }
          } catch (err) {
            if (!isCurrent()) return;
            throw err;
          }
          clearPermissionCache();
          if (userSwitched) {
            setHasAcceptedTrial(null);
            if (!activeOrg) setOrganizations([]);
          }
        }

        let userRoles: string[] = [];

        if (activeOrg) {
          const previousSlug = previousCachedOrgSlug;
          if (previousSlug !== activeOrg.slug || identityTransitionNeeded) {
            localStorage.setItem("active_org_slug", activeOrg.slug);
            clearPermissionCache();
          }

          const currentUserMember = activeOrg.members?.find((m) => m.userId === sessionUser.id);

          if (currentUserMember) {
            userRoles = parseRoles(currentUserMember.role);
          } else {
            const { data: roleData } = await authClient.organization.getActiveMemberRole({
              query: {},
            });
            if (!isCurrent()) return;
            userRoles = roleData?.role ? parseRoles(String(roleData.role)) : [];
          }
        } else {
          localStorage.removeItem("active_org_slug");
          clearPermissionCache();
          setLocalScopeIdentityTarget(null, sessionUser.id);
        }

        let acceptedTrial: boolean | null = null;
        if (activeOrg) {
          try {
            const subscriptions = await fetchSubscriptionRows(authClient, activeOrg.id);
            if (!isCurrent()) return;
            acceptedTrial = subscriptions.length > 0;
          } catch {
            acceptedTrial = true;
          }
        }
        if (!isCurrent()) return;
        setHasAcceptedTrial(acceptedTrial);

        const fullUser = {
          ...sessionUser,
          roles: userRoles,
          role: userRoles.length > 0 ? primaryRole(userRoles) : undefined,
        } as SessionUser;

        const localSettingsJson = getPersistedSettingsJson();
        const userToCache: SessionUser = localSettingsJson
          ? { ...fullUser, metadata: localSettingsJson }
          : fullUser;

        setOrganizations(orgList);
        setOrganization(activeOrg);
        if (activeOrg) {
          void fetchOrganizationTeams().then((nextTeams) => {
            if (isCurrent()) setTeams(nextTeams);
          });
        } else {
          setTeams([]);
        }
        setUser(userToCache);
        setLocalScopeIdentityTarget(activeOrg?.slug ?? null, fullUser.id);
        syncSettingsFromMetadata(fullUser.metadata);

        identifyUserWithOrganization({ identify, group }, fullUser.id, fullUser, {
          roles: userRoles,
          primaryRole: fullUser.role ?? null,
          organization: activeOrg ?? null,
          extra: { effective_permissions: effectivePermissions(userRoles) },
        });

        try {
          localStorage.setItem(CACHED_USER_KEY, JSON.stringify(userToCache));
          if (activeOrg) {
            localStorage.setItem(CACHED_ORG_KEY, JSON.stringify(activeOrg));
          } else {
            localStorage.removeItem(CACHED_ORG_KEY);
          }
          if (orgList.length > 0) {
            localStorage.setItem(CACHED_ORGS_KEY, JSON.stringify(orgList));
          } else {
            localStorage.removeItem(CACHED_ORGS_KEY);
          }
          if (acceptedTrial === null) {
            localStorage.removeItem(CACHED_TRIAL_KEY);
          } else {
            localStorage.setItem(CACHED_TRIAL_KEY, JSON.stringify(acceptedTrial));
          }
        } catch (err) {
          console.warn("Failed to persist session to localStorage:", err);
        }

        verified = true;
        if (orgChanged && activeOrg && typeof window !== "undefined") {
          const path = window.location.pathname;
          const oldPrefix = previousCachedOrgSlug ? `/${previousCachedOrgSlug}` : null;
          let suffix = "/home";
          if (oldPrefix && (path === oldPrefix || path.startsWith(`${oldPrefix}/`))) {
            const rest = path.slice(oldPrefix.length);
            suffix = rest && rest !== "/" ? rest : "/home";
          }
          window.location.assign(
            `/${activeOrg.slug}${suffix}${window.location.search}${window.location.hash}`,
          );
          return;
        }
      } catch (error) {
        if (!isCurrent()) return;
        if (isDatabaseResetError(error)) {
          console.warn(
            "[AuthContext] Local database reset during session reconciliation; retrying:",
            error,
          );
          keepLoading = true;
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            void fetchSessionRef.current();
          }, 500);
          return;
        }
        if (isTransientNetworkError(error)) {
          console.warn("Session refetch failed while the network was unavailable:", error);
        } else {
          console.error("Failed to fetch session:", error);
          captureException(error, { kind: "session_fetch" });
        }
        const cachedUserStr = localStorage.getItem(CACHED_USER_KEY);
        if (cachedUserStr) {
          const restored = restoreCachedSession();
          if (restored === "complete") verified = true;
          if (restored === "incomplete") {
            setSessionVerified(false);
            keepLoading = true;
          }
        } else {
          handleClearSession();
        }
      } finally {
        if (isCurrent()) {
          setIsSessionChecking(false);
          if (verified && !keepLoading) setSessionVerified(true);
          if (!keepLoading) setIsLoading(false);
        }
      }
    },
    [handleClearSession],
  );

  const fetchSession = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    return sessionCoordinatorRef.current.request(reconcileSession);
  }, [reconcileSession]);

  fetchSessionRef.current = fetchSession;

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void fetchSession();
    });
    return () => {
      active = false;
    };
  }, [fetchSession]);

  useEffect(() => {
    const handleOnline = () => {
      fetchSession();
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [fetchSession]);

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (
        e.key === "active_org_slug" ||
        e.key === CACHED_USER_KEY ||
        e.key === CACHED_ORG_KEY ||
        e.key === CACHED_ORGS_KEY ||
        e.key === CACHED_TRIAL_KEY
      ) {
        fetchSession();
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [fetchSession]);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      if (!resumeRefetchGate.current()) return;
      void fetchSession();
    };
    window.addEventListener("focus", refreshIfVisible);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      window.removeEventListener("focus", refreshIfVisible);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [fetchSession]);

  const logout = useCallback(async () => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setIsLoading(true);
    setSessionVerified(false);
    setIsSessionChecking(true);
    sessionCoordinatorRef.current.invalidate();
    const previousPrincipalId = readCachedUserId();
    const previousOrgSlug = localStorage.getItem("active_org_slug");
    const telemetry = createScopeLifecycleTelemetry({
      previousPrincipalId,
      nextPrincipalId: null,
      previousOrgSlug,
      orgSlug: null,
    });
    const generation = beginLocalScopeTransition();
    const telemetryPhase = (phase: string, outcome?: string) => {
      const diagnostics = getReplicationDiagnostics();
      telemetry.emit(phase, {
        transition_generation: generation,
        db_generation: getDatabaseGeneration(),
        replication_state: diagnostics.status,
        replication_exists: diagnostics.exists,
        replication_running: diagnostics.running,
        replication_in_flight: diagnostics.inFlight,
        outcome: outcome ?? null,
      });
    };
    telemetryPhase("start");
    setLocalScopeIdentityTarget(null, null);
    stopReplication();
    await authClient.signOut({ fetchOptions: {} });
    track("logout");
    reset();
    clearPersonalSettingsCache();
    localStorage.clear();

    try {
      await withLocalLifecycleLock(async () => {
        if (!isLocalScopeGenerationCurrent(generation)) return;
        telemetryPhase("drain_start");
        await drainReplication();
        telemetryPhase("drain_complete");
        if (!isLocalScopeGenerationCurrent(generation)) return;
        await clearReplicationState().catch(() => {});
        telemetryPhase("close_start");
        await closeDatabase().catch(() => {});
        telemetryPhase("close_complete");
        if (!isLocalScopeGenerationCurrent(generation)) return;

        await Promise.all([
          deleteIndexedDbByName(PROD_DB_NAME),
          deleteIndexedDbByName(PROD_CHECKPOINT_DB_NAME),
        ]);

        if (typeof indexedDB !== "undefined" && indexedDB.databases) {
          try {
            const databases = await indexedDB.databases();
            await Promise.all(
              databases
                .map((db) => db.name)
                .filter((name): name is string => Boolean(name))
                .map((name) => deleteIndexedDbByName(name)),
            );
          } catch {}
        }
        telemetryPhase("complete", "logged_out");
      });
    } catch (err) {
      telemetryPhase("error", err instanceof Error ? err.name : "Error");
      throw err;
    } finally {
      finishLocalScopeTransition(generation);
      handleClearSession();
    }
  }, [handleClearSession]);

  const switchOrganization = useCallback(
    async (org: Organization) => {
      if (!org?.id) return;
      if (org.id === organization?.id) return;
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      sessionCoordinatorRef.current.invalidate();

      const { error } = await authClient.organization.setActive({
        organizationId: org.id,
      });

      if (error) {
        throw new Error((error as { message?: string })?.message || "Failed to switch workspace");
      }

      localStorage.setItem("active_org_slug", org.slug);
      try {
        localStorage.setItem(CACHED_ORG_KEY, JSON.stringify(org));
      } catch {
        // ignore quota / private-mode failures
      }
      clearPermissionCache();
      setLocalScopeIdentityTarget(org.slug, user?.id ?? null);
      const telemetry = createScopeLifecycleTelemetry({
        previousPrincipalId: user?.id ?? null,
        nextPrincipalId: user?.id ?? null,
        previousOrgSlug: organization?.slug ?? null,
        orgSlug: org.slug,
      });

      try {
        await transitionLocalScope({
          orgSlug: org.slug,
          principalId: user?.id ?? null,
          closeDatabase: true,
          clearWhenUnbound: true,
          onPhase: (phase, info) => {
            telemetry.emit(phase, {
              transition_generation: info.generation,
              db_generation: info.dbGeneration,
              replication_state: info.replication.status,
              replication_exists: info.replication.exists,
              replication_running: info.replication.running,
              replication_in_flight: info.replication.inFlight,
              error_name: info.errorName ?? null,
              outcome:
                phase === "complete"
                  ? (info.scope?.state ?? "completed")
                  : phase === "stale"
                    ? "stale"
                    : null,
              backed_up_docs: info.scope?.backedUpDocs ?? null,
            });
          },
        });
      } catch (err) {
        console.warn("[AuthContext] Failed to clear local data on org switch:", err);
      }

      if (user) {
        identifyUserWithOrganization({ identify, group }, user.id, user, {
          roles: user.roles,
          primaryRole: user.role ?? null,
          organization: org,
          extra: { effective_permissions: effectivePermissions(user.roles ?? user.role ?? []) },
        });
      }
      track("org_switched", { from_org_id: organization?.id ?? null, to_org_id: org.id });
      window.location.assign(`/${org.slug}/home`);
    },
    [organization?.id, user],
  );

  const contextValue = useMemo<AuthContextType>(
    () => ({
      user,
      organization,
      teams,
      organizations,
      hasAcceptedTrial,
      isAuthenticated: !!user,
      isLoading,
      sessionVerified,
      isSessionChecking,
      refetch: fetchSession,
      switchOrganization,
      logout,
    }),
    [
      user,
      organization,
      teams,
      organizations,
      hasAcceptedTrial,
      isLoading,
      sessionVerified,
      isSessionChecking,
      fetchSession,
      switchOrganization,
      logout,
    ],
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  if (isDemoMode()) return <DemoAuthProvider>{children}</DemoAuthProvider>;
  return <StandardAuthProvider>{children}</StandardAuthProvider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
