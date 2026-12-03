/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Input, Spinner, Surface } from "@hosanna/ui";
import type { Service, Song } from "@hosanna/workspace-data/types";
import {
  CalendarClock,
  ChevronRight,
  Clock3,
  ExternalLink,
  ListMusic,
  Music2,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { useI18n, type TranslationKey } from "@/src/lib/i18n";
import { computeSetlistInsights, type SongPlayStat } from "@/src/utils/setlistInsights";
import { isDateInRange, type PlanningAnalyticsRange } from "@/src/utils/planningAnalytics";

type SortKey = "frequency" | "lastPlayed" | "title";
type SortDir = "asc" | "desc";

function FrequencyBar({ count, max }: { count: number; max: number }) {
  const pct = max <= 0 ? 0 : Math.round((count / max) * 100);
  return (
    <div className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-m3-sidebar sm:w-20">
      <div
        className="h-full rounded-full bg-m3-primary transition-[width]"
        style={{ width: `${Math.max(pct, count > 0 ? 8 : 0)}%` }}
      />
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-md border border-m3-border bg-m3-sidebar/60 p-3.5">
      <span className="block text-2xl font-semibold tabular-nums text-m3-text">{value}</span>
      <span className="text-caption">{label}</span>
    </div>
  );
}

export interface AnalyticsSetlistTabProps {
  songs: readonly Song[];
  services: readonly Service[];
  range: PlanningAnalyticsRange;
  locale: string;
  onOpenService: (id: string) => void;
}

export const AnalyticsSetlistTab: React.FC<AnalyticsSetlistTabProps> = ({
  songs,
  services,
  range,
  locale,
  onOpenService,
}) => {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("frequency");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const rangeServices = useMemo(
    () => services.filter((service) => isDateInRange(service.date.slice(0, 10), range)),
    [services, range],
  );

  const summary = useMemo(
    () => computeSetlistInsights(songs, rangeServices),
    [songs, rangeServices],
  );

  const maxPlays = summary.mostPlayed[0]?.playCount ?? 0;
  const formatCount = (value: number) => new Intl.NumberFormat(locale).format(value);
  const formatDate = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

  const formatLastPlayed = (song: SongPlayStat) => {
    if (!song.lastPlayed) return t("analytics.setlist.neverPlayed");
    if (song.daysSinceLastPlayed === 0) return t("analytics.setlist.playedToday");
    if (song.daysSinceLastPlayed === 1) return t("analytics.setlist.playedYesterday");
    return t("analytics.setlist.daysAgo", {
      count: song.daysSinceLastPlayed ?? 0,
      date: formatDate(song.lastPlayed),
    });
  };

  const formatPlays = (count: number) =>
    t("analytics.setlist.plays", { count: formatCount(count) });

  const filteredSongs = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    let list = summary.songs;
    if (normalized) {
      list = list.filter(
        (song) =>
          song.title.toLowerCase().includes(normalized) ||
          song.artist.toLowerCase().includes(normalized),
      );
    }

    return [...list].sort((a, b) => {
      let comparison = 0;
      if (sortKey === "frequency") comparison = a.playCount - b.playCount;
      else if (sortKey === "lastPlayed") comparison = (a.lastPlayed ?? "").localeCompare(b.lastPlayed ?? "");
      else comparison = a.title.localeCompare(b.title);
      return sortDir === "asc" ? comparison : -comparison;
    });
  }, [summary.songs, query, sortKey, sortDir]);

  const sortOptions: Array<{ id: SortKey; labelKey: TranslationKey }> = [
    { id: "frequency", labelKey: "analytics.setlist.sort.frequency" },
    { id: "lastPlayed", labelKey: "analytics.setlist.sort.lastPlayed" },
    { id: "title", labelKey: "analytics.setlist.sort.title" },
  ];

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((direction) => (direction === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(key === "title" ? "asc" : "desc");
  };

  if (songs.length === 0 && rangeServices.length === 0) {
    return (
      <Surface>
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
          <ListMusic className="h-9 w-9 text-m3-secondary/70" />
          <p className="text-sm font-semibold text-m3-text">{t("analytics.setlist.emptyTitle")}</p>
          <p className="max-w-md text-caption">{t("analytics.setlist.emptyDesc")}</p>
        </div>
      </Surface>
    );
  }

  return (
    <div className="space-y-6">
      <Surface>
        <div className="flex flex-col gap-5">
          <div>
            <h2 className="flex items-center gap-2 text-title text-m3-text">
              <ListMusic className="h-5 w-5 text-m3-primary" />
              {t("analytics.setlist.title")}
            </h2>
            <p className="mt-1 text-muted">{t("analytics.setlist.desc")}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              value={formatCount(summary.songsPlayed)}
              label={t("analytics.setlist.statPlayed")}
            />
            <Stat
              value={formatCount(summary.songsNeverPlayed)}
              label={t("analytics.setlist.statNever")}
            />
            <Stat
              value={formatCount(summary.totalPlays)}
              label={t("analytics.setlist.statTotalPlays")}
            />
            <Stat
              value={formatCount(summary.pastServiceCount)}
              label={t("analytics.setlist.statServices")}
            />
          </div>
        </div>
      </Surface>

      <div className="grid gap-6 sm:grid-cols-2">
        <InsightSection
          title={t("analytics.setlist.sections.mostPlayed")}
          desc={t("analytics.setlist.sections.mostPlayedDesc")}
          icon={TrendingUp}
          songs={summary.mostPlayed}
          maxPlays={maxPlays}
          empty={t("analytics.setlist.emptyPlays")}
          formatLastPlayed={formatLastPlayed}
          formatPlays={formatPlays}
          onOpenService={onOpenService}
        />
        <InsightSection
          title={t("analytics.setlist.sections.recent")}
          desc={t("analytics.setlist.sections.recentDesc")}
          icon={Clock3}
          songs={summary.recentlyPlayed}
          maxPlays={maxPlays}
          empty={t("analytics.setlist.emptyRecent")}
          formatLastPlayed={formatLastPlayed}
          formatPlays={formatPlays}
          onOpenService={onOpenService}
        />
        <InsightSection
          title={t("analytics.setlist.sections.overdue")}
          desc={t("analytics.setlist.sections.overdueDesc")}
          icon={CalendarClock}
          songs={summary.overdue}
          maxPlays={maxPlays}
          empty={t("analytics.setlist.emptyOverdue")}
          formatLastPlayed={formatLastPlayed}
          formatPlays={formatPlays}
          onOpenService={onOpenService}
        />
        <InsightSection
          title={
            summary.neverPlayed.length > 0
              ? t("analytics.setlist.sections.never")
              : t("analytics.setlist.sections.rarely")
          }
          desc={
            summary.neverPlayed.length > 0
              ? t("analytics.setlist.sections.neverDesc")
              : t("analytics.setlist.sections.rarelyDesc")
          }
          icon={Sparkles}
          songs={summary.neverPlayed.length > 0 ? summary.neverPlayed : summary.rarelyPlayed}
          maxPlays={maxPlays}
          empty={t("analytics.setlist.emptyNever")}
          formatLastPlayed={formatLastPlayed}
          formatPlays={formatPlays}
          onOpenService={onOpenService}
        />
      </div>

      <Surface padding="none" className="overflow-hidden">
        <div className="space-y-3 border-b border-m3-border px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-m3-text">
              {t("analytics.setlist.allSongs")}
            </h3>
            <p className="mt-1 text-caption">{t("analytics.setlist.allSongsDesc")}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex-1">
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("analytics.setlist.searchPlaceholder")}
                icon={<Search className="h-4 w-4" />}
              />
            </div>
            <div className="flex items-center gap-1 overflow-x-auto">
              {sortOptions.map((option) => {
                const activeSort = sortKey === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => toggleSort(option.id)}
                    className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      activeSort
                        ? "bg-m3-primary text-white"
                        : "bg-m3-sidebar text-m3-secondary hover:text-m3-text"
                    }`}
                  >
                    {t(option.labelKey)}
                    {activeSort ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="divide-y divide-m3-border">
          {filteredSongs.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-m3-secondary">
              {t("analytics.setlist.noMatch")}
            </p>
          ) : (
            filteredSongs.map((song) => {
              const canOpenService = Boolean(song.lastServiceId);
              const content = (
                <>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-m3-text">
                      {song.title}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-m3-secondary">
                      {song.artist || "—"}
                      {song.lastServiceName ? ` · ${song.lastServiceName}` : ""}
                      {song.upcomingCount > 0
                        ? ` · ${t("analytics.setlist.upcoming", {
                            count: formatCount(song.upcomingCount),
                          })}`
                        : ""}
                    </span>
                  </div>
                  <div className="hidden shrink-0 flex-col items-end gap-0.5 sm:flex">
                    <span className="text-xs font-semibold tabular-nums text-m3-text">
                      {formatPlays(song.playCount)}
                    </span>
                    <span className="text-caption">{formatLastPlayed(song)}</span>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5 sm:hidden">
                    <span className="text-xs font-semibold tabular-nums">
                      {formatCount(song.playCount)}×
                    </span>
                  </div>
                  <FrequencyBar count={song.playCount} max={maxPlays || 1} />
                  {canOpenService ? (
                    <ExternalLink className="h-4 w-4 shrink-0 text-m3-secondary/50 group-hover:text-m3-primary" />
                  ) : (
                    <span className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                </>
              );

              return (
                <div key={song.songId} className="px-2 py-1 sm:px-3">
                  {canOpenService ? (
                    <button
                      type="button"
                      onClick={() => onOpenService(song.lastServiceId as string)}
                      aria-label={t("analytics.setlist.openService", { name: song.title })}
                      className="group flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-3 text-left transition-colors hover:bg-m3-sidebar/80"
                    >
                      {content}
                    </button>
                  ) : (
                    <div className="flex w-full items-center gap-3 px-3 py-3">{content}</div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </Surface>

      <p className="text-caption text-m3-secondary">{t("analytics.setlist.drillDownHint")}</p>
    </div>
  );
};

function InsightSection({
  title,
  desc,
  icon: Icon,
  songs,
  maxPlays,
  empty,
  formatLastPlayed,
  formatPlays,
  onOpenService,
}: {
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  songs: SongPlayStat[];
  maxPlays: number;
  empty: string;
  formatLastPlayed: (song: SongPlayStat) => string;
  formatPlays: (count: number) => string;
  onOpenService: (id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <Surface padding="none" className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-m3-border px-5 py-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-m3-text">
          <Icon className="h-4 w-4 text-m3-primary" />
          {title}
        </h3>
        <p className="mt-1 text-caption">{desc}</p>
      </div>
      <div className="flex-1 space-y-0.5 p-2 sm:p-3">
        {songs.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-m3-secondary">{empty}</p>
        ) : (
          songs.map((song) => {
            const canOpenService = Boolean(song.lastServiceId);
            const content = (
              <>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-m3-sidebar group-hover:bg-m3-primary/10">
                  <Music2 className="h-4 w-4 text-m3-secondary group-hover:text-m3-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-m3-text">
                    {song.title}
                  </span>
                  <span className="block truncate text-xs text-m3-secondary">
                    {song.artist || "—"}
                    {" · "}
                    {formatLastPlayed(song)}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <FrequencyBar count={song.playCount} max={maxPlays || 1} />
                  <span className="w-10 text-right text-xs font-semibold tabular-nums text-m3-text">
                    {formatPlays(song.playCount)}
                  </span>
                  {canOpenService ? (
                    <ChevronRight className="h-4 w-4 text-m3-secondary/50 group-hover:text-m3-primary" />
                  ) : (
                    <span className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
              </>
            );

            return canOpenService ? (
              <button
                key={song.songId}
                type="button"
                onClick={() => onOpenService(song.lastServiceId as string)}
                aria-label={t("analytics.setlist.openService", { name: song.title })}
                className="group flex w-full cursor-pointer items-center gap-3 rounded-md border border-transparent px-3 py-2.5 text-left transition-colors hover:border-m3-primary/20 hover:bg-m3-primary/5"
              >
                {content}
              </button>
            ) : (
              <div key={song.songId} className="flex w-full items-center gap-3 px-3 py-2.5">
                {content}
              </div>
            );
          })
        )}
      </div>
    </Surface>
  );
}
