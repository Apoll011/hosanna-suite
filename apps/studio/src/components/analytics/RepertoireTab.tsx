/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { EmptyState, Spinner } from "@hosanna/ui";
import { useAllSongs } from "@hosanna/workspace-data/react";
import { AudioLines, Gauge, KeyRound, ListMusic, Music2, Tags, UserRound } from "lucide-react";
import React, { useMemo } from "react";

import { useI18n } from "@/src/lib/i18n";
import {
  computeRepertoireInsights,
  type CoverageFieldId,
  type TempoBucketId,
} from "@/src/lib/studioInsights";

import { AnalyticsCard, DistributionRow, StatCard } from "./AnalyticsCards";

export interface RepertoireTabProps {
  active: boolean;
}

const TEMPO_TONE: Record<TempoBucketId, "primary" | "emerald" | "amber" | "rose"> = {
  slow: "primary",
  moderate: "emerald",
  upbeat: "amber",
  fast: "rose",
  unknown: "primary",
};

function CardNote({ children }: { children: React.ReactNode }) {
  return <p className="border-t border-m3-border px-5 py-3 text-caption">{children}</p>;
}

export const RepertoireTab: React.FC<RepertoireTabProps> = ({ active }) => {
  const { t, locale } = useI18n();
  const { songsQuery } = useAllSongs();
  const songs = useMemo(() => songsQuery.data?.songs ?? [], [songsQuery.data?.songs]);
  const insights = useMemo(() => computeRepertoireInsights(songs), [songs]);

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
        icon={<ListMusic className="w-6 h-6" />}
        title={t("analytics.repertoire.emptyTitle")}
        description={t("analytics.repertoire.emptyDesc")}
      />
    );
  }

  const countFormat = new Intl.NumberFormat(locale);
  const decimalFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const total = insights.songCount;
  const percent = (count: number) => (total > 0 ? Math.round((count / total) * 100) : 0);

  const maxKey = Math.max(1, ...insights.keys.map((row) => row.count));
  const maxArtist = Math.max(1, ...insights.artists.map((row) => row.count));
  const maxTag = Math.max(1, ...insights.tags.map((row) => row.count));
  const maxTempo = Math.max(1, ...insights.tempoBuckets.map((row) => row.count));

  const coverageLabel: Record<CoverageFieldId, string> = {
    key: t("analytics.repertoire.coverage.key"),
    tempo: t("analytics.repertoire.coverage.tempo"),
    capo: t("analytics.repertoire.coverage.capo"),
    youtube: t("analytics.repertoire.coverage.youtube"),
    duration: t("analytics.repertoire.coverage.duration"),
    songNumber: t("analytics.repertoire.coverage.songNumber"),
  };

  const tempoLabel: Record<TempoBucketId, string> = {
    slow: t("analytics.repertoire.tempo.buckets.slow"),
    moderate: t("analytics.repertoire.tempo.buckets.moderate"),
    upbeat: t("analytics.repertoire.tempo.buckets.upbeat"),
    fast: t("analytics.repertoire.tempo.buckets.fast"),
    unknown: t("analytics.repertoire.tempo.buckets.unknown"),
  };

  return (
    <div className="space-y-6 w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Music2 className="w-4 h-4" />}
          label={t("analytics.repertoire.stats.songs")}
          value={countFormat.format(total)}
        />
        <StatCard
          icon={<KeyRound className="w-4 h-4" />}
          label={t("analytics.repertoire.stats.keys")}
          value={countFormat.format(insights.keys.length)}
        />
        <StatCard
          icon={<Gauge className="w-4 h-4" />}
          label={t("analytics.repertoire.stats.tempo")}
          value={
            insights.averageTempo == null
              ? "—"
              : t("analytics.repertoire.stats.tempoValue", {
                  bpm: countFormat.format(insights.averageTempo),
                })
          }
        />
        <StatCard
          icon={<AudioLines className="w-4 h-4" />}
          label={t("analytics.repertoire.stats.chords")}
          value={decimalFormat.format(insights.averageChordCount)}
          hint={t("analytics.repertoire.stats.chordsHint", {
            count: decimalFormat.format(insights.averageSectionCount),
          })}
        />
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2 items-start">
        <AnalyticsCard
          title={t("analytics.repertoire.coverage.title")}
          description={t("analytics.repertoire.coverage.desc")}
          icon={<AudioLines className="w-4 h-4 text-m3-primary" />}
        >
          <div className="divide-y divide-m3-border">
            {insights.coverage.map((row) => (
              <DistributionRow
                key={row.id}
                label={coverageLabel[row.id]}
                value={row.count}
                max={total}
                hint={t("analytics.repertoire.coverage.share", {
                  percentage: percent(row.count),
                })}
              />
            ))}
          </div>
        </AnalyticsCard>

        <AnalyticsCard
          title={t("analytics.repertoire.tempo.title")}
          description={t("analytics.repertoire.tempo.desc")}
          icon={<Gauge className="w-4 h-4 text-m3-primary" />}
          action={
            insights.averageTempo == null ? null : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-m3-sidebar text-m3-secondary text-caption font-semibold tabular-nums shrink-0">
                {t("analytics.repertoire.tempo.average", {
                  bpm: countFormat.format(insights.averageTempo),
                })}
              </span>
            )
          }
        >
          <div className="divide-y divide-m3-border">
            {insights.tempoBuckets.map((bucket) => (
              <DistributionRow
                key={bucket.id}
                label={tempoLabel[bucket.id]}
                value={bucket.count}
                max={maxTempo}
                tone={TEMPO_TONE[bucket.id]}
              />
            ))}
          </div>
        </AnalyticsCard>
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-3 items-start">
        <AnalyticsCard
          title={t("analytics.repertoire.keys.title")}
          description={t("analytics.repertoire.keys.desc")}
          icon={<KeyRound className="w-4 h-4 text-m3-primary" />}
        >
          {insights.keys.length === 0 ? (
            <p className="px-5 py-8 text-center text-caption">
              {t("analytics.repertoire.keys.empty")}
            </p>
          ) : (
            <div className="divide-y divide-m3-border">
              {insights.keys.map((row) => (
                <DistributionRow key={row.label} label={row.label} value={row.count} max={maxKey} />
              ))}
            </div>
          )}
          {insights.keylessCount > 0 && (
            <CardNote>
              {t("analytics.repertoire.keys.unknown", { count: insights.keylessCount })}
            </CardNote>
          )}
        </AnalyticsCard>

        <AnalyticsCard
          title={t("analytics.repertoire.artists.title")}
          description={t("analytics.repertoire.artists.desc")}
          icon={<UserRound className="w-4 h-4 text-m3-primary" />}
        >
          {insights.artists.length === 0 ? (
            <p className="px-5 py-8 text-center text-caption">
              {t("analytics.repertoire.artists.empty")}
            </p>
          ) : (
            <div className="divide-y divide-m3-border">
              {insights.artists.map((row) => (
                <DistributionRow
                  key={row.label}
                  label={row.label}
                  value={row.count}
                  max={maxArtist}
                />
              ))}
            </div>
          )}
          {insights.unknownArtistCount > 0 && (
            <CardNote>
              {t("analytics.repertoire.artists.unknown", {
                count: insights.unknownArtistCount,
              })}
            </CardNote>
          )}
        </AnalyticsCard>

        <AnalyticsCard
          title={t("analytics.repertoire.tags.title")}
          description={t("analytics.repertoire.tags.desc")}
          icon={<Tags className="w-4 h-4 text-m3-primary" />}
        >
          {insights.tags.length === 0 ? (
            <p className="px-5 py-8 text-center text-caption">
              {t("analytics.repertoire.tags.empty")}
            </p>
          ) : (
            <div className="divide-y divide-m3-border">
              {insights.tags.map((row) => (
                <DistributionRow key={row.label} label={row.label} value={row.count} max={maxTag} />
              ))}
            </div>
          )}
        </AnalyticsCard>
      </div>
    </div>
  );
};
