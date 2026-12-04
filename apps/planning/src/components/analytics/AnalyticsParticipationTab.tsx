/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Badge } from "@hosanna/ui";
import type { ResponsibilityCategory } from "@hosanna/workspace-data/types";
import { CalendarDays, ClipboardList, UserRoundCheck, Users } from "lucide-react";
import React, { useMemo } from "react";
import { useI18n } from "@/src/lib/i18n";
import {
  isDateInRange,
  type AnalyticsEventInput,
  type PlanningAnalyticsSummary,
} from "@/src/utils/planningAnalytics";
import { AnalyticsEmpty, AnalyticsPanel, AnalyticsStat, DistributionRow } from "./AnalyticsCharts";

export interface AnalyticsParticipationTabProps {
  summary: PlanningAnalyticsSummary;
  events: readonly AnalyticsEventInput[];
  locale: string;
  categoriesById: Record<string, ResponsibilityCategory>;
  onOpenEvent: (id: string) => void;
}

export const AnalyticsParticipationTab: React.FC<AnalyticsParticipationTabProps> = ({
  summary,
  events,
  locale,
  definitionsById: categoriesById,
  onOpenEvent,
}) => {
  const { t } = useI18n();
  const formatCount = (value: number) => new Intl.NumberFormat(locale).format(value);
  const formatDate = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const categoryLabel = (definitionId: string) =>
    categoriesById[categoryId]?.label ?? t("analytics.participation.unknownCategory");

  const maxCategory = Math.max(1, ...summary.participation.byCategory.map((item) => item.slots));
  const maxPerson = Math.max(1, ...summary.participation.byPerson.map((item) => item.assignments));

  const openEvents = useMemo(
    () =>
      events
        .filter(
          (event) =>
            !event.isDeleted &&
            isDateInRange(event.date.slice(0, 10), summary.range) &&
            (event.responsibilities ?? []).some(
              (responsibility) => (responsibility.assignees ?? []).length === 0,
            ),
        )
        .map((event) => ({
          event,
          open: (event.responsibilities ?? []).filter(
            (responsibility) => (responsibility.assignees ?? []).length === 0,
          ).length,
        }))
        .sort((a, b) => a.event.date.localeCompare(b.event.date)),
    [events, summary.range],
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AnalyticsStat
          value={formatCount(summary.participation.slots)}
          label={t("analytics.participation.stats.slots")}
          hint={t("analytics.participation.stats.slotsHint")}
          icon={<ClipboardList className="h-4 w-4 text-m3-primary" />}
        />
        <AnalyticsStat
          value={formatCount(summary.participation.filledSlots)}
          label={t("analytics.participation.stats.filled")}
          hint={t("analytics.participation.stats.filledHint", {
            total: formatCount(summary.participation.slots),
          })}
          icon={<UserRoundCheck className="h-4 w-4 text-m3-primary" />}
        />
        <AnalyticsStat
          value={formatCount(summary.participation.openSlots)}
          label={t("analytics.participation.stats.open")}
          hint={t("analytics.participation.stats.openHint")}
          icon={<CalendarDays className="h-4 w-4 text-m3-primary" />}
        />
        <AnalyticsStat
          value={formatCount(summary.participation.uniquePeople)}
          label={t("analytics.participation.stats.people")}
          hint={t("analytics.participation.stats.peopleHint", {
            assignments: formatCount(summary.participation.assignments),
          })}
          icon={<Users className="h-4 w-4 text-m3-primary" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AnalyticsPanel
          title={t("analytics.participation.byRoleTitle")}
          description={t("analytics.participation.byRoleDesc")}
        >
          <div className="divide-y divide-m3-border/60 px-5 py-2">
            {summary.participation.byCategory.length === 0 ? (
              <p className="py-10 text-center text-sm text-m3-secondary">
                {t("analytics.participation.emptyRoles")}
              </p>
            ) : (
              summary.participation.byCategory.map((category) => (
                <DistributionRow
                  key={category.definitionId}
                  label={categoryLabel(category.definitionId)}
                  value={category.slots}
                  max={maxCategory}
                  hint={t("analytics.participation.categoryHint", {
                    filled: formatCount(category.filled),
                    open: formatCount(category.open),
                  })}
                  tone={category.open > 0 ? "amber" : "emerald"}
                />
              ))
            )}
          </div>
        </AnalyticsPanel>

        <AnalyticsPanel
          title={t("analytics.participation.byPersonTitle")}
          description={t("analytics.participation.byPersonDesc")}
        >
          <div className="divide-y divide-m3-border/60 px-5 py-2">
            {summary.participation.byPerson.length === 0 ? (
              <p className="py-10 text-center text-sm text-m3-secondary">
                {t("analytics.participation.emptyPeople")}
              </p>
            ) : (
              summary.participation.byPerson.map((person) => (
                <DistributionRow
                  key={person.key}
                  label={person.name || t("analytics.participation.unnamedPerson")}
                  value={person.assignments}
                  max={maxPerson}
                  hint={t("analytics.participation.personHint", {
                    events: formatCount(person.events),
                  })}
                />
              ))
            )}
          </div>
        </AnalyticsPanel>
      </div>

      <AnalyticsPanel
        title={t("analytics.participation.openEventsTitle")}
        description={t("analytics.participation.openEventsDesc")}
      >
        {openEvents.length === 0 ? (
          <AnalyticsEmpty
            icon={<UserRoundCheck className="h-9 w-9 text-emerald-500" />}
            title={t("analytics.participation.openEventsEmptyTitle")}
            description={t("analytics.participation.openEventsEmptyDesc")}
          />
        ) : (
          <ul className="divide-y divide-m3-border/60">
            {openEvents.map(({ event, open }) => (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => onOpenEvent(event.id)}
                  className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-m3-sidebar/70"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <CalendarDays className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-m3-text">{event.title}</p>
                    <p className="truncate text-xs text-m3-secondary">
                      {formatDate(event.date)}
                      {event.type ? ` · ${event.type}` : ""}
                    </p>
                  </div>
                  <Badge variant="warning">
                    {t("analytics.participation.openCount", { count: formatCount(open) })}
                  </Badge>
                </button>
              </li>
            ))}
          </ul>
        )}
      </AnalyticsPanel>

      <p className="text-caption text-m3-secondary">
        {t("analytics.unavailable.participationNote")}
      </p>
    </div>
  );
};
