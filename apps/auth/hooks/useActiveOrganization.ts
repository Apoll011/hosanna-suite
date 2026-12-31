// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { can, hasRole, primaryRole } from "@hosanna/auth";
import { identifyUserWithOrganization } from "@hosanna/analytics";
import { group, identify, track } from "@/lib/analytics";
import { useAuthUser } from "@/hooks/useAuthUser";
import { authClient } from "@/lib/auth/client";
import { activeRolesForMember, findViewerMember } from "@/lib/organization/activeRoles";
import {
  clearCachedOrg,
  readCachedActiveOrg,
  readCachedOrgList,
  writeCachedActiveOrg,
  writeCachedOrgList,
} from "@/lib/organization/cache";
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type OrgSummary = {
  id: string;
  name: string;
  slug: string;
  logo?: string | null;
};

export type OrgMember = {
  id: string;
  userId: string;
  role: string;
  createdAt?: string | Date;
  user?: {
    id?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
};

export type ActiveOrganization = OrgSummary & {
  metadata?: unknown;
  members?: OrgMember[];
  /** Cached signed-in membership used until the live member list arrives. */
  viewer?: OrgMember;
};

function parseMetadata(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

function normalizeMember(
  m: OrgMember & { name?: string; email?: string; image?: string },
): OrgMember {
  return {
    id: m.id,
    userId: m.userId || m.user?.id || m.id,
    role: m.role || "org.member",
    createdAt: m.createdAt,
    user: {
      id: m.user?.id || m.userId,
      name: m.user?.name ?? m.name ?? null,
      email: m.user?.email ?? m.email ?? null,
      image: m.user?.image ?? m.image ?? null,
    },
  };
}

function normalizeOrg(raw: ActiveOrganization): ActiveOrganization {
  return {
    ...raw,
    metadata: parseMetadata(raw.metadata),
    members: (raw.members ?? []).map((m) =>
      normalizeMember(m as OrgMember & { name?: string; email?: string; image?: string }),
    ),
  };
}

export type OrgCapabilities = {
  canManageOrg: boolean;
  canManageInvites: boolean;
  isOwner: boolean;
  canManageBilling: boolean;
  canAccessBilling: boolean;
  canExportBackup: boolean;
  canImportBackup: boolean;
  canViewLoginActivity: boolean;
  canManageMembers: boolean;
  canSendNotifications: boolean;
  canManageAi: boolean;
};

function capabilitiesForRoles(roles: string[]): OrgCapabilities {
  return {
    canManageOrg: can(roles, "organization.update"),
    canManageInvites: can(roles, "invitation.create"),
    isOwner: hasRole(roles, "owner"),
    canManageBilling: can(roles, "billing.manage"),
    canAccessBilling: can(roles, "billing.access"),
    canExportBackup: can(roles, "backup.export"),
    canImportBackup: can(roles, "backup.import"),
    canViewLoginActivity: can(roles, "member.update"),
    canManageMembers: can(roles, "member.update"),
    canSendNotifications: can(roles, "notification.sent"),
    canManageAi: can(roles, "ai.manage"),
  };
}

export type ActiveOrganizationValue = {
  user: ReturnType<typeof useAuthUser>["user"];
  userLoading: boolean;
  organizations: OrgSummary[];
  organization: ActiveOrganization | null;
  metadata: Record<string, unknown>;
  activeMember: OrgMember | null;
  activeRoles: string[];
  /** @deprecated Display value. Use `activeRoles`. */
  activeRole: string | null;
  capabilities: OrgCapabilities;
  /** True only when there is no cached/live org yet. */
  isLoading: boolean;
  /** Background refresh in flight (cache may already be showing). */
  isRefreshing: boolean;
  /** True while the active org's member roles are still unknown. */
  isRoleLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  setActive: (org: OrgSummary) => Promise<void>;
  switchOrganization: (org: OrgSummary) => Promise<boolean>;
};

const ActiveOrganizationContext = createContext<ActiveOrganizationValue | null>(null);

function useActiveOrganizationState(): ActiveOrganizationValue {
  const { user, isLoading: userLoading } = useAuthUser({
    loginRedirect: "/login?redirect=/account",
  });

  const [organizations, setOrganizations] = useState<OrgSummary[]>([]);
  const [organization, setOrganization] = useState<ActiveOrganization | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    const cachedList = readCachedOrgList();
    if (cachedList) {
      setOrganizations((prev) => (prev.length > 0 ? prev : cachedList));
    }
    const cachedOrg = readCachedActiveOrg();
    if (cachedOrg) {
      setOrganization((prev) => prev ?? cachedOrg);
      setIsLoading(false);
      if (!cachedOrg.viewer) setIsRefreshing(true);
    }
  }, []);

  const applyOrg = useCallback(
    (org: ActiveOrganization | null) => {
      setOrganization(org);
      writeCachedActiveOrg(org, findViewerMember(org?.members, org?.viewer, user?.id));
      if (org?.slug) localStorage.setItem("active_org_slug", org.slug);
    },
    [user?.id],
  );

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const [listRes, fullRes] = await Promise.all([
        authClient.organization.list({}),
        authClient.organization.getFullOrganization({ query: {} }),
      ]);

      const list = ((listRes.data ?? []) as OrgSummary[]) || [];
      setOrganizations(list);
      writeCachedOrgList(list);

      const full = fullRes.data as ActiveOrganization | null | undefined;
      if (full?.id) {
        applyOrg(normalizeOrg(full));
      } else {
        const storedSlug =
          typeof localStorage !== "undefined" ? localStorage.getItem("active_org_slug") : null;
        const fallback =
          (storedSlug ? list.find((o) => o.slug === storedSlug) : undefined) || list[0] || null;
        if (fallback) {
          await authClient.organization.setActive({ organizationSlug: fallback.slug });
          const again = await authClient.organization.getFullOrganization({ query: {} });
          const org = again.data as ActiveOrganization | null | undefined;
          applyOrg(org?.id ? normalizeOrg(org) : null);
        } else {
          applyOrg(null);
        }
      }
    } catch (err) {
      setError((err as Error)?.message || "Failed to load organization");
      // Keep cached org on transient failures.
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [applyOrg]);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      setIsLoading(false);
      setIsRefreshing(false);
      clearCachedOrg();
      setOrganization(null);
      setOrganizations([]);
      return;
    }
    void refresh();
  }, [user, userLoading, refresh]);

  const setActive = useCallback(
    async (org: OrgSummary) => {
      if (organization?.id === org.id) return;
      const previous = organization;
      const optimistic: ActiveOrganization = {
        id: org.id,
        name: org.name,
        slug: org.slug,
        logo: org.logo ?? null,
        metadata: {},
        members: [],
      };
      setIsRefreshing(true);
      setOrganization(optimistic);
      writeCachedActiveOrg(optimistic);
      localStorage.setItem("active_org_slug", org.slug);

      try {
        const { error } = await authClient.organization.setActive({
          organizationSlug: org.slug,
        });
        if (error) throw new Error(error.message ?? "Organization switch failed");
        await refresh();
        if (previous?.id && previous.id !== org.id) {
          track("auth_org_switched", { from_org_id: previous.id, to_org_id: org.id });
        }
      } catch (error) {
        applyOrg(previous);
        if (previous?.slug) localStorage.setItem("active_org_slug", previous.slug);
        else localStorage.removeItem("active_org_slug");
        setIsRefreshing(false);
        throw error;
      }
    },
    [applyOrg, organization, refresh],
  );

  const switchOrganization = useCallback(
    async (org: OrgSummary): Promise<boolean> => {
      try {
        await setActive(org);
        return true;
      } catch {
        return false;
      }
    },
    [setActive],
  );

  const activeMember = useMemo(
    () => findViewerMember(organization?.members, organization?.viewer, user?.id),
    [organization?.members, organization?.viewer, user?.id],
  );

  const activeRoles = useMemo(
    () => activeRolesForMember(activeMember, Boolean(organization)),
    [activeMember, organization],
  );
  const activeRole = activeRoles.length > 0 ? primaryRole(activeRoles) : null;
  const capabilities = useMemo(() => capabilitiesForRoles(activeRoles), [activeRoles]);

  const isRoleLoading =
    Boolean(organization) &&
    activeMember === null &&
    (userLoading || !user || isLoading || isRefreshing);

  const metadata = useMemo(() => parseMetadata(organization?.metadata), [organization?.metadata]);

  useEffect(() => {
    if (!user?.id || !organization?.id) return;
    identifyUserWithOrganization(
      { identify, group },
      user.id,
      {
        ...user,
        roles: activeRoles,
        role: activeRole,
      },
      {
        roles: activeRoles,
        primaryRole: activeRole,
        organization,
      },
    );
  }, [user, organization, activeRoles, activeRole]);

  return {
    user,
    userLoading,
    organizations,
    organization,
    metadata,
    activeMember,
    activeRoles,
    activeRole,
    capabilities,
    isLoading: (userLoading || isLoading) && !organization,
    isRefreshing: isRefreshing || (userLoading && Boolean(organization)),
    isRoleLoading,
    error,
    refresh,
    setActive,
    switchOrganization,
  };
}

/** Shared org state for account nav + org pages (one fetch, cached). */
export function ActiveOrganizationProvider({ children }: { children: ReactNode }) {
  const value = useActiveOrganizationState();
  return createElement(ActiveOrganizationContext.Provider, { value }, children);
}

export function useActiveOrganization(): ActiveOrganizationValue {
  const ctx = useContext(ActiveOrganizationContext);
  if (!ctx) {
    throw new Error("useActiveOrganization must be used within ActiveOrganizationProvider");
  }
  return ctx;
}
