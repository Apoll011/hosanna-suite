"use client";

import { useI18n } from "@/lib/ui/i18n";
import {
  DashboardAreaChart,
  DashboardBarChart,
  DashboardChartLegend,
  DashboardDonutChart,
  type WidgetRendererProps,
} from "@hosanna/dashboard/react";
import { Badge } from "@hosanna/ui";
import { CheckboxList } from "@hosanna/ui";
import {
  ArrowUpRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderOpen,
  HeartPulse,
  Layers,
  ListMusic,
  MapPin,
  Music2,
  Tags,
  Trash2,
  TrendingUp,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  computeSongHealthInsights,
  daysBetweenYmd,
  diffDaysFromToday,
  extractSongKey,
  formatServiceDate,
  getListRowLimit,
  getWidgetDensity,
  SkeletonLine,
  todayYmdLocal,
  useMusicHomeUrl,
  useOrganizationData,
  WidgetEmptyBox,
  WidgetErrorBox,
  WidgetHeader,
  WidgetHeaderLink,
  type FolderRow,
  type SongsResponse,
} from "./shared";

type ServiceRow = {
  id: string;
  name: string;
  date: string;
  notes?: string;
  elementCount?: number;
  hasSongs?: boolean;
};

type ServiceDetail = {
  id: string;
  elements?: Array<{
    id?: string;
    type?: string;
    title?: string;
    songId?: string | null;
    song?: { id: string; title?: string | null; artist?: string | null } | null;
  }>;
};

