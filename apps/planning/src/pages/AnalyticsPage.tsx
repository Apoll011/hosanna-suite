/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { getPersonalSettings, writeThemeCookie } from "@hosanna/auth";
import { isDemoMode } from "@hosanna/demo";
import { warmHosannaAppOrigin } from "@hosanna/logos-ai";
import { useAuth } from "@/src/contexts/AuthContext";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import { Spinner, Tabs, useCanAny } from "@hosanna/ui";
import { useAgenda, useAllSongs, useServices } from "@hosanna/workspace-data/react";
import { BarChart3, ListMusic, Users } from "lucide-react";
import React, { useCallback, useMemo } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { AnalyticsRangeFilter } from "@/src/components/analytics/AnalyticsFilters";
import { AnalyticsOverviewTab } from "@/src/components/analytics/AnalyticsOverviewTab";
import { AnalyticsParticipationTab } from "@/src/components/analytics/AnalyticsParticipationTab";
import { AnalyticsSetlistTab } from "@/src/components/analytics/AnalyticsSetlistTab";
import {
  buildPlanningAnalytics,
  DEFAULT_PLANNING_ANALYTICS_RANGE,
  PLANNING_ANALYTICS_RANGE_IDS,
  resolvePlanningAnalyticsRange,
  type PlanningAnalyticsRangeId,
} from "@/src/utils/planningAnalytics";
import { PLANNING_ANALYTICS_PERMISSIONS } from "@/src/utils/planningAnalyticsAccess";
import { buildStudioSongUrl, resolveStudioOrigin } from "@/src/utils/studioLinks";

type AnalyticsTab = "overview" | "participation" | "setlist";

const ANALYTICS_TABS: readonly AnalyticsTab[] = ["overview", "participation", "setlist"];

function isAnalyticsTab(value: string | null): value is AnalyticsTab {
  return value !== null && ANALYTICS_TABS.includes(value as AnalyticsTab);
}

function isAnalyticsRange(value: string | null): value is PlanningAnalyticsRangeId {
  return value !== null && PLANNING_ANALYTICS_RANGE_IDS.includes(value as PlanningAnalyticsRangeId);
}

export const AnalyticsPage: React.FC = () => {
  const { t, locale } = useI18n();
  const { organization } = useAuth();
  const { navigate } = useAppNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { granted: canViewAnalytics, loading: permissionsLoading } = useCanAny([
    ...PLANNING_ANALYTICS_PERMISSIONS,
  ]);

  const { servicesQuery } = useServices(true);
  const { events, definitions, isLoading: eventsLoading } = useAgenda();
  const { songsQuery } = useAllSongs();

  const rangeIdParam = searchParams.get("range");
  const rangeId = isAnalyticsRange(rangeIdParam) ? rangeIdParam : DEFAULT_PLANNING_ANALYTICS_RANGE;
  const tabParam = searchParams.get("tab");
  const activeTab = isAnalyticsTab(tabParam) ? tabParam : "overview";

  const now = useMemo(() => new Date(), []);
  const range = useMemo(() => resolvePlanningAnalyticsRange(rangeId, now), [rangeId, now]);
  const services = useMemo(() => servicesQuery.data ?? [], [servicesQuery.data]);
  const songs = useMemo(() => songsQuery.data?.songs ?? [], [songsQuery.data]);

  const memberNamesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of organization?.members ?? []) {
      const name = member.user?.name?.trim() || member.user?.email?.trim() || "";
      if (member.id && name) map.set(member.id, name);
    }
    return map;
  }, [organization?.members]);

  const summary = useMemo(
    () =>
      buildPlanningAnalytics({
        services,
        events,
        range,
        now,
        organizationId: organization?.id,
        memberNamesById,
      }),
    [events, memberNamesById, now, organization?.id, range, services],
  );

  const categoriesById = useMemo(
    () => Object.fromEntries(definitions.map((definition) => [definition.id, definition])),
    [definitions],
  );

  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const openService = (id: string) => navigate(`${slugPrefix}/services/${id}`);
  const openEvent = (id: string) => navigate(`${slugPrefix}/events/${id}`);
  const demoMode = isDemoMode();
  const studioOrigin = useMemo(() => resolveStudioOrigin(), []);
  const getSongHref = useCallback(
    (songId: string) => buildStudioSongUrl(songId, organization?.slug, studioOrigin, { demoMode }),
    [demoMode, organization?.slug, studioOrigin],
  );
  const prepareSongOpen = useCallback(() => {
    warmHosannaAppOrigin(studioOrigin);
    writeThemeCookie(getPersonalSettings().theme);
  }, [studioOrigin]);

  const updateParams = (patch: Record<string, string | null>) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const [key, value] of Object.entries(patch)) {
          if (value === null) next.delete(key);
          else next.set(key, value);
        }
        return next;
      },
      { replace: true },
    );
  };

  if (permissionsLoading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-m3-bg">
        <Spinner size="lg" label={t("common.loading")} />
      </div>
    );
  }

  if (!canViewAnalytics) {
    return <Navigate to={slugPrefix ? `${slugPrefix}/home` : "/home"} replace />;
  }

  const isLoading =
    (servicesQuery.isLoading && services.length === 0) ||
    (eventsLoading && events.length === 0) ||
    (songsQuery.isLoading && songs.length === 0);

  const tabItems = [
    {
      id: "overview",
      label: t("analytics.tabs.overview"),
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: "participation",
      label: t("analytics.tabs.participation"),
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "setlist",
      label: t("analytics.tabs.setlist"),
      icon: <ListMusic className="h-4 w-4" />,
    },
  ];

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-m3-bg">
      <div className="shrink-0 border-b border-m3-border/60 px-4 pb-2 pt-2 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs
            aria-label={t("analytics.title")}
            items={tabItems}
            value={activeTab}
            onChange={(value) => {
              if (value !== activeTab) track("analytics_tab_changed", { tab: value });
              updateParams({ tab: value === "overview" ? null : value });
            }}
            className="min-w-0 max-w-full"
          />

          <AnalyticsRangeFilter
            value={rangeId}
            onChange={(value) => {
              if (value !== rangeId) track("analytics_range_changed", { range: value });
              updateParams({ range: value });
            }}
            label={t("analytics.rangeLabel")}
            t={t}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 pb-12 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Spinner size="lg" label={t("common.loading")} />
          </div>
        ) : activeTab === "overview" ? (
          <AnalyticsOverviewTab
            summary={summary}
            locale={locale}
            organizationName={organization?.name ?? ""}
            categoriesById={categoriesById}
            onOpenService={openService}
            onOpenEvent={openEvent}
          />
        ) : activeTab === "participation" ? (
          <AnalyticsParticipationTab
            summary={summary}
            events={events}
            locale={locale}
            categoriesById={categoriesById}
            onOpenEvent={openEvent}
          />
        ) : (
          <AnalyticsSetlistTab
            songs={songs}
            services={services}
            range={range}
            locale={locale}
            getSongHref={getSongHref}
            onPrepareSong={prepareSongOpen}
          />
        )}
      </div>
    </div>
  );
};
