/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { EmptyState, Spinner } from "@hosanna/ui";
import { useAllSongs } from "@hosanna/workspace-data/react";
import {
  CalendarClock,
  Clock3,
  FileClock,
  History,
  ListMusic,
  PlusCircle,
  RefreshCw,
} from "lucide-react";
import React, { useMemo } from "react";

import { useI18n } from "@/src/lib/i18n";
import { computeLibraryActivity, type LibraryActivitySong } from "@/src/lib/studioInsights";

import { AnalyticsCard, MonthlyBarChart, StatCard } from "./AnalyticsCards";

export interface ActivityTabProps {
  active: boolean;
}

function RecentSongRow({ song, dateLabel }: { song: LibraryActivitySong; dateLabel: string }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-md bg-m3-sidebar flex items-center justify-center shrink-0">
          <ListMusic className="w-4 h-4 text-m3-secondary" />
        </div>
        <div className="min-w-0">
          <span className="block text-sm font-medium text-m3-text truncate">{song.title}</span>
          {song.artist ? <span className="block text-caption truncate">{song.artist}</span> : null}
        </div>
      </div>
      <span className="text-caption tabular-nums shrink-0">{dateLabel}</span>
    </div>
  );
}

export const ActivityTab: React.FC<ActivityTabProps> = ({ active }) => {
  const { t, locale } = useI18n();
  const { songsQuery } = useAllSongs();
  const songs = useMemo(() => songsQuery.data?.songs ?? [], [songsQuery.data?.songs]);
  const insights = useMemo(() => computeLibraryActivity(songs), [songs]);

  if (!active) return null;

  if (songsQuery.isLoading && songs.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" label={t("common.loading")} />
      </div>
    );
  }

  if (songs.length === 0) {
    return (
      <EmptyState
        icon={<History className="w-6 h-6" />}
        title={t("analytics.activity.emptyTitle")}
        description={t("analytics.activity.emptyDesc")}
      />
    );
  }

  const countFormat = new Intl.NumberFormat(locale);
  const dateFormat = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  const hasGrowth = insights.months.some((month) => month.added + month.updated > 0);

  return (
    <div className="space-y-6 w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<PlusCircle className="w-4 h-4" />}
          label={t("analytics.activity.stats.added")}
          value={countFormat.format(insights.addedLast30)}
        />
        <StatCard
          icon={<RefreshCw className="w-4 h-4" />}
          label={t("analytics.activity.stats.updated")}
          value={countFormat.format(insights.updatedLast30)}
        />
        <StatCard
          icon={<FileClock className="w-4 h-4" />}
          label={t("analytics.activity.stats.stale")}
          value={countFormat.format(insights.staleCount)}
          hint={t("analytics.activity.stats.staleHint")}
        />
        <StatCard
          icon={<Clock3 className="w-4 h-4" />}
          label={t("analytics.activity.stats.averageAge")}
          value={
            insights.averageAgeDays == null
              ? "—"
              : t("analytics.activity.stats.days", {
                  days: countFormat.format(insights.averageAgeDays),
                })
          }
        />
      </div>

      <AnalyticsCard
        title={t("analytics.activity.growth.title")}
        description={t("analytics.activity.growth.desc")}
        icon={<CalendarClock className="w-4 h-4 text-m3-primary" />}
      >
        {hasGrowth ? (
          <MonthlyBarChart
            months={insights.months}
            addedLabel={t("analytics.activity.growth.added")}
            updatedLabel={t("analytics.activity.growth.updated")}
            locale={locale}
            ariaLabel={t("analytics.activity.growth.title")}
          />
        ) : (
          <p className="px-5 py-10 text-center text-caption">
            {t("analytics.activity.growth.empty")}
          </p>
        )}
      </AnalyticsCard>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2 items-start">
        <AnalyticsCard
          title={t("analytics.activity.recentUpdated.title")}
          description={t("analytics.activity.recentUpdated.desc")}
          icon={<RefreshCw className="w-4 h-4 text-m3-primary" />}
        >
          {insights.recentlyUpdated.length === 0 ? (
            <p className="px-5 py-8 text-center text-caption">
              {t("analytics.activity.recentUpdated.empty")}
            </p>
          ) : (
            <div className="divide-y divide-m3-border">
              {insights.recentlyUpdated.map((song) => (
                <RecentSongRow
                  key={song.id}
                  song={song}
                  dateLabel={dateFormat.format(new Date(song.date))}
                />
              ))}
            </div>
          )}
        </AnalyticsCard>

        <AnalyticsCard
          title={t("analytics.activity.recentAdded.title")}
          description={t("analytics.activity.recentAdded.desc")}
          icon={<PlusCircle className="w-4 h-4 text-m3-primary" />}
        >
          {insights.recentlyAdded.length === 0 ? (
            <p className="px-5 py-8 text-center text-caption">
              {t("analytics.activity.recentAdded.empty")}
            </p>
          ) : (
            <div className="divide-y divide-m3-border">
              {insights.recentlyAdded.map((song) => (
                <RecentSongRow
                  key={song.id}
                  song={song}
                  dateLabel={dateFormat.format(new Date(song.date))}
                />
              ))}
            </div>
          )}
        </AnalyticsCard>
      </div>
    </div>
  );
};