export function NextServiceWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const density = getWidgetDensity(instance);
  const { value, loading, error } = useOrganizationData<ServiceRow[]>(
    "services",
    "/services?metadataOnly=true",
  );
  const today = todayYmdLocal();
  const upcoming = useMemo(
    () =>
      (value ?? [])
        .filter((service) => service.date.slice(0, 10) >= today)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [value, today],
  );
  const next = upcoming[0];
  const following = upcoming[1];
  const showSetlist = instance.h >= 3 && Boolean(next?.id && next?.hasSongs);
  const showFollowing = instance.h >= 3 && Boolean(following);
  const showNotes = instance.h >= 3 && !showSetlist;
  const showMeta = instance.h >= 2 && instance.w >= 3;
  const { value: nextDetail } = useOrganizationData<ServiceDetail>(
    `service-detail-${next?.id ?? "none"}`,
    next ? `/services/${next.id}` : "",
    showSetlist,
  );
  const setlistSongs = useMemo(() => {
    const elements = nextDetail?.elements ?? [];
    return elements
      .filter((el) => el.type === "song")
      .slice(0, 5)
      .map((el, idx) => ({
        key: el.id ?? `${idx}`,
        title: el.song?.title || el.title || t("home.widgets.recentSongs.untitled"),
      }));
  }, [nextDetail?.elements, t]);

  if (density === "compact" && next && !loading && !error) {
    const diff = diffDaysFromToday(next.date);
    const content = (
      <div className="flex h-full items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Badge variant={diff <= 1 ? "accent" : "neutral"} size="sm">
              {diff === 0
                ? t("home.widgets.nextService.today")
                : diff === 1
                  ? t("home.widgets.nextService.tomorrow")
                  : t("home.widgets.nextService.inDays", { count: diff })}
            </Badge>
            <span className="truncate text-caption">{formatServiceDate(next.date, locale)}</span>
          </div>
          <p className="mt-1 truncate text-sm font-semibold text-m3-text">{next.name}</p>
        </div>
        {musicUrl ? (
          <ChevronRight className="h-4 w-4 shrink-0 text-m3-secondary" aria-hidden />
        ) : null}
      </div>
    );
    return musicUrl ? (
      <a href={`${musicUrl}/services/${next.id}`} className="block h-full">
        {content}
      </a>
    ) : (
      content
    );
  }

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.nextService.title")}
        action={
          upcoming.length > 0 ? (
            <Badge variant="neutral" size="sm" className="tabular-nums">
              {t("home.widgets.nextService.upcomingCount", { count: upcoming.length })}
            </Badge>
          ) : null
        }
      />
      {loading ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <SkeletonLine className="h-5 w-16 rounded-sm" />
            <SkeletonLine className="h-4 w-28" />
          </div>
          <SkeletonLine className="h-5 w-44" />
          <SkeletonLine className="h-10 w-full rounded-md" />
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : next ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={diffDaysFromToday(next.date) <= 1 ? "accent" : "neutral"} size="sm">
              {diffDaysFromToday(next.date) === 0
                ? t("home.widgets.nextService.today")
                : diffDaysFromToday(next.date) === 1
                  ? t("home.widgets.nextService.tomorrow")
                  : t("home.widgets.nextService.inDays", { count: diffDaysFromToday(next.date) })}
            </Badge>
            <span className="inline-flex items-center gap-1.5 text-caption">
              <Calendar className="h-3.5 w-3.5" aria-hidden />
              {formatServiceDate(next.date, locale)}
            </span>
          </div>

          <div>
            <p className="truncate text-base font-semibold text-m3-text">{next.name}</p>
            {showMeta ? (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-caption tabular-nums">
                {typeof next.elementCount === "number" ? (
                  <span className="inline-flex items-center gap-1 rounded-sm bg-m3-sidebar px-2 py-0.5">
                    {t("home.widgets.nextService.elements", { count: next.elementCount })}
                  </span>
                ) : null}
                {next.hasSongs ? (
                  <span className="inline-flex items-center gap-1 rounded-sm bg-m3-sidebar px-2 py-0.5">
                    <Music2 className="h-3 w-3" aria-hidden />
                    {t("home.widgets.nextService.hasSongs")}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          {setlistSongs.length > 0 && showSetlist ? (
            <div className="surface-inset space-y-1 px-3 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-m3-secondary">
                {t("home.widgets.nextService.setlistPreview")}
              </p>
              <ol className="space-y-0.5 text-xs text-m3-text">
                {setlistSongs.map((item, idx) => (
                  <li key={item.key} className="flex items-center gap-1.5 truncate">
                    <span className="w-4 shrink-0 tabular-nums text-m3-secondary">{idx + 1}.</span>
                    <span className="truncate">{item.title}</span>
                  </li>
                ))}
              </ol>
            </div>
          ) : next.notes?.trim() && showNotes ? (
            <p className="surface-inset line-clamp-2 px-3 py-2 text-xs text-m3-secondary">
              {next.notes.trim()}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {showFollowing ? (
              <span className="truncate text-caption">
                {t("home.widgets.nextService.then")}: {following!.name} (
                {formatServiceDate(following!.date, locale)})
              </span>
            ) : musicUrl && instance.h >= 2 ? (
              <a
                href={`${musicUrl}/services`}
                className="text-xs font-medium text-m3-secondary hover:text-m3-text"
              >
                {t("home.widgets.nextService.allServices")}
              </a>
            ) : (
              <span />
            )}
            {musicUrl ? (
              <a
                href={`${musicUrl}/services/${next.id}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-m3-primary hover:underline"
              >
                {t("home.widgets.nextService.open")}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </a>
            ) : null}
          </div>
        </div>
      ) : (
        <WidgetEmptyBox
          icon={<Calendar className="h-5 w-5" />}
          title={t("home.widgets.nextService.empty")}
          description={t("home.widgets.nextService.emptyHint")}
          action={
            musicUrl ? (
              <a
                href={`${musicUrl}/services`}
                className="inline-flex items-center gap-1.5 rounded-md border border-m3-border bg-m3-card px-3 py-1.5 text-xs font-medium text-m3-text transition-colors hover:bg-m3-hover"
              >
                {t("home.widgets.nextService.plan")}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </a>
            ) : undefined
          }
        />
      )}
    </>
  );
}

export function LibrarySummaryWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const density = getWidgetDensity(instance);
  const { value, loading, error } = useOrganizationData<SongsResponse>(
    "songs-summary",
    "/songs?limit=150",
  );
  const { value: folders } = useOrganizationData<FolderRow[]>("folders-summary", "/folders");

  const songs = useMemo(() => value?.songs ?? [], [value?.songs]);
  const total = value?.total ?? 0;
  const insights = useMemo(() => computeSongHealthInsights(songs), [songs]);

  if (density === "compact" && !loading && !error && total > 0) {
    return (
      <div className="flex h-full items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-caption">{t("home.widgets.library.title")}</p>
          <p className="mt-0.5 tabular-nums text-xl font-semibold text-m3-text">
            {total}
            <span className="ml-1.5 text-xs font-normal text-m3-secondary">
              {t("home.widgets.library.songs")}
            </span>
          </p>
        </div>
        <div className="text-right tabular-nums">
          <p className="text-xs font-medium text-m3-text">{folders?.length ?? 0}</p>
          <p className="text-caption">{t("home.widgets.library.folders")}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.library.title")}
        action={
          musicUrl ? (
            <WidgetHeaderLink href={`${musicUrl}/songs`} label={t("home.widgets.library.open")} />
          ) : null
        }
      />
      {loading ? (
        <div className="space-y-3">
          <SkeletonLine className="h-7 w-28" />
          <div className="grid grid-cols-2 gap-2">
            <SkeletonLine className="h-14 w-full rounded-md" />
            <SkeletonLine className="h-14 w-full rounded-md" />
          </div>
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : total === 0 ? (
        <WidgetEmptyBox
          icon={<Music2 className="h-5 w-5" />}
          title={t("home.widgets.library.empty")}
          description={t("home.widgets.library.emptyHint")}
        />
      ) : (
        <div className="space-y-3">
          <p className="tabular-nums text-2xl font-semibold leading-none text-m3-text">
            {total}
            <span className="ml-1.5 text-sm font-normal text-m3-secondary">
              {t("home.widgets.library.songs")}
            </span>
          </p>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
            <div className="surface-inset px-2.5 py-2">
              <p className="text-caption truncate">{t("home.widgets.library.folders")}</p>
              <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold tabular-nums text-m3-text">
                <FolderOpen className="h-3.5 w-3.5 text-m3-secondary" aria-hidden />
                {folders?.length ?? 0}
              </p>
            </div>
            <div className="surface-inset px-2.5 py-2">
              <p className="text-caption truncate">{t("home.widgets.library.withChords")}</p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-m3-text">
                {songs.length > 0 ? Math.round((insights.withChords / songs.length) * 100) : 0}%
              </p>
            </div>
            <div className="surface-inset px-2.5 py-2">
              <p className="text-caption truncate">{t("home.widgets.library.withKey")}</p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-m3-text">
                {songs.length > 0 ? Math.round((insights.withKey / songs.length) * 100) : 0}%
              </p>
            </div>
            <div className="surface-inset px-2.5 py-2">
              <p className="text-caption truncate">{t("home.widgets.library.withTags")}</p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-m3-text">
                {songs.length > 0 ? Math.round((insights.withTags / songs.length) * 100) : 0}%
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function RepertoireKeysWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const density = getWidgetDensity(instance);
  const { value, loading, error } = useOrganizationData<SongsResponse>(
    "songs-summary",
    "/songs?limit=150",
  );
  const songs = useMemo(() => value?.songs ?? [], [value?.songs]);
  const insights = useMemo(() => computeSongHealthInsights(songs), [songs]);
  const hasAny = insights.topKeys.length > 0 || insights.topTags.length > 0;
  const keyLimit = instance.w >= 5 ? 6 : 4;
  const tagLimit = instance.h >= 3 ? 5 : 3;
  const showTags = instance.h >= 2;
  const keySeries = [
    { key: "songs", label: t("home.widgets.repertoireKeys.keysLabel"), color: "var(--m3-primary)" },
  ];

  if (density === "compact" && !loading && !error && hasAny) {
    return (
      <div className="flex h-full flex-col justify-center gap-1.5">
        <p className="text-caption">{t("home.widgets.repertoireKeys.title")}</p>
        <div className="flex flex-wrap gap-1">
          {insights.topKeys.slice(0, 3).map(([key, count]) => (
            <Badge key={key} variant="accent" size="sm" className="font-mono tabular-nums">
              {key} · {count}
            </Badge>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.repertoireKeys.title")}
        action={
          musicUrl ? (
            <WidgetHeaderLink
              href={`${musicUrl}/songs`}
              label={t("home.widgets.repertoireKeys.open")}
            />
          ) : null
        }
      />
      {loading ? (
        <div className="space-y-2.5">
          <SkeletonLine className="h-6 w-40" />
          <SkeletonLine className="h-6 w-48" />
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : !hasAny ? (
        <WidgetEmptyBox
          icon={<Tags className="h-5 w-5" />}
          title={t("home.widgets.repertoireKeys.empty")}
          description={t("home.widgets.repertoireKeys.emptyHint")}
        />
      ) : (
        <div
          className={
            density === "expanded" && instance.w >= 6 ? "grid gap-4 lg:grid-cols-2" : "space-y-3"
          }
        >
          {insights.topKeys.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-caption">{t("home.widgets.repertoireKeys.keysLabel")}</p>
              {density === "expanded" ? (
                <DashboardBarChart
                  layout="vertical"
                  height={Math.min(260, Math.max(150, keyLimit * 34))}
                  data={insights.topKeys
                    .slice(0, keyLimit)
                    .map(([key, count]) => ({ label: key, songs: count }))}
                  series={keySeries}
                />
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {insights.topKeys.slice(0, keyLimit).map(([key, count]) => (
                    <Badge key={key} variant="accent" size="sm" className="font-mono tabular-nums">
                      {key} · {count}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          ) : null}
          {insights.topTags.length > 0 && showTags ? (
            <div className="space-y-1.5">
              <p className="text-caption">{t("home.widgets.repertoireKeys.tagsLabel")}</p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topTags.slice(0, tagLimit).map(([tag, count]) => (
                  <Badge key={tag} variant="neutral" size="sm" className="tabular-nums">
                    {tag} · {count}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}

export function LibraryHealthWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const density = getWidgetDensity(instance);
  const { value, loading, error } = useOrganizationData<SongsResponse>(
    "songs-summary",
    "/songs?limit=150",
  );
  const songs = useMemo(() => value?.songs ?? [], [value?.songs]);
  const total = value?.total ?? 0;
  const health = useMemo(() => computeSongHealthInsights(songs), [songs]);
  const criteriaLimit = getListRowLimit(instance.h, "compact");
  const topMissing = health.missingCounts.slice(0, criteriaLimit);

  const tone =
    health.healthPct >= 80
      ? "stroke-emerald-500 text-emerald-600 dark:text-emerald-400"
      : health.healthPct >= 55
        ? "stroke-amber-500 text-amber-600 dark:text-amber-400"
        : "stroke-rose-500 text-rose-600 dark:text-rose-400";
  const ringCircumference = 2 * Math.PI * 22;
  const ringDash = `${(health.healthPct / 100) * ringCircumference} ${ringCircumference}`;

  if (density === "compact" && !loading && !error && total > 0) {
    return (
      <div className="flex h-full items-center gap-3">
        <span
          className={`text-xl font-semibold tabular-nums ${tone.split(" ").slice(1).join(" ")}`}
        >
          {health.healthPct}%
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-m3-text">
            {t("home.widgets.libraryHealth.title")}
          </p>
          <p className="truncate text-caption tabular-nums">
            {t("home.widgets.libraryHealth.healthy", { count: health.healthyCount })}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.libraryHealth.title")}
        action={
          musicUrl ? (
            <WidgetHeaderLink
              href={`${musicUrl}/analytics?tab=libraryHealth`}
              label={t("home.widgets.libraryHealth.open")}
            />
          ) : null
        }
      />
      {loading ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <SkeletonLine className="h-14 w-14 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <SkeletonLine className="h-4 w-32" />
              <SkeletonLine className="h-3 w-24" />
            </div>
          </div>
          <SkeletonLine className="h-16 w-full rounded-md" />
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : total === 0 ? (
        <WidgetEmptyBox
          icon={<HeartPulse className="h-5 w-5" />}
          title={t("home.widgets.library.empty")}
          description={t("home.widgets.library.emptyHint")}
        />
      ) : (
        <div
          className={
            density === "expanded" && instance.w >= 6
              ? "grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
              : "space-y-3"
          }
        >
          <div className="flex items-center gap-3.5">
            {density === "expanded" ? (
              <div className="relative h-36 w-36 shrink-0">
                <DashboardDonutChart
                  height={144}
                  data={[
                    {
                      label: t("home.widgets.libraryHealth.healthy", {
                        count: health.healthyCount,
                      }),
                      value: health.healthyCount,
                      color: "var(--m3-success)",
                    },
                    {
                      label: t("home.widgets.libraryHealth.needsAttention", {
                        count: health.needsAttentionCount,
                      }),
                      value: health.needsAttentionCount,
                      color: "var(--m3-warning)",
                    },
                  ].filter((entry) => entry.value > 0)}
                />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-semibold tabular-nums text-m3-text">
                    {health.healthPct}%
                  </span>
                  <span className="text-[10px] text-m3-secondary">
                    {t("home.widgets.libraryHealth.healthyShort")}
                  </span>
                </div>
              </div>
            ) : (
              <div className="relative h-14 w-14 shrink-0">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 56 56" aria-hidden>
                  <circle
                    cx="28"
                    cy="28"
                    r="22"
                    fill="none"
                    strokeWidth="5"
                    className="stroke-m3-border/70"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r="22"
                    fill="none"
                    strokeWidth="5"
                    strokeLinecap="round"
                    className={tone.split(" ")[0]}
                    strokeDasharray={ringDash}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className={`text-xs font-semibold tabular-nums ${tone}`}>
                    {health.healthPct}%
                  </span>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="success" size="sm" className="tabular-nums">
                {t("home.widgets.libraryHealth.healthy", { count: health.healthyCount })}
              </Badge>
              {health.needsAttentionCount > 0 ? (
                <Badge variant="warning" size="sm" className="tabular-nums">
                  {t("home.widgets.libraryHealth.needsAttention", {
                    count: health.needsAttentionCount,
                  })}
                </Badge>
              ) : null}
            </div>
          </div>

          {density === "expanded" ? (
            <div className="min-w-0">
              <p className="mb-2 text-xs text-m3-secondary">
                {t("home.widgets.libraryHealth.missingOverview", { count: songs.length })}
              </p>
              {topMissing.length === 0 ? (
                <div className="surface-inset flex items-center gap-2 px-3 py-2.5 text-xs text-m3-secondary">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden />
                  <span>{t("home.widgets.libraryHealth.allHealthy")}</span>
                </div>
              ) : (
                <DashboardBarChart
                  layout="vertical"
                  height={Math.min(280, Math.max(160, topMissing.length * 38))}
                  data={topMissing.map(({ criterion, count }) => ({
                    label: t(
                      `home.widgets.libraryHealth.missing.${criterion}` as Parameters<typeof t>[0],
                    ),
                    missing: count,
                  }))}
                  series={[
                    {
                      key: "missing",
                      label: t("home.widgets.libraryHealth.missingSongs"),
                      color: "var(--m3-primary)",
                    },
                  ]}
                />
              )}
            </div>
          ) : topMissing.length === 0 ? (
            <div className="surface-inset flex items-center gap-2 px-3 py-2.5 text-xs text-m3-secondary">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden />
              <span>{t("home.widgets.libraryHealth.allHealthy")}</span>
            </div>
          ) : (
            <ul className="space-y-2">
              {topMissing.map(({ criterion, count }) => {
                const pct = songs.length > 0 ? Math.round((count / songs.length) * 100) : 0;
                return (
                  <li key={criterion} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-m3-text">
                        {t(
                          `home.widgets.libraryHealth.missing.${criterion}` as Parameters<
                            typeof t
                          >[0],
                        )}
                      </span>
                      <span className="tabular-nums text-m3-secondary">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-m3-sidebar">
                      <div
                        className="h-full rounded-full bg-m3-primary/75"
                        style={{ width: `${Math.max(pct, 6)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

type ReplServiceRow = {
  id: string;
  name: string;
  date: string;
  elements?: Array<{ type?: string | null; songId?: string | null }>;
  archived?: boolean;
  isDeleted?: boolean;
  _deleted?: boolean;
};

function useSetlistStats() {
  const { t } = useI18n();
  const songsRes = useOrganizationData<SongsResponse>("songs-summary", "/songs?limit=150");
  const servicesRes = useOrganizationData<ReplServiceRow[]>("services-full", "/services");

  const summary = useMemo(() => {
    const songs = songsRes.value?.songs ?? [];
    const services = servicesRes.value ?? [];
    const today = todayYmdLocal();

    const byId = new Map<
      string,
      {
        id: string;
        title: string;
        artist: string;
        serviceIds: Set<string>;
        lastPlayed: string | null;
      }
    >();
    for (const song of songs) {
      byId.set(song.id, {
        id: song.id,
        title: song.title?.trim() || t("home.widgets.recentSongs.untitled"),
        artist: song.artist?.trim() || "",
        serviceIds: new Set(),
        lastPlayed: null,
      });
    }

    let pastServices = 0;
    const weekdays = Array.from({ length: 7 }, (_, day) => ({ day, services: 0 }));
    for (const service of services) {
      if (service.isDeleted || service._deleted || service.archived) continue;
      const ymd = service.date.slice(0, 10);
      if (ymd > today) continue;
      pastServices += 1;
      weekdays[new Date(`${ymd}T00:00:00`).getDay()]!.services += 1;
      for (const el of service.elements ?? []) {
        if (el.type !== "song" || !el.songId) continue;
        const stat = byId.get(el.songId);
        if (!stat) continue;
        stat.serviceIds.add(service.id);
        if (!stat.lastPlayed || ymd > stat.lastPlayed) {
          stat.lastPlayed = ymd;
        }
      }
    }

    const stats = [...byId.values()].map((s) => ({
      id: s.id,
      title: s.title,
      artist: s.artist,
      playCount: s.serviceIds.size,
      lastPlayed: s.lastPlayed,
      daysSince: s.lastPlayed ? daysBetweenYmd(s.lastPlayed, today) : null,
    }));

    const top = [...stats]
      .filter((s) => s.playCount > 0)
      .sort((a, b) => b.playCount - a.playCount || a.title.localeCompare(b.title));
    const resting = [...stats]
      .filter((s) => s.playCount > 0 && (s.daysSince ?? 0) >= 28)
      .sort((a, b) => (b.daysSince ?? 0) - (a.daysSince ?? 0));
    const usage = [
      stats.filter((song) => song.playCount === 0).length,
      stats.filter((song) => song.playCount >= 1 && song.playCount <= 3).length,
      stats.filter((song) => song.playCount >= 4).length,
    ];

    const now = new Date();
    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      return {
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
        year: date.getFullYear(),
        month: date.getMonth(),
        services: 0,
        songs: 0,
      };
    });
    const monthIndex = new Map(months.map((month, index) => [month.key, index]));
    const activeServices = services.filter(
      (service) => !service.isDeleted && !service._deleted && !service.archived,
    );
    for (const service of activeServices) {
      const month = monthIndex.get(service.date.slice(0, 7));
      if (service.date.slice(0, 10) > today || month === undefined) continue;
      const index = month;
      months[index]!.services += 1;
      months[index]!.songs += (service.elements ?? []).filter(
        (element) => element.type === "song",
      ).length;
    }

    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const upcoming = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index * 7);
      return {
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
        services: 0,
        withSongs: 0,
        songs: 0,
      };
    });
    for (const service of activeServices) {
      const date = new Date(`${service.date.slice(0, 10)}T00:00:00`);
      const index = Math.floor((date.getTime() - start.getTime()) / (7 * 86_400_000));
      if (!Number.isInteger(index) || index < 0 || index >= upcoming.length) continue;
      const songCount = (service.elements ?? []).filter(
        (element) => element.type === "song",
      ).length;
      upcoming[index]!.services += 1;
      upcoming[index]!.withSongs += songCount > 0 ? 1 : 0;
      upcoming[index]!.songs += songCount;
    }

    return {
      pastServices,
      top,
      resting,
      months,
      upcoming,
      weekdays,
      usage,
      maxPlays: top[0]?.playCount ?? 1,
    };
  }, [songsRes.value, servicesRes.value, t]);

  return {
    loading: songsRes.loading || servicesRes.loading,
    error: songsRes.error || servicesRes.error,
    summary,
  };
}

export function UpcomingReadinessWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const { loading, error, summary } = useSetlistStats();
  const planned = summary.upcoming.reduce((total, week) => total + week.services, 0);
  const withSongs = summary.upcoming.reduce((total, week) => total + week.withSongs, 0);
  return (
    <>
      <WidgetHeader title={t("home.widgets.upcomingReadiness.title")} />
      {loading ? (
        <SkeletonLine className="h-40 w-full rounded-md" />
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : planned === 0 ? (
        <WidgetEmptyBox
          icon={<CalendarClock className="h-5 w-5" />}
          title={t("home.widgets.upcomingReadiness.empty")}
        />
      ) : (
        <div className="grid items-center gap-2 sm:grid-cols-[minmax(120px,1fr)_1fr]">
          <DashboardDonutChart
            height={instance.h >= 3 ? 210 : 160}
            data={[
              {
                label: t("home.widgets.upcomingReadiness.ready"),
                value: withSongs,
                color: "var(--m3-success)",
              },
              {
                label: t("home.widgets.upcomingReadiness.needsSongs"),
                value: planned - withSongs,
                color: "var(--m3-warning)",
              },
            ].filter((item) => item.value > 0)}
          />
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-m3-secondary">{t("home.widgets.upcomingReadiness.services")}</dt>
              <dd className="font-semibold tabular-nums">{planned}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-m3-secondary">{t("home.widgets.upcomingReadiness.ready")}</dt>
              <dd className="font-semibold tabular-nums">{withSongs}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-m3-secondary">
                {t("home.widgets.upcomingReadiness.needsSongs")}
              </dt>
              <dd className="font-semibold tabular-nums">{planned - withSongs}</dd>
            </div>
          </dl>
        </div>
      )}
    </>
  );
}

export function SongUsageDistributionWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const { loading, error, summary } = useSetlistStats();
  const labels = [
    t("home.widgets.songUsageDistribution.unplayed"),
    t("home.widgets.songUsageDistribution.occasional"),
    t("home.widgets.songUsageDistribution.frequent"),
  ];
  return (
    <>
      <WidgetHeader title={t("home.widgets.songUsageDistribution.title")} />
      {loading ? (
        <SkeletonLine className="h-40 w-full rounded-md" />
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : summary.usage.reduce((sum, value) => sum + value, 0) === 0 ? (
        <WidgetEmptyBox
          icon={<Music2 className="h-5 w-5" />}
          title={t("home.widgets.songUsageDistribution.empty")}
        />
      ) : (
        <DashboardDonutChart
          height={instance.h >= 3 ? 220 : 170}
          data={summary.usage.map((value, index) => ({
            label: labels[index]!,
            value,
            color: ["var(--m3-border)", "var(--m3-primary)", "var(--m3-success)"][index]!,
          }))}
        />
      )}
    </>
  );
}

export function ServiceWeekdayWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { loading, error, summary } = useSetlistStats();
  return (
    <>
      <WidgetHeader title={t("home.widgets.serviceWeekday.title")} />
      {loading ? (
        <SkeletonLine className="h-40 w-full rounded-md" />
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : summary.pastServices === 0 ? (
        <WidgetEmptyBox
          icon={<Calendar className="h-5 w-5" />}
          title={t("home.widgets.serviceWeekday.empty")}
        />
      ) : (
        <DashboardBarChart
          data={summary.weekdays.map((item) => ({
            label: new Intl.DateTimeFormat(locale, { weekday: "short" }).format(
              new Date(2024, 0, 7 + item.day),
            ),
            services: item.services,
          }))}
          series={[
            {
              key: "services",
              label: t("home.widgets.serviceWeekday.services"),
              color: "var(--m3-primary)",
            },
          ]}
          height={instance.h >= 3 ? 220 : 170}
        />
      )}
    </>
  );
}

export function MonthlySongsWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const { loading, error, summary } = useSetlistStats();
  return (
    <>
      <WidgetHeader title={t("home.widgets.monthlySongs.title")} />
      {loading ? (
        <SkeletonLine className="h-40 w-full rounded-md" />
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : summary.pastServices === 0 ? (
        <WidgetEmptyBox
          icon={<TrendingUp className="h-5 w-5" />}
          title={t("home.widgets.monthlySongs.empty")}
        />
      ) : (
        <DashboardAreaChart
          data={summary.months.map((month) => ({
            label: new Date(month.year, month.month, 1).toLocaleDateString(locale, {
              month: "short",
            }),
            songs: month.songs,
          }))}
          series={[
            {
              key: "songs",
              label: t("home.widgets.monthlySongs.songs"),
              color: "var(--m3-primary)",
            },
          ]}
          height={instance.h >= 3 ? 220 : 170}
        />
      )}
    </>
  );
}

export function ServiceTrendsWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const density = getWidgetDensity(instance);
  const { loading, error, summary } = useSetlistStats();
  const series = [
    {
      key: "services",
      label: t("home.widgets.serviceTrends.services"),
      color: "var(--m3-primary)",
    },
    { key: "songs", label: t("home.widgets.serviceTrends.songs"), color: "var(--m3-success)" },
  ];

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.serviceTrends.title")}
        action={
          musicUrl ? (
            <WidgetHeaderLink
              href={`${musicUrl}/analytics?tab=setlist`}
              label={t("home.widgets.mostPlayed.open")}
            />
          ) : null
        }
      />
      {loading ? (
        <div className="space-y-3">
          <SkeletonLine className="h-6 w-40" />
          <SkeletonLine className="h-40 w-full rounded-md" />
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : summary.pastServices === 0 ? (
        <WidgetEmptyBox
          icon={<TrendingUp className="h-5 w-5" />}
          title={t("home.widgets.serviceTrends.empty")}
          description={t("home.widgets.serviceTrends.emptyHint")}
        />
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-m3-secondary">
              <span>
                {t("home.widgets.serviceTrends.history", { count: summary.pastServices })}
              </span>
              <span>
                {t("home.widgets.serviceTrends.songsAcross", {
                  count: summary.months.reduce((sum, month) => sum + month.songs, 0),
                })}
              </span>
            </div>
            <DashboardChartLegend series={series} />
          </div>
          <DashboardAreaChart
            data={summary.months.map((month) => ({
              label: new Date(month.year, month.month, 1).toLocaleDateString(locale, {
                month: "short",
              }),
              services: month.services,
              songs: month.songs,
            }))}
            series={series}
            height={density === "expanded" ? 240 : 176}
          />
        </div>
      )}
    </>
  );
}

export function UpcomingPlanChartWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const density = getWidgetDensity(instance);
  const { loading, error, summary } = useSetlistStats();
  const upcomingTotal = summary.upcoming.reduce((sum, week) => sum + week.services, 0);
  const series = [
    {
      key: "services",
      label: t("home.widgets.upcomingPlanChart.servicesLegend"),
      color: "var(--m3-primary)",
    },
    {
      key: "withSongs",
      label: t("home.widgets.upcomingPlanChart.withSongsLegend"),
      color: "var(--m3-success)",
    },
  ];

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.upcomingPlanChart.title")}
        action={
          musicUrl ? (
            <WidgetHeaderLink
              href={`${musicUrl}/services`}
              label={t("home.widgets.upcomingPlanChart.open")}
            />
          ) : null
        }
      />
      {loading ? (
        <div className="space-y-3">
          <SkeletonLine className="h-6 w-40" />
          <SkeletonLine className="h-40 w-full rounded-md" />
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : upcomingTotal === 0 ? (
        <WidgetEmptyBox
          icon={<CalendarClock className="h-5 w-5" />}
          title={t("home.widgets.upcomingPlanChart.empty")}
          description={t("home.widgets.upcomingPlanChart.emptyHint")}
        />
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-m3-secondary">
              <span>{t("home.widgets.upcomingPlanChart.services", { count: upcomingTotal })}</span>
              <span>
                {t("home.widgets.upcomingPlanChart.withSongs", {
                  count: summary.upcoming.reduce((sum, week) => sum + week.withSongs, 0),
                })}
              </span>
            </div>
            <DashboardChartLegend series={series} />
          </div>
          <DashboardBarChart
            data={summary.upcoming.map((week) => ({
              label: new Date(`${week.key}T00:00:00`).toLocaleDateString(locale, {
                day: "numeric",
                month: "short",
              }),
              services: week.services,
              withSongs: week.withSongs,
            }))}
            series={series}
            height={density === "expanded" ? 240 : 176}
          />
        </div>
      )}
    </>
  );
}

export function MostPlayedSongsWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const density = getWidgetDensity(instance);
  const { loading, error, summary } = useSetlistStats();
  const rowLimit = getListRowLimit(instance.h, "normal");
  const showArtist = instance.w >= 3;
  const showBar = instance.w >= 5;
  const rows = summary.top.slice(0, rowLimit);

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.mostPlayed.title")}
        action={
          <div className="flex items-center gap-2">
            {!loading && !error && summary.pastServices > 0 && density !== "compact" ? (
              <Badge variant="neutral" size="sm" className="tabular-nums">
                {t("home.widgets.mostPlayed.pastServices", { count: summary.pastServices })}
              </Badge>
            ) : null}
            {musicUrl ? (
              <WidgetHeaderLink
                href={`${musicUrl}/analytics?tab=setlist`}
                label={t("home.widgets.mostPlayed.open")}
              />
            ) : null}
          </div>
        }
      />
      {loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((item) => (
            <SkeletonLine key={item} className="h-9 w-full rounded-md" />
          ))}
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : rows.length === 0 ? (
        <WidgetEmptyBox
          icon={<TrendingUp className="h-5 w-5" />}
          title={t("home.widgets.mostPlayed.empty")}
          description={t("home.widgets.mostPlayed.emptyHint")}
        />
      ) : density === "expanded" ? (
        <div className="space-y-2">
          <DashboardChartLegend
            series={[
              {
                key: "plays",
                label: t("home.widgets.mostPlayed.playsLabel"),
                color: "var(--m3-primary)",
              },
            ]}
          />
          <DashboardBarChart
            layout="vertical"
            height={Math.min(320, Math.max(190, Math.min(rows.length, 8) * 38))}
            data={rows.slice(0, 8).map((song) => ({ label: song.title, plays: song.playCount }))}
            series={[
              {
                key: "plays",
                label: t("home.widgets.mostPlayed.playsLabel"),
                color: "var(--m3-primary)",
              },
            ]}
          />
        </div>
      ) : (
        <ul className="divide-y divide-m3-border/60">
          {rows.map((song) => {
            const pct = Math.max(8, Math.round((song.playCount / summary.maxPlays) * 100));
            const inner = (
              <div className="flex items-center justify-between gap-2 py-1.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-m3-text">{song.title}</p>
                  {song.artist && showArtist ? (
                    <p className="truncate text-caption">{song.artist}</p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {showBar ? (
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-m3-sidebar">
                      <div
                        className="h-full rounded-full bg-m3-primary"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  ) : null}
                  <span className="w-8 text-right text-xs font-semibold tabular-nums text-m3-text">
                    {t("home.widgets.mostPlayed.plays", { count: song.playCount })}
                  </span>
                </div>
              </div>
            );
            return (
              <li key={song.id}>
                {musicUrl ? (
                  <a
                    href={`${musicUrl}/songs/${song.id}`}
                    className="block rounded px-1 transition-colors hover:bg-m3-hover/50"
                  >
                    {inner}
                  </a>
                ) : (
                  inner
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function RestingSongsWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const density = getWidgetDensity(instance);
  const { loading, error, summary } = useSetlistStats();
  const rowLimit = getListRowLimit(instance.h, "normal");
  const showArtist = instance.w >= 3;
  const rows = summary.resting.slice(0, rowLimit);

  if (density === "compact" && !loading && !error) {
    return (
      <div className="flex h-full items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-caption">{t("home.widgets.restingSongs.title")}</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-m3-text">
            {rows[0]?.title ?? t("home.widgets.restingSongs.empty")}
          </p>
        </div>
        <Badge
          variant={summary.resting.length > 0 ? "warning" : "neutral"}
          size="sm"
          className="tabular-nums"
        >
          {summary.resting.length}
        </Badge>
      </div>
    );
  }

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.restingSongs.title")}
        action={
          <div className="flex items-center gap-2">
            {!loading && !error && summary.resting.length > 0 ? (
              <Badge variant="warning" size="sm" className="tabular-nums">
                {t("home.widgets.restingSongs.restingCount", { count: summary.resting.length })}
              </Badge>
            ) : null}
            {musicUrl ? (
              <WidgetHeaderLink
                href={`${musicUrl}/analytics?tab=setlist`}
                label={t("home.widgets.restingSongs.open")}
              />
            ) : null}
          </div>
        }
      />
      {loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((item) => (
            <SkeletonLine key={item} className="h-9 w-full rounded-md" />
          ))}
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : rows.length === 0 ? (
        <WidgetEmptyBox
          icon={<Clock className="h-5 w-5" />}
          title={t("home.widgets.restingSongs.empty")}
          description={t("home.widgets.restingSongs.emptyHint")}
        />
      ) : (
        <ul className="divide-y divide-m3-border/60">
          {rows.map((song) => {
            const inner = (
              <div className="flex items-center justify-between gap-2 py-1.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-m3-text">{song.title}</p>
                  {song.artist && showArtist ? (
                    <p className="truncate text-caption">{song.artist}</p>
                  ) : null}
                </div>
                <Badge variant="warning" size="sm" className="tabular-nums">
                  {t("home.widgets.restingSongs.daysAgo", { count: song.daysSince ?? 0 })}
                </Badge>
              </div>
            );
            return (
              <li key={song.id}>
                {musicUrl ? (
                  <a
                    href={`${musicUrl}/songs/${song.id}`}
                    className="block rounded px-1 transition-colors hover:bg-m3-hover/50"
                  >
                    {inner}
                  </a>
                ) : (
                  inner
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function RecentSongsWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const maxForDensity = getListRowLimit(instance.h, "normal");
  const limit =
    typeof instance.config?.limit === "number" && instance.config.limit !== 5
      ? Math.min(instance.config.limit, maxForDensity)
      : maxForDensity;
  const showArtist = instance.w >= 3;
  const { value, loading, error } = useOrganizationData<SongsResponse>(
    "songs-recent",
    "/songs?limit=20",
  );
  const songs = useMemo(() => (value?.songs ?? []).slice(0, limit), [value?.songs, limit]);

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.recentSongs.title")}
        action={
          musicUrl ? (
            <WidgetHeaderLink
              href={`${musicUrl}/songs`}
              label={t("home.widgets.recentSongs.open")}
            />
          ) : null
        }
      />
      {loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((item) => (
            <SkeletonLine key={item} className="h-9 w-full rounded-md" />
          ))}
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : songs.length === 0 ? (
        <WidgetEmptyBox
          icon={<Music2 className="h-5 w-5" />}
          title={t("home.widgets.recentSongs.empty")}
          description={t("home.widgets.recentSongs.emptyHint")}
        />
      ) : (
        <ul className="divide-y divide-m3-border/60">
          {songs.map((song) => {
            const key = extractSongKey(song.content);
            const row = (
              <div className="flex items-center justify-between gap-2.5 py-1.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-m3-text">
                    {song.title?.trim() || t("home.widgets.recentSongs.untitled")}
                  </p>
                  {song.artist?.trim() && showArtist ? (
                    <p className="truncate text-caption">{song.artist.trim()}</p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {key ? (
                    <Badge variant="neutral" size="sm" className="font-mono">
                      {key}
                    </Badge>
                  ) : null}
                  {musicUrl ? (
                    <ChevronRight className="h-4 w-4 text-m3-secondary" aria-hidden />
                  ) : null}
                </div>
              </div>
            );
            return (
              <li key={song.id}>
                {musicUrl ? (
                  <a
                    href={`${musicUrl}/songs/${song.id}`}
                    className="block rounded px-1 transition-colors hover:bg-m3-hover/50"
                  >
                    {row}
                  </a>
                ) : (
                  row
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function UpcomingServicesWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const { value, loading, error } = useOrganizationData<ServiceRow[]>(
    "services",
    "/services?metadataOnly=true",
  );
  const today = todayYmdLocal();
  const rowLimit = getListRowLimit(instance.h, "tall");
  const showDetails = instance.w >= 3;
  const upcoming = useMemo(
    () =>
      (value ?? [])
        .filter((service) => service.date.slice(0, 10) >= today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, rowLimit),
    [value, today, rowLimit],
  );

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.upcomingServices.title")}
        action={
          musicUrl ? (
            <WidgetHeaderLink
              href={`${musicUrl}/calendar`}
              label={t("home.widgets.upcomingServices.open")}
            />
          ) : null
        }
      />
      {loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((item) => (
            <SkeletonLine key={item} className="h-10 w-full rounded-md" />
          ))}
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : upcoming.length === 0 ? (
        <WidgetEmptyBox
          icon={<ListMusic className="h-5 w-5" />}
          title={t("home.widgets.upcomingServices.empty")}
          description={t("home.widgets.upcomingServices.emptyHint")}
        />
      ) : (
        <ul className="divide-y divide-m3-border/60">
          {upcoming.map((service) => {
            const diff = diffDaysFromToday(service.date);
            const row = (
              <div className="flex items-center justify-between gap-2.5 py-1.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-m3-text">{service.name}</p>
                  <p className="text-caption tabular-nums">
                    {formatServiceDate(service.date, locale)}
                    {showDetails && typeof service.elementCount === "number"
                      ? ` · ${t("home.widgets.upcomingServices.elements", {
                          count: service.elementCount,
                        })}`
                      : ""}
                  </p>
                </div>
                <Badge
                  variant={diff <= 1 ? "accent" : "neutral"}
                  size="sm"
                  className="tabular-nums"
                >
                  {diff === 0
                    ? t("home.widgets.nextService.today")
                    : diff === 1
                      ? t("home.widgets.nextService.tomorrow")
                      : t("home.widgets.nextService.inDays", { count: diff })}
                </Badge>
              </div>
            );
            return (
              <li key={service.id}>
                {musicUrl ? (
                  <a
                    href={`${musicUrl}/services/${service.id}`}
                    className="block rounded px-1 transition-colors hover:bg-m3-hover/50"
                  >
                    {row}
                  </a>
                ) : (
                  row
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

type ReplCollectionRow = {
  id: string;
  name: string;
  color?: string | null;
  songCount?: number;
  songIds?: string[];
  isDeleted?: boolean;
  _deleted?: boolean;
};

export function CollectionsWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const { value, loading, error } = useOrganizationData<ReplCollectionRow[]>(
    "collections",
    "/collections",
  );
  const rowLimit = getListRowLimit(instance.h, "compact");
  const collections = useMemo(
    () =>
      [...(value ?? [])]
        .sort(
          (a, b) =>
            (b.songCount ?? b.songIds?.length ?? 0) - (a.songCount ?? a.songIds?.length ?? 0),
        )
        .slice(0, rowLimit),
    [value, rowLimit],
  );

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.collections.title")}
        action={
          musicUrl ? (
            <WidgetHeaderLink
              href={`${musicUrl}/collections`}
              label={t("home.widgets.collections.open")}
            />
          ) : null
        }
      />
      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <SkeletonLine key={item} className="h-9 w-full rounded-md" />
          ))}
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : collections.length === 0 ? (
        <WidgetEmptyBox
          icon={<Layers className="h-5 w-5" />}
          title={t("home.widgets.collections.empty")}
          description={t("home.widgets.collections.emptyHint")}
        />
      ) : (
        <ul className="divide-y divide-m3-border/60">
          {collections.map((collection) => {
            const count = collection.songCount ?? collection.songIds?.length ?? 0;
            const row = (
              <div className="flex items-center justify-between gap-2.5 py-1.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full bg-m3-primary"
                    style={collection.color ? { backgroundColor: collection.color } : undefined}
                    aria-hidden
                  />
                  <span className="truncate text-sm font-medium text-m3-text">
                    {collection.name}
                  </span>
                </div>
                <span className="shrink-0 text-caption tabular-nums">
                  {t("home.widgets.collections.songsCount", { count })}
                </span>
              </div>
            );
            return (
              <li key={collection.id}>
                {musicUrl ? (
                  <a
                    href={`${musicUrl}/collections/${collection.id}`}
                    className="block rounded px-1 transition-colors hover:bg-m3-hover/50"
                  >
                    {row}
                  </a>
                ) : (
                  row
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function CollectionChecklistWidget() {
  const { t } = useI18n();
  return (
    <CheckboxList
      title={t("home.widgets.collectionChecklist.title")}
      items={[
        { id: "setlist", label: t("home.widgets.collectionChecklist.setlist"), checked: true },
        { id: "keys", label: t("home.widgets.collectionChecklist.keys"), checked: true },
        { id: "rehearsal", label: t("home.widgets.collectionChecklist.rehearsal") },
        { id: "share", label: t("home.widgets.collectionChecklist.share") },
      ]}
    />
  );
}

export function FoldersWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const { value, loading, error } = useOrganizationData<FolderRow[]>("folders-summary", "/folders");
  const rowLimit = getListRowLimit(instance.h, "compact");
  const folders = useMemo(
    () =>
      [...(value ?? [])]
        .filter((f) => !f.parentId)
        .sort((a, b) => (b.songCount ?? 0) - (a.songCount ?? 0))
        .slice(0, rowLimit),
    [value, rowLimit],
  );

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.folders.title")}
        action={
          musicUrl ? (
            <WidgetHeaderLink href={`${musicUrl}/folders`} label={t("home.widgets.folders.open")} />
          ) : null
        }
      />
      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <SkeletonLine key={item} className="h-9 w-full rounded-md" />
          ))}
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : folders.length === 0 ? (
        <WidgetEmptyBox
          icon={<FolderOpen className="h-5 w-5" />}
          title={t("home.widgets.folders.empty")}
          description={t("home.widgets.folders.emptyHint")}
        />
      ) : (
        <ul className="divide-y divide-m3-border/60">
          {folders.map((folder) => {
            const row = (
              <div className="flex items-center justify-between gap-2.5 py-1.5">
                <div className="flex min-w-0 items-center gap-2">
                  <FolderOpen className="h-4 w-4 shrink-0 text-m3-secondary" aria-hidden />
                  <span className="truncate text-sm font-medium text-m3-text">{folder.name}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-caption tabular-nums">
                  <span>
                    {t("home.widgets.folders.songsCount", { count: folder.songCount ?? 0 })}
                  </span>
                  {instance.w >= 4 && (folder.folderCount ?? 0) > 0 ? (
                    <span>
                      ·{" "}
                      {t("home.widgets.folders.subfoldersCount", {
                        count: folder.folderCount ?? 0,
                      })}
                    </span>
                  ) : null}
                </div>
              </div>
            );
            return (
              <li key={folder.id}>
                {musicUrl ? (
                  <a
                    href={`${musicUrl}/folders`}
                    className="block rounded px-1 transition-colors hover:bg-m3-hover/50"
                  >
                    {row}
                  </a>
                ) : (
                  row
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

type ReplAgendaEvent = {
  id: string;
  date: string;
  title: string;
  time: string;
  type?: string | null;
  color?: string | null;
  durationMinutes?: number;
  location?: string | null;
  linkedServiceId?: string | null;
  responsibilities?: Array<{
    assignees?: Array<{ id?: string; name?: string }>;
  }>;
  isDeleted?: boolean;
  _deleted?: boolean;
};

const AGENDA_COLOR_CLASSES: Record<string, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  yellow: "bg-amber-400",
  purple: "bg-purple-500",
  orange: "bg-orange-500",
  gray: "bg-neutral-500",
};

export function AgendaWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const density = getWidgetDensity(instance);
  const { value, loading, error } = useOrganizationData<ReplAgendaEvent[]>(
    "agenda-events",
    "/agenda-events",
  );
  const today = todayYmdLocal();
  const rowLimit = getListRowLimit(instance.h, "tall");
  const showLocation = instance.w >= 4;
  const showAssignees = instance.w >= 3;
  const events = useMemo(
    () =>
      (value ?? [])
        .filter((ev) => ev.date.slice(0, 10) >= today)
        .sort((a, b) =>
          a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date),
        )
        .slice(0, rowLimit),
    [value, today, rowLimit],
  );

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.agenda.title")}
        action={
          musicUrl ? (
            <WidgetHeaderLink href={`${musicUrl}/agenda`} label={t("home.widgets.agenda.open")} />
          ) : null
        }
      />
      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <SkeletonLine key={item} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : events.length === 0 ? (
        <WidgetEmptyBox
          icon={<CalendarClock className="h-5 w-5" />}
          title={t("home.widgets.agenda.empty")}
          description={t("home.widgets.agenda.emptyHint")}
        />
      ) : (
        <ul className="space-y-2">
          {events.map((ev) => {
            const assignees = (ev.responsibilities ?? []).reduce(
              (sum, r) => sum + (r.assignees?.length ?? 0),
              0,
            );
            const dotClass = AGENDA_COLOR_CLASSES[ev.color ?? "blue"] ?? "bg-blue-500";
            const card = (
              <div className="flex items-center justify-between gap-2.5 rounded-lg border border-m3-border/70 bg-m3-sidebar/35 px-3 py-2.5 transition-colors hover:border-m3-primary/30 hover:bg-m3-hover/60">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-m3-text">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} aria-hidden />
                    <span className="tabular-nums text-m3-secondary">{ev.time}</span>
                    <span className="truncate font-bold text-m3-text">{ev.title}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-m3-secondary tabular-nums">
                    <span>{formatServiceDate(ev.date, locale)}</span>
                    {ev.type ? <span className="truncate">· {ev.type}</span> : null}
                    {showLocation && ev.location ? (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                        <span className="truncate">{ev.location}</span>
                      </span>
                    ) : null}
                  </div>
                </div>
                {showAssignees ? (
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {assignees > 0 ? (
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-m3-secondary tabular-nums"
                        title={t("home.widgets.agenda.assignees", { count: assignees })}
                      >
                        <Users className="h-3.5 w-3.5" aria-hidden />
                        {assignees}
                      </span>
                    ) : null}
                    {density === "expanded" && ev.linkedServiceId ? (
                      <Badge variant="accent" size="sm">
                        {t("home.widgets.agenda.linkedService")}
                      </Badge>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
            return (
              <li key={ev.id}>
                {musicUrl ? (
                  <a href={`${musicUrl}/agenda`} className="block">
                    {card}
                  </a>
                ) : (
                  card
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function toIsoYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function buildAgendaMonthGrid(visibleMonth: Date): (Date | null)[] {
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const offset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function AgendaCalendarWidget({ instance }: WidgetRendererProps) {
  const { t, locale } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const { value, loading, error } = useOrganizationData<ReplAgendaEvent[]>(
    "agenda-events",
    "/agenda-events",
  );
  const todayIso = todayYmdLocal();
  const [visibleMonth, setVisibleMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, ReplAgendaEvent[]>();
    for (const ev of value ?? []) {
      const ymd = ev.date.slice(0, 10);
      const list = map.get(ymd) ?? [];
      list.push(ev);
      map.set(ymd, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.time.localeCompare(b.time));
    }
    return map;
  }, [value]);

  const weekdayLabels = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
    return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, 1 + i)));
  }, [locale]);

  const monthTitle = useMemo(() => {
    const raw = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(
      visibleMonth,
    );
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [locale, visibleMonth]);

  const cells = useMemo(() => buildAgendaMonthGrid(visibleMonth), [visibleMonth]);
  const selectedEvents = eventsByDate.get(selectedDate) ?? [];
  const showSelectedEvents = instance.h >= 4;

  const changeMonth = (delta: number) => {
    setVisibleMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const goToday = () => {
    const now = new Date();
    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(todayIso);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2 className="truncate text-title text-m3-text">{monthTitle}</h2>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text cursor-pointer"
            aria-label={t("home.widgets.agendaCalendar.previousMonth")}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => changeMonth(1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text cursor-pointer"
            aria-label={t("home.widgets.agendaCalendar.nextMonth")}
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={goToday}
            className="ml-1 h-8 rounded-md border border-m3-border px-2.5 text-xs font-medium text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text cursor-pointer"
          >
            {t("home.widgets.agendaCalendar.today")}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-7 gap-1.5 pt-2">
          {Array.from({ length: 28 }, (_, idx) => (
            <SkeletonLine key={idx} className="aspect-square w-full rounded-full" />
          ))}
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : (
        <>
          <div className="mb-1 grid grid-cols-7 gap-1">
            {weekdayLabels.map((label, idx) => (
              <div key={idx} className="py-0.5 text-center text-caption font-semibold uppercase">
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((date, idx) => {
              if (!date) return <div key={`empty-${idx}`} className="aspect-square" />;
              const iso = toIsoYmd(date);
              const isSelected = iso === selectedDate;
              const isToday = iso === todayIso;
              const dayEvents = eventsByDate.get(iso);
              const hasEvents = Boolean(dayEvents && dayEvents.length > 0);
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDate(iso)}
                  className={`relative flex aspect-square max-h-9 w-full flex-col items-center justify-center rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-m3-primary text-white shadow-xs"
                      : isToday
                        ? "border border-m3-primary text-m3-primary"
                        : "text-m3-text hover:bg-m3-hover"
                  }`}
                >
                  <span className="tabular-nums">{date.getDate()}</span>
                  {hasEvents && !isSelected ? (
                    <span className="absolute bottom-1 h-1 w-1 rounded-full bg-m3-primary" />
                  ) : null}
                </button>
              );
            })}
          </div>

          {showSelectedEvents ? (
            <div className="mt-auto border-t border-m3-border/60 pt-2.5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-caption font-semibold">
                  {formatServiceDate(selectedDate, locale)}
                </span>
                {musicUrl ? (
                  <WidgetHeaderLink
                    href={`${musicUrl}/agenda`}
                    label={t("home.widgets.agenda.open")}
                  />
                ) : null}
              </div>
              {selectedEvents.length === 0 ? (
                <p className="text-caption text-m3-secondary">
                  {t("home.widgets.agendaCalendar.noEventsForDay")}
                </p>
              ) : (
                <div className="space-y-1">
                  {selectedEvents.slice(0, 2).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center gap-1.5 rounded-md bg-m3-sidebar/50 px-2 py-1 text-xs"
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          AGENDA_COLOR_CLASSES[ev.color ?? "blue"] ?? "bg-blue-500"
                        }`}
                        aria-hidden
                      />
                      <span className="tabular-nums text-m3-secondary">{ev.time}</span>
                      <span className="truncate font-medium text-m3-text">{ev.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

type TrashResponse = {
  songs?: unknown[];
  folders?: unknown[];
  services?: unknown[];
};

export function TrashWidget({ instance }: WidgetRendererProps) {
  const { t } = useI18n();
  const musicUrl = useMusicHomeUrl();
  const density = getWidgetDensity(instance);
  const { value, loading, error } = useOrganizationData<TrashResponse>("trash-summary", "/trash");
  const songCount = value?.songs?.length ?? 0;
  const folderCount = value?.folders?.length ?? 0;
  const serviceCount = value?.services?.length ?? 0;
  const total = songCount + folderCount + serviceCount;

  if (density === "compact" && !loading && !error) {
    return (
      <div className="flex h-full items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Trash2 className="h-4 w-4 shrink-0 text-m3-secondary" aria-hidden />
          <span className="truncate text-sm font-medium text-m3-text">
            {t("home.widgets.trash.title")}
          </span>
        </div>
        <Badge variant="neutral" size="sm" className="tabular-nums">
          {total}
        </Badge>
      </div>
    );
  }

  return (
    <>
      <WidgetHeader
        title={t("home.widgets.trash.title")}
        action={
          musicUrl ? (
            <WidgetHeaderLink href={`${musicUrl}/trash`} label={t("home.widgets.trash.open")} />
          ) : null
        }
      />
      {loading ? (
        <div className="grid grid-cols-3 gap-2">
          <SkeletonLine className="h-14 w-full rounded-md" />
          <SkeletonLine className="h-14 w-full rounded-md" />
          <SkeletonLine className="h-14 w-full rounded-md" />
        </div>
      ) : error ? (
        <WidgetErrorBox message={t("home.widgets.error")} />
      ) : total === 0 ? (
        <WidgetEmptyBox
          icon={<Trash2 className="h-5 w-5" />}
          title={t("home.widgets.trash.empty")}
          description={t("home.widgets.trash.emptyHint")}
        />
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="surface-inset px-2.5 py-2">
              <p className="text-caption truncate">{t("home.widgets.trash.songs")}</p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-m3-text">
                {songCount}
              </p>
            </div>
            <div className="surface-inset px-2.5 py-2">
              <p className="text-caption truncate">{t("home.widgets.trash.folders")}</p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-m3-text">
                {folderCount}
              </p>
            </div>
            <div className="surface-inset px-2.5 py-2">
              <p className="text-caption truncate">{t("home.widgets.trash.services")}</p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-m3-text">
                {serviceCount}
              </p>
            </div>
          </div>
          <p className="text-caption">{t("home.widgets.trash.retention")}</p>
        </div>
      )}
    </>
  );
}
