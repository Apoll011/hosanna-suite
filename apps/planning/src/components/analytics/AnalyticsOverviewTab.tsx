/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Badge, Surface } from "@hosanna/ui";
import type { ResponsibilityCategory } from "@hosanna/workspace-data/types";
import {
  CalendarDays,
  Church,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  FileWarning,
  Users,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { useI18n } from "@/src/lib/i18n";
import {
  filterAnalyticsRecords,
  type PlanningAnalyticsRecord,
  type PlanningAnalyticsSummary,
} from "@/src/utils/planningAnalytics";
import {
  ActivityChart,
  AnalyticsEmpty,
  AnalyticsPanel,
  AnalyticsStat,
  DistributionRow,
} from "./AnalyticsCharts";

type RecordFilter = "all" | "service" | "event" | "upcoming" | "past" | "draft" | "published";

export interface AnalyticsOverviewTabProps {
  summary: PlanningAnalyticsSummary;
  locale: string;
  organizationName: string;
  categoriesById: Record<string, ResponsibilityCategory>;
  onOpenService: (id: string) => void;
  onOpenEvent: (id: string) => void;
}

export const AnalyticsOverviewTab: React.FC<AnalyticsOverviewTabProps> = ({
  summary,
  locale,
  organizationName,
  definitionsById: categoriesById,
  onOpenService,
  onOpenEvent,
}) => {
  const { t } = useI18n();
  const [bucket, setBucket] = useState<string | null>(null);
  const [recordFilter, setRecordFilter] = useState<RecordFilter>("all");

  const formatCount = (value: number) => new Intl.NumberFormat(locale).format(value);
  const formatDate = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const formatMonth = (key: string) =>
    new Date(`${key}-01T00:00:00`).toLocaleDateString(locale, {
      month: "long",
      year: "numeric",
    });

  const totalActivity = summary.services.total + summary.events.total;
  const maxStatus = Math.max(
    1,
    summary.services.draft,
    summary.services.published,
    summary.services.archived,
  );
  const maxEventType = Math.max(1, ...summary.events.byType.map((item) => item.count));
  const maxCategory = Math.max(1, ...summary.participation.byCategory.map((item) => item.slots));

  const records = useMemo(() => {
    const kind = recordFilter === "service" || recordFilter === "event" ? recordFilter : null;
    const status =
      recordFilter === "upcoming" ||
      recordFilter === "past" ||
      recordFilter === "draft" ||
      recordFilter === "published"
        ? recordFilter
        : null;
    return filterAnalyticsRecords(summary.records, { bucket, kind, status });
  }, [bucket, recordFilter, summary.records]);

  const filters: Array<{ id: RecordFilter; label: string }> = [
    { id: "all", label: t("analytics.records.filters.all") },
    { id: "service", label: t("analytics.records.filters.services") },
    { id: "event", label: t("analytics.records.filters.events") },
    { id: "upcoming", label: t("analytics.records.filters.upcoming") },
    { id: "past", label: t("analytics.records.filters.past") },
    { id: "draft", label: t("analytics.records.filters.draft") },
    { id: "published", label: t("analytics.records.filters.published") },
  ];

  const statusLabel = (record: PlanningAnalyticsRecord) => {
    switch (record.status) {
      case "draft":
        return t("servicesList.statusDraft");
      case "published":
        return t("servicesList.statusPublished");
      case "archived":
        return t("servicesList.statusArchived");
      case "upcoming":
        return t("analytics.records.statusUpcoming");
      case "past":
        return t("analytics.records.statusPast");
    }
  };

  const statusVariant = (record: PlanningAnalyticsRecord) => {
    if (record.status === "draft") return "warning" as const;
    if (record.status === "published") return "success" as const;
    if (record.status === "upcoming") return "accent" as const;
    return "neutral" as const;
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <AnalyticsStat
          value={formatCount(summary.services.total)}
          label={t("analytics.overview.stats.services")}
          hint={t("analytics.overview.stats.servicesHint", {
            draft: formatCount(summary.services.draft),
            published: formatCount(summary.services.published),
            archived: formatCount(summary.services.archived),
          })}
          icon={<Church className="h-4 w-4 text-m3-primary" />}
          active={recordFilter === "service"}
          onClick={() => setRecordFilter(recordFilter === "service" ? "all" : "service")}
        />
        <AnalyticsStat
          value={formatCount(summary.events.total)}
          label={t("analytics.overview.stats.events")}
          hint={t("analytics.overview.stats.eventsHint", {
            upcoming: formatCount(summary.events.upcoming),
            past: formatCount(summary.events.past),
          })}
          icon={<CalendarDays className="h-4 w-4 text-m3-primary" />}
          active={recordFilter === "event"}
          onClick={() => setRecordFilter(recordFilter === "event" ? "all" : "event")}
        />
        <AnalyticsStat
          value={formatCount(summary.events.upcoming)}
          label={t("analytics.overview.stats.upcoming")}
          hint={t("analytics.overview.stats.upcomingHint")}
          icon={<Clock3 className="h-4 w-4 text-m3-primary" />}
          active={recordFilter === "upcoming"}
          onClick={() => setRecordFilter(recordFilter === "upcoming" ? "all" : "upcoming")}
        />
        <AnalyticsStat
          value={formatCount(summary.events.past)}
          label={t("analytics.overview.stats.past")}
          hint={t("analytics.overview.stats.pastHint")}
          icon={<ClipboardCheck className="h-4 w-4 text-m3-primary" />}
          active={recordFilter === "past"}
          onClick={() => setRecordFilter(recordFilter === "past" ? "all" : "past")}
        />
        <AnalyticsStat
          value={
            summary.participation.coverage == null
              ? "—"
              : `${formatCount(summary.participation.coverage)}%`
          }
          label={t("analytics.overview.stats.coverage")}
          hint={
            summary.participation.slots === 0
              ? t("analytics.overview.stats.coverageEmpty")
              : t("analytics.overview.stats.coverageHint", {
                  filled: formatCount(summary.participation.filledSlots),
                  total: formatCount(summary.participation.slots),
                })
          }
          icon={<Users className="h-4 w-4 text-m3-primary" />}
        />
      </div>

      <AnalyticsPanel
        title={t("analytics.overview.activityTitle")}
        description={t("analytics.overview.activityDesc")}
        action={
          bucket ? (
            <button
              type="button"
              onClick={() => setBucket(null)}
              className="rounded-md px-2 py-1 text-xs font-semibold text-m3-primary hover:bg-m3-primary/10"
            >
              {t("analytics.overview.clearMonth", { month: formatMonth(bucket) })}
            </button>
          ) : null
        }
      >
        <div className="p-5">
          {totalActivity === 0 ? (
            <AnalyticsEmpty
              icon={<ClipboardList className="h-9 w-9 text-m3-secondary/70" />}
              title={t("analytics.overview.emptyTitle")}
              description={t("analytics.overview.emptyDesc", { organization: organizationName })}
            />
          ) : (
            <ActivityChart
              buckets={summary.buckets}
              selectedKey={bucket}
              onSelect={setBucket}
              locale={locale}
              labels={{
                services: t("analytics.overview.legendServices"),
                events: t("analytics.overview.legendEvents"),
                aria: t("analytics.overview.chartAria"),
              }}
            />
          )}
        </div>
      </AnalyticsPanel>

      <div className="grid gap-6 lg:grid-cols-2">
        <AnalyticsPanel
          title={t("analytics.overview.serviceStatusTitle")}
          description={t("analytics.overview.serviceStatusDesc")}
        >
          <div className="divide-y divide-m3-border/60 px-5 py-2">
            <DistributionRow
              label={t("servicesList.statusDraft")}
              value={summary.services.draft}
              max={maxStatus}
              tone="amber"
            />
            <DistributionRow
              label={t("servicesList.statusPublished")}
              value={summary.services.published}
              max={maxStatus}
              tone="emerald"
            />
            <DistributionRow
              label={t("servicesList.statusArchived")}
              value={summary.services.archived}
              max={maxStatus}
            />
          </div>
        </AnalyticsPanel>

        <AnalyticsPanel
          title={t("analytics.overview.eventTypesTitle")}
          description={t("analytics.overview.eventTypesDesc")}
        >
          <div className="divide-y divide-m3-border/60 px-5 py-2">
            {summary.events.byType.length === 0 ? (
              <p className="py-8 text-center text-sm text-m3-secondary">
                {t("analytics.overview.eventTypesEmpty")}
              </p>
            ) : (
              summary.events.byType
                .slice(0, 6)
                .map((item) => (
                  <DistributionRow
                    key={item.type || "untitled"}
                    label={item.type || t("analytics.records.untitledEvent")}
                    value={item.count}
                    max={maxEventType}
                  />
                ))
            )}
          </div>
        </AnalyticsPanel>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <AnalyticsPanel
          title={t("analytics.overview.participationTitle")}
          description={t("analytics.overview.participationDesc")}
        >
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-3 rounded-md border border-m3-border bg-m3-sidebar/50 p-4">
              <div>
                <p className="text-caption">{t("analytics.overview.coverageLabel")}</p>
                <p className="text-2xl font-semibold tabular-nums text-m3-text">
                  {summary.participation.coverage == null
                    ? "—"
                    : `${formatCount(summary.participation.coverage)}%`}
                </p>
              </div>
              <p className="text-right text-caption">
                {t("analytics.overview.coverageDetail", {
                  filled: formatCount(summary.participation.filledSlots),
                  total: formatCount(summary.participation.slots),
                  people: formatCount(summary.participation.uniquePeople),
                })}
              </p>
            </div>

            {summary.participation.byCategory.length === 0 ? (
              <p className="py-6 text-center text-sm text-m3-secondary">
                {t("analytics.overview.participationEmpty")}
              </p>
            ) : (
              <div className="divide-y divide-m3-border/60">
                {summary.participation.byCategory.slice(0, 5).map((category) => (
                  <DistributionRow
                    key={category.definitionId}
                    label={
                      categoriesById[category.definitionId]?.label ??
                      t("analytics.participation.unknownCategory")
                    }
                    value={category.slots}
                    max={maxCategory}
                    hint={t("analytics.participation.categoryHint", {
                      filled: formatCount(category.filled),
                      open: formatCount(category.open),
                    })}
                    tone={category.open > 0 ? "amber" : "emerald"}
                  />
                ))}
              </div>
            )}
          </div>
        </AnalyticsPanel>

        <Surface padding="none" className="overflow-hidden">
          <div className="flex h-full flex-col justify-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <FileWarning className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-m3-text">
                {t("analytics.unavailable.title")}
              </h3>
              <p className="mt-1 text-caption">{t("analytics.unavailable.desc")}</p>
            </div>
            <p className="text-caption text-m3-secondary">{t("analytics.unavailable.footnote")}</p>
          </div>
        </Surface>
      </div>

      <AnalyticsPanel
        title={t("analytics.records.title", { count: formatCount(records.length) })}
        description={
          bucket
            ? t("analytics.records.descMonth", { month: formatMonth(bucket) })
            : t("analytics.records.desc")
        }
      >
        <div className="flex flex-wrap gap-1.5 border-b border-m3-border px-5 py-3">
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => setRecordFilter(filter.id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                recordFilter === filter.id
                  ? "bg-m3-primary text-white"
                  : "bg-m3-sidebar text-m3-secondary hover:text-m3-text"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {records.length === 0 ? (
          <AnalyticsEmpty
            icon={<ClipboardList className="h-8 w-8 text-m3-secondary/70" />}
            title={t("analytics.records.emptyTitle")}
            description={t("analytics.records.emptyDesc")}
          />
        ) : (
          <ul className="divide-y divide-m3-border/60">
            {records.map((record) => (
              <li key={`${record.kind}-${record.id}`}>
                <button
                  type="button"
                  onClick={() =>
                    record.kind === "service" ? onOpenService(record.id) : onOpenEvent(record.id)
                  }
                  className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-m3-sidebar/70"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-m3-sidebar">
                    {record.kind === "service" ? (
                      <Church className="h-4 w-4 text-m3-primary" />
                    ) : (
                      <CalendarDays className="h-4 w-4 text-m3-secondary" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-m3-text">{record.title}</p>
                    <p className="truncate text-xs text-m3-secondary">
                      {formatDate(record.date)}
                      {record.type ? ` · ${record.type}` : ""}
                    </p>
                  </div>
                  <Badge variant={statusVariant(record)}>{statusLabel(record)}</Badge>
                </button>
              </li>
            ))}
          </ul>
        )}
      </AnalyticsPanel>
    </div>
  );
};
