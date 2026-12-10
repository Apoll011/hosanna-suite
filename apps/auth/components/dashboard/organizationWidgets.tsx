"use client";

import { parseRoles } from "@hosanna/auth";
import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import { authClient } from "@/lib/auth/client";
import { roleLabel } from "@/lib/organization/ui";
import { ensureActiveOrganizationSession } from "@/lib/services/api";
import { useI18n } from "@/lib/ui/i18n";
import { resolveEffectivePermissions } from "@hosanna/auth";
import type { WidgetRendererProps } from "@hosanna/dashboard/react";
import { Badge } from "@hosanna/ui";
import {
  Building2,
  CalendarRange,
  Check,
  ChevronRight,
  CreditCard,
  HardDrive,
  Mail,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getOrgCache,
  getListRowLimit,
  getWidgetDensity,
  invalidateOrgCache,
  setOrgCache,
  useOrganizationData,
  useOrganizationLoader,
  useWidgetPreview,
  WidgetDataError,
  WidgetEmptyState,
  WidgetHeader,
  WidgetHeaderLink,
  WidgetLoadingRows,
  WidgetLoadingStats,
  type FolderRow,
  type SongsResponse,
} from "./shared";

type SubscriptionRow = {
  id: string;
  plan: string;
  status: string;
  periodEnd?: string | Date | null;
  cancelAtPeriodEnd?: boolean | null;
  trialEnd?: string | Date | null;
  billingInterval?: string | null;
};

type SubscriptionWidgetState = {
  entitled: boolean;
  subscription: SubscriptionRow | null;
};

