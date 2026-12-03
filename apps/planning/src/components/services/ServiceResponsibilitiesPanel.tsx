/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Badge, Button } from "@hosanna/ui";
import type { AgendaEvent, ResponsibilityCategory } from "@hosanna/workspace-data/types";
import { CalendarDays, ExternalLink, Plus, Users } from "lucide-react";
import React from "react";
import { formatLongDate } from "@hosanna/workspace-data";
import { ResponsibilityRow } from "../agenda/ResponsibilityRow";

interface ServiceResponsibilitiesPanelProps {
  event: AgendaEvent | null;
  categories: Record<string, ResponsibilityCategory>;
  canUpdate: boolean;
  canCreateEvent: boolean;
  isCreating: boolean;
  serviceName: string;
  planDurationLabel: string;
  onCreateEvent: () => Promise<void>;
  onAddResponsibility: () => void;
  onEditAssignees: (responsibilityId: string) => void;
  onRemoveResponsibility: (responsibilityId: string) => void;
  onOpenEvents: () => void;
  onOpenEventTab: () => void;
}

export const ServiceResponsibilitiesPanel: React.FC<ServiceResponsibilitiesPanelProps> = ({
  event,
  categories,
  canUpdate,
  canCreateEvent,
  isCreating,
  serviceName,
  planDurationLabel,
  onCreateEvent,
  onAddResponsibility,
  onEditAssignees,
  onRemoveResponsibility,
  onOpenEvents,
  onOpenEventTab,
}) => {
  const { t } = useI18n();

  if (!event) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="mx-auto grid w-full max-w-5xl items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div>
            <Badge variant="neutral">{t("serviceDetailV2.noLinkedEvent")}</Badge>
            <h2 className="mt-2 text-display text-m3-text">
              {t("serviceDetailV2.responsibilitiesNeedsEventTitle")}
            </h2>
            <p className="mt-2 max-w-lg text-muted">
              {t("serviceDetailV2.responsibilitiesNeedsEventDesc")}
            </p>
            <Button
              variant="primary"
              className="mt-5"
              disabled={!canCreateEvent || isCreating}
              isLoading={isCreating}
              onClick={() => void onCreateEvent()}
            >
              {isCreating ? t("serviceDetailV2.eventCreating") : t("serviceDetailV2.eventCreate")}
            </Button>
            {!canCreateEvent && (
              <p className="mt-2 text-xs font-medium text-m3-warning">
                {t("serviceDetailV2.eventCreateBlocked")}
              </p>
            )}
          </div>
          <div className="rounded-lg border border-m3-border bg-m3-card p-4">
            <p className="text-label">{t("serviceDetailV2.eventCreatePreview")}</p>
            <p className="mt-2 text-sm font-medium text-m3-text">{serviceName}</p>
            <p className="mt-0.5 text-caption tabular-nums">{planDurationLabel}</p>
            <p className="mt-3 border-t border-m3-border pt-3 text-caption">
              {t("serviceDetailV2.responsibilitiesNeedsEventPreview")}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const responsibilities = event.responsibilities;
  const assignedCount = responsibilities.filter(
    (responsibility) => responsibility.assignees.length > 0,
  ).length;
  const people = new Set(
    responsibilities.flatMap((responsibility) =>
      responsibility.assignees.map((assignee) =>
        assignee.memberId
          ? `member:${assignee.memberId}`
          : `manual:${assignee.name.trim().toLowerCase()}`,
      ),
    ),
  ).size;
  const coverage = responsibilities.length
    ? Math.round((assignedCount / responsibilities.length) * 100)
    : 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-m3-border bg-m3-card px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-title text-m3-text">{t("agenda.responsibilities")}</h2>
          <p className="text-muted mt-0.5">{t("serviceDetailV2.responsibilitiesHint")}</p>
        </div>
        {canUpdate && (
          <Button
            variant="primary"
            size="sm"
            onClick={onAddResponsibility}
            icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {t("agenda.addResponsibility")}
          </Button>
        )}
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="min-w-0 px-4 py-4 sm:px-6 lg:px-8">
            <dl className="grid grid-cols-3 gap-4 border-b border-m3-border pb-4">
              <div>
                <dt className="text-label">{t("serviceDetailV2.responsibilityAreas")}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-m3-text">
                  {responsibilities.length}
                </dd>
              </div>
              <div>
                <dt className="text-label">{t("serviceDetailV2.responsibilityAssigned")}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-m3-text">
                  {assignedCount}
                </dd>
              </div>
              <div>
                <dt className="text-label">{t("serviceDetailV2.responsibilityPeople")}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-m3-text">{people}</dd>
              </div>
            </dl>

            <div className="mt-4">
              {responsibilities.length === 0 ? (
                <div className="flex flex-col items-start gap-2 py-8">
                  <Users className="h-6 w-6 text-m3-secondary" aria-hidden="true" />
                  <p className="text-sm font-medium text-m3-text">
                    {t("serviceDetailV2.noResponsibilitiesYet")}
                  </p>
                  <p className="max-w-md text-xs text-m3-secondary">
                    {t("agenda.noResponsibilities")}
                  </p>
                  {canUpdate && (
                    <Button variant="outline" size="sm" onClick={onAddResponsibility}>
                      {t("agenda.addResponsibility")}
                    </Button>
                  )}
                </div>
              ) : (
                <ul className="divide-y divide-m3-border/60">
                  {responsibilities.map((responsibility) => (
                    <li key={responsibility.id}>
                      <ResponsibilityRow
                        responsibility={responsibility}
                        category={categories[responsibility.categoryId]}
                        canUpdate={canUpdate}
                        onEditAssignees={() => onEditAssignees(responsibility.id)}
                        onRemove={() => onRemoveResponsibility(responsibility.id)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="mt-4 border-t border-m3-border pt-3 text-caption">
              {t("agenda.assigneesGetNotified")}
            </p>
          </div>

          <aside className="border-t border-m3-border bg-m3-sidebar/20 px-4 py-5 sm:px-6 lg:border-l lg:border-t-0">
            <p className="text-label mb-2">{t("serviceDetailV2.eventSectionLinked")}</p>
            <p className="truncate text-sm font-medium text-m3-text">{event.title}</p>
            <p className="mt-1 flex items-center gap-1.5 text-caption tabular-nums">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              {formatLongDate(event.date, t)} · {event.time}
            </p>
            {event.location && <p className="mt-0.5 truncate text-caption">{event.location}</p>}

            <div className="mt-5 border-t border-m3-border pt-4">
              <div className="flex items-center justify-between">
                <p className="text-label">{t("serviceDetailV2.responsibilityCoverage")}</p>
                <span className="text-caption tabular-nums">{coverage}%</span>
              </div>
              <div
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-m3-hover"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={coverage}
                aria-label={t("serviceDetailV2.responsibilityCoverage")}
              >
                <span
                  className="block h-full rounded-full bg-m3-primary transition-[width] duration-300"
                  style={{ width: `${coverage}%` }}
                />
              </div>
              <p className="mt-2 text-caption">
                {t("serviceDetailV2.responsibilitiesCoverage", {
                  assigned: assignedCount,
                  total: responsibilities.length,
                })}
              </p>
            </div>

            <div className="mt-5 flex flex-col gap-2 border-t border-m3-border pt-4">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={onOpenEvents}
                icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {t("serviceDetailV2.openInEvents")}
              </Button>
              <Button variant="ghost" size="sm" className="w-full" onClick={onOpenEventTab}>
                {t("serviceDetailV2.openEventTab")}
              </Button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