export function SubscriptionWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const preview = useWidgetPreview();
  const { organization } = useActiveOrganization();
  const density = getWidgetDensity(instance);
  const [reloadToken, setReloadToken] = useState(0);
  const [state, setState] = useState<{
    organizationId: string | null;
    value: SubscriptionWidgetState | null;
    loading: boolean;
    error: boolean;
  }>({ organizationId: null, value: null, loading: true, error: false });

  useEffect(() => {
    if (preview) return;
    let active = true;
    const orgId = organization?.id;
    if (!orgId) {
      setState({ organizationId: null, value: null, loading: false, error: false });
      return;
    }
    const cached = getOrgCache<SubscriptionWidgetState>(orgId, "subscription-details");
    if (cached !== undefined) {
      setState({ organizationId: orgId, value: cached, loading: false, error: false });
      return;
    }
    setState({ organizationId: orgId, value: null, loading: true, error: false });
    void ensureActiveOrganizationSession(orgId)
      .then(async () => {
        const [entitledRes, listRes] = await Promise.all([
          fetch("/api/billing/entitlement", { credentials: "include" }).then(async (res) => {
            if (!res.ok) throw new Error("Request failed");
            return (await res.json()) as { entitled: boolean };
          }),
          authClient.subscription
            .list({ query: { referenceId: orgId, customerType: "organization" } })
            .catch(() => ({ data: null })),
        ]);
        const rows = Array.isArray(listRes.data) ? (listRes.data as SubscriptionRow[]) : [];
        const activeSub =
          rows.find((row) => row.status === "active" || row.status === "trialing") ??
          rows[0] ??
          null;
        return { entitled: entitledRes.entitled, subscription: activeSub };
      })
      .then((value) => {
        setOrgCache(orgId, "subscription-details", value);
        if (active) setState({ organizationId: orgId, value, loading: false, error: false });
      })
      .catch(() => {
        if (active) setState({ organizationId: orgId, value: null, loading: false, error: true });
      });
    return () => {
      active = false;
    };
  }, [organization?.id, preview, reloadToken]);

  const reload = useCallback(() => {
    if (organization?.id) invalidateOrgCache(organization.id, "subscription-details");
    setReloadToken((token) => token + 1);
  }, [organization?.id]);

  const currentState = preview
    ? {
        organizationId: "preview",
        value: preview.subscription,
        loading: false,
        error: false,
      }
    : state.organizationId === (organization?.id ?? null)
      ? state
      : { organizationId: organization?.id ?? null, value: null, loading: true, error: false };
  const { value, loading, error } = currentState;
  const sub = value?.subscription;
  const isTrialing = sub?.status === "trialing";
  const isCanceling = Boolean(sub?.cancelAtPeriodEnd);
  const targetDate = isTrialing ? sub?.trialEnd : sub?.periodEnd;
  const daysLeft = targetDate
    ? Math.max(0, Math.ceil((new Date(targetDate).getTime() - Date.now()) / 86_400_000))
    : null;
  const formattedDate = targetDate
    ? new Date(targetDate).toLocaleDateString(locale, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  const badgeVariant = isCanceling
    ? "warning"
    : isTrialing
      ? "accent"
      : value?.entitled
        ? "success"
        : "neutral";
  const badgeText = isCanceling
    ? t("home.widgets.subscription.canceling")
    : isTrialing
      ? t("home.widgets.subscription.trialing")
      : value?.entitled
        ? t("home.widgets.subscription.active")
        : t("home.widgets.subscription.inactive");

  if (density === "compact" && !loading && !error && value) {
    return (
      <Link
        href="/account/organization/billing"
        className="flex h-full items-center justify-between gap-2"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-m3-text">
            {t("home.widgets.subscription.planName")}
          </p>
          {daysLeft !== null ? (
            <p className="text-caption tabular-nums">
              {isTrialing || isCanceling
                ? t("home.widgets.subscription.endsIn", { count: daysLeft })
                : t("home.widgets.subscription.renewsIn", { count: daysLeft })}
            </p>
          ) : null}
        </div>
        <Badge variant={badgeVariant} size="sm">
          {badgeText}
        </Badge>
      </Link>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={t("home.widgets.subscription.title")}
        action={
          !loading && !error && value ? (
            <Badge variant={badgeVariant} size="sm">
              {badgeText}
            </Badge>
          ) : null
        }
      />
      {loading ? (
        <WidgetLoadingRows count={2} />
      ) : error ? (
        <WidgetDataError
          message={t("home.widgets.error")}
          retryLabel={t("home.dashboard.retry")}
          onRetry={reload}
        />
      ) : value?.entitled ? (
        <div className="space-y-3">
          <div className="surface-inset flex items-center justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-m3-text">
                <Sparkles className="h-3.5 w-3.5 text-m3-primary" aria-hidden />
                {t("home.widgets.subscription.planName")}
              </p>
              <p className="text-caption">
                {sub?.billingInterval === "year"
                  ? t("home.widgets.subscription.annual")
                  : sub?.billingInterval
                    ? t("home.widgets.subscription.monthly")
                    : null}
                {daysLeft !== null
                  ? `${sub?.billingInterval ? " · " : ""}${
                      isTrialing || isCanceling
                        ? t("home.widgets.subscription.endsIn", { count: daysLeft })
                        : t("home.widgets.subscription.renewsIn", { count: daysLeft })
                    }`
                  : null}
              </p>
            </div>
            {formattedDate ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-caption tabular-nums">
                <CalendarRange className="h-3.5 w-3.5" aria-hidden />
                {formattedDate}
              </span>
            ) : null}
          </div>
          <Link
            href="/account/organization/billing"
            className="inline-flex items-center gap-1 text-xs font-medium text-m3-primary hover:underline"
          >
            {t("home.widgets.subscription.manage")}
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      ) : (
        <WidgetEmptyState
          icon={<CreditCard className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={t("home.widgets.subscription.inactive")}
          description={t("home.widgets.subscription.inactiveHint")}
          action={
            <Link
              href="/account/organization/billing"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-m3-primary px-3 py-1.5 text-xs font-semibold text-m3-on-primary shadow-sm transition-colors hover:bg-m3-primary-dark"
            >
              {t("home.widgets.subscription.manage")}
            </Link>
          }
        />
      )}
    </div>
  );
}

export function OrganizationOverviewWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const preview = useWidgetPreview();
  const liveOrg = useActiveOrganization();
  const organization = preview ? preview.organization : liveOrg.organization;
  const activeRole = preview ? preview.activeRole : liveOrg.activeRole;
  const capabilities = preview
    ? { canManageOrg: true, canExportBackup: true }
    : liveOrg.capabilities;
  const density = getWidgetDensity(instance);

  if (!organization) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <WidgetEmptyState
          icon={<Building2 className="h-4 w-4" />}
          size="sm"
          title={t("home.widgets.error")}
        />
      </div>
    );
  }

  const initials = organization.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const memberCount = organization.members?.length ?? 0;

  if (density === "compact") {
    return (
      <Link href="/account/organization/profile" className="flex h-full items-center gap-3">
        {organization.logo ? (
          <img
            src={organization.logo}
            alt=""
            className="h-9 w-9 shrink-0 rounded-lg border border-m3-border object-cover"
          />
        ) : (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-m3-border bg-m3-sidebar text-xs font-semibold text-m3-text">
            {initials || <Building2 className="h-4 w-4 text-m3-secondary" aria-hidden />}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-m3-text">{organization.name}</p>
          <p className="truncate text-caption">@{organization.slug}</p>
        </div>
        {activeRole ? (
          <Badge variant="neutral" size="sm">
            {activeRole}
          </Badge>
        ) : null}
      </Link>
    );
  }

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.orgOverview.title")}
        action={
          activeRole ? (
            <Badge variant="neutral" size="sm">
              {activeRole}
            </Badge>
          ) : null
        }
      />
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          {organization.logo ? (
            <img
              src={organization.logo}
              alt=""
              className="h-11 w-11 shrink-0 rounded-xl border border-m3-border object-cover"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-m3-border bg-m3-sidebar text-sm font-semibold text-m3-text">
              {initials || <Building2 className="h-5 w-5 text-m3-secondary" aria-hidden />}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-m3-text">{organization.name}</p>
            <p className="truncate text-caption tabular-nums">
              @{organization.slug} · {t("home.widgets.orgOverview.members", { count: memberCount })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Link
            href="/account/organization/profile"
            className="rounded-md border border-m3-border bg-m3-card px-2.5 py-1.5 text-xs font-medium text-m3-text transition-colors hover:bg-m3-hover"
          >
            {t("home.widgets.orgOverview.profileLink")}
          </Link>
          <Link
            href="/account/organization/members"
            className="rounded-md border border-m3-border bg-m3-card px-2.5 py-1.5 text-xs font-medium text-m3-text transition-colors hover:bg-m3-hover"
          >
            {t("home.widgets.orgOverview.membersLink")}
          </Link>
          {density === "expanded" && capabilities.canManageOrg ? (
            <Link
              href="/account/organization/regional"
              className="rounded-md border border-m3-border bg-m3-card px-2.5 py-1.5 text-xs font-medium text-m3-text transition-colors hover:bg-m3-hover"
            >
              {t("home.widgets.orgOverview.regionalLink")}
            </Link>
          ) : null}
          {density === "expanded" && capabilities.canExportBackup ? (
            <Link
              href="/account/organization/data"
              className="rounded-md border border-m3-border bg-m3-card px-2.5 py-1.5 text-xs font-medium text-m3-text transition-colors hover:bg-m3-hover"
            >
              {t("home.widgets.orgOverview.dataLink")}
            </Link>
          ) : null}
        </div>
      </div>
    </>
  );
}

type TeamRow = {
  id: string;
  name: string;
  memberCount: number;
  members: Array<{
    id: string;
    userId: string;
    name: string | null;
    email: string | null;
    image: string | null;
  }>;
};

export function TeamsWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const preview = useWidgetPreview();
  const loadTeams = useCallback(async (orgId: string) => {
    await ensureActiveOrganizationSession(orgId);
    const res = await fetch("/api/organization/teams", { credentials: "include" });
    if (!res.ok) throw new Error("Request failed");
    return (await res.json()) as { teams: TeamRow[] };
  }, []);
  const live = useOrganizationLoader("org-teams", loadTeams, !preview);
  const value = preview ? { teams: preview.teams } : live.value;
  const loading = preview ? false : live.loading;
  const error = preview ? false : live.error;
  const rowLimit = getListRowLimit(instance.h, "compact");
  const showAvatars = instance.w >= 4;
  const teams = (value?.teams ?? []).slice(0, rowLimit);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={t("home.widgets.teams.title")}
        action={
          <WidgetHeaderLink
            href="/account/organization/teams"
            label={t("home.widgets.teams.open")}
          />
        }
      />
      {loading ? (
        <WidgetLoadingRows count={3} avatar />
      ) : error ? (
        <WidgetDataError
          message={t("home.widgets.error")}
          retryLabel={t("home.dashboard.retry")}
          onRetry={live.reload}
        />
      ) : teams.length === 0 ? (
        <WidgetEmptyState
          icon={<Users className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={t("home.widgets.teams.empty")}
          description={t("home.widgets.teams.emptyHint")}
        />
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto overscroll-contain">
          {teams.map((team) => (
            <li key={team.id} className="flex items-center justify-between gap-2.5 py-1.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-m3-text">{team.name}</p>
                <p className="text-caption tabular-nums">
                  {t("home.widgets.teams.membersCount", { count: team.memberCount })}
                </p>
              </div>
              {showAvatars ? (
                <div className="flex -space-x-1.5">
                  {team.members.slice(0, 3).map((member) =>
                    member.image ? (
                      <img
                        key={member.id}
                        src={member.image}
                        alt=""
                        className="h-6 w-6 rounded-full border border-m3-card object-cover"
                      />
                    ) : (
                      <span
                        key={member.id}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-m3-card bg-m3-sidebar text-[10px] font-semibold text-m3-text"
                      >
                        {(member.name || member.email || "?")[0]?.toUpperCase()}
                      </span>
                    ),
                  )}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MembersWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const preview = useWidgetPreview();
  const liveOrg = useActiveOrganization();
  const organization = preview ? preview.organization : liveOrg.organization;
  const density = getWidgetDensity(instance);
  const members = useMemo(() => organization?.members ?? [], [organization?.members]);
  const avatarLimit = instance.h <= 1 ? 3 : instance.w >= 5 ? 10 : instance.w >= 4 ? 7 : 5;
  const roleLimit = instance.h >= 3 ? 8 : 4;
  const roleCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of members) {
      for (const role of parseRoles(m.role || "org.member")) {
        counts.set(role, (counts.get(role) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [members]);

  if (density === "compact") {
    return (
      <Link
        href="/account/organization/members"
        className="flex h-full items-center justify-between gap-2"
      >
        <div className="flex min-w-0 items-center gap-2">
          <UserCheck className="h-4 w-4 shrink-0 text-m3-secondary" aria-hidden />
          <span className="truncate text-sm font-semibold tabular-nums text-m3-text">
            {t("home.widgets.members.total", { count: members.length })}
          </span>
        </div>
        <div className="flex -space-x-1.5">
          {members.slice(0, 3).map((member) =>
            member.user?.image ? (
              <img
                key={member.id}
                src={member.user.image}
                alt=""
                className="h-6 w-6 rounded-full border border-m3-card object-cover"
              />
            ) : (
              <span
                key={member.id}
                className="flex h-6 w-6 items-center justify-center rounded-full border border-m3-card bg-m3-sidebar text-[10px] font-semibold text-m3-text"
              >
                {(member.user?.name || member.user?.email || "?")[0]?.toUpperCase()}
              </span>
            ),
          )}
        </div>
      </Link>
    );
  }

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.members.title")}
        action={
          <WidgetHeaderLink
            href="/account/organization/members"
            label={t("home.widgets.members.open")}
          />
        }
      />
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-m3-secondary" aria-hidden />
          <span className="text-sm font-semibold tabular-nums text-m3-text">
            {t("home.widgets.members.total", { count: members.length })}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {roleCounts.slice(0, roleLimit).map(([role, count]) => (
            <Badge key={role} variant="neutral" size="sm" className="tabular-nums">
              {roleLabel(role, t)} · {count}
            </Badge>
          ))}
        </div>

        {members.length > 0 ? (
          <div className="flex items-center gap-1.5 pt-0.5">
            <div className="flex -space-x-2">
              {members.slice(0, avatarLimit).map((member) =>
                member.user?.image ? (
                  <img
                    key={member.id}
                    src={member.user.image}
                    alt=""
                    className="h-7 w-7 rounded-full border-2 border-m3-card object-cover"
                  />
                ) : (
                  <span
                    key={member.id}
                    className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-m3-card bg-m3-sidebar text-[11px] font-semibold text-m3-text"
                  >
                    {(member.user?.name || member.user?.email || "?")[0]?.toUpperCase()}
                  </span>
                ),
              )}
            </div>
            {members.length > avatarLimit ? (
              <span className="text-caption tabular-nums">+{members.length - avatarLimit}</span>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  );
}

type InvitationRow = {
  id: string;
  email: string;
  role?: string | null;
  status: string;
};

export function InvitationsWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const preview = useWidgetPreview();
  const { organization, capabilities } = useActiveOrganization();
  const density = getWidgetDensity(instance);
  const loadInvites = useCallback(
    async (orgId: string) => {
      if (!capabilities.canManageInvites) return [] as InvitationRow[];
      const { data } = await authClient.organization.listInvitations({
        query: { organizationId: orgId },
      });
      return Array.isArray(data)
        ? (data as InvitationRow[]).filter((inv) => inv.status === "pending")
        : [];
    },
    [capabilities.canManageInvites],
  );
  const live = useOrganizationLoader(
    `org-pending-invites-${capabilities.canManageInvites}`,
    loadInvites,
    Boolean(organization?.id) && !preview,
  );
  const value = preview ? preview.invitations : live.value;
  const loading = preview ? false : live.loading;
  const error = preview ? false : live.error;
  const invites = value ?? [];
  const rowLimit = getListRowLimit(instance.h, "compact");

  if (density === "compact" && !loading && !error) {
    return (
      <Link
        href="/account/organization/members"
        className="flex h-full items-center justify-between gap-2"
      >
        <span className="truncate text-sm font-medium text-m3-text">
          {t("home.widgets.invitations.title")}
        </span>
        <Badge
          variant={invites.length > 0 ? "accent" : "neutral"}
          size="sm"
          className="tabular-nums"
        >
          {invites.length}
        </Badge>
      </Link>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={t("home.widgets.invitations.title")}
        action={
          <WidgetHeaderLink
            href="/account/organization/members"
            label={t("home.widgets.invitations.open")}
          />
        }
      />
      {loading ? (
        <WidgetLoadingRows count={2} />
      ) : error ? (
        <WidgetDataError
          message={t("home.widgets.error")}
          retryLabel={t("home.dashboard.retry")}
          onRetry={live.reload}
        />
      ) : invites.length === 0 ? (
        <WidgetEmptyState
          icon={<Mail className="h-4 w-4" />}
          badgeIcon={<Check className="h-3.5 w-3.5" />}
          tone="success"
          size={instance.h <= 2 ? "sm" : "md"}
          title={t("home.widgets.invitations.empty")}
          description={t("home.widgets.invitations.emptyHint")}
        />
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto overscroll-contain">
          {invites.slice(0, rowLimit).map((inv) => (
            <li key={inv.id} className="flex items-center justify-between gap-2 py-1.5">
              <span className="truncate text-sm text-m3-text">{inv.email}</span>
              {inv.role ? (
                <Badge variant="neutral" size="sm">
                  {roleLabel(inv.role, t)}
                </Badge>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function WorkspaceUsageWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const preview = useWidgetPreview();
  const liveOrg = useActiveOrganization();
  const organization = preview ? preview.organization : liveOrg.organization;
  const activeRoles = preview ? [preview.activeRole] : liveOrg.activeRoles;
  const capabilities = preview
    ? { canManageOrg: true, canExportBackup: true }
    : liveOrg.capabilities;
  const density = getWidgetDensity(instance);
  const perms = useMemo(
    () => new Set(resolveEffectivePermissions({ roles: activeRoles }).allowed),
    [activeRoles],
  );
  const canSongs = perms.has("song.access");
  const canFolders = perms.has("folder.access");
  const canServices = perms.has("service.access");
  const canCollections = perms.has("collection.access");
  const canAgenda = perms.has("agenda.access");

  const songs = useOrganizationData<SongsResponse>("songs-summary", "/songs?limit=150", canSongs);
  const folders = useOrganizationData<FolderRow[]>("folders-summary", "/folders", canFolders);
  const services = useOrganizationData<unknown[]>(
    "services",
    "/services?metadataOnly=true",
    canServices,
  );
  const collections = useOrganizationData<{ id: string }[]>(
    "collections",
    "/collections",
    canCollections,
  );
  const agenda = useOrganizationData<{ id: string }[]>(
    "agenda-events",
    "/agenda-events",
    canAgenda,
  );

  const loading =
    (canSongs && songs.loading) ||
    (canFolders && folders.loading) ||
    (canServices && services.loading);

  const items = [
    canSongs && {
      key: "songs",
      label: t("home.widgets.workspaceUsage.songs"),
      value: songs.value?.total ?? 0,
    },
    canFolders && {
      key: "folders",
      label: t("home.widgets.workspaceUsage.folders"),
      value: folders.value?.length ?? 0,
    },
    canCollections && {
      key: "collections",
      label: t("home.widgets.workspaceUsage.collections"),
      value: collections.value?.length ?? 0,
    },
    canServices && {
      key: "services",
      label: t("home.widgets.workspaceUsage.services"),
      value: services.value?.length ?? 0,
    },
    canAgenda && {
      key: "agenda",
      label: t("home.widgets.workspaceUsage.agenda"),
      value: agenda.value?.length ?? 0,
    },
    {
      key: "members",
      label: t("home.widgets.workspaceUsage.members"),
      value: organization?.members?.length ?? 0,
    },
  ].filter(Boolean) as Array<{ key: string; label: string; value: number }>;

  const visibleItems = density === "compact" && items.length > 3 ? items.slice(0, 3) : items;
  const gridCols = instance.w <= 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WidgetHeader
        title={t("home.widgets.workspaceUsage.title")}
        action={
          capabilities.canExportBackup ? (
            <WidgetHeaderLink
              href="/account/organization/data"
              label={t("home.widgets.workspaceUsage.open")}
            />
          ) : null
        }
      />
      {loading ? (
        <WidgetLoadingStats count={6} columns={instance.w <= 2 ? 2 : 3} />
      ) : visibleItems.length === 0 ? (
        <WidgetEmptyState
          icon={<HardDrive className="h-4 w-4" />}
          size={instance.h <= 2 ? "sm" : "md"}
          title={t("home.widgets.error")}
        />
      ) : (
        <div className={`grid gap-2 ${density === "compact" ? "grid-cols-3" : gridCols}`}>
          {visibleItems.map((item) => (
            <div key={item.key} className="surface-inset px-3 py-2">
              <p className="text-caption truncate">{item.label}</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-m3-text">{item.value}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
