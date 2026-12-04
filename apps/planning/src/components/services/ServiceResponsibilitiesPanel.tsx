/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Badge, Button } from "@hosanna/ui";
import type {
  AgendaEvent,
  Assignee,
  Responsibility,
  ResponsibilityCategory,
} from "@hosanna/workspace-data/types";
import { CalendarDays, ExternalLink, Plus, Users } from "lucide-react";
import React, { useMemo, useState } from "react";
import { formatLongDate } from "@hosanna/workspace-data";
import type { SuggestAssignmentsResult } from "@hosanna/workspace-data/react";
import { useAuth } from "../../contexts/AuthContext";
import { ResponsibilityRow } from "../agenda/ResponsibilityRow";
import { ResponsibilityDrawer } from "./ResponsibilityDrawer";

const NO_RESPONSIBILITIES: Responsibility[] = [];

interface ServiceResponsibilitiesPanelProps {
  event: AgendaEvent | null;
  categories: Record<string, ResponsibilityCategory>;
  canUpdate: boolean;
  canCreateEvent: boolean;
  isCreating: boolean;
  serviceName: string;
  planDurationLabel: string;
  manualSuggestions?: Assignee[];
  context?: "service" | "event";
  linkedServiceName?: string | null;
  onCreateEvent: () => Promise<void>;
  onAddResponsibility: (definitionId: string, assignees: Assignee[]) => Promise<void>;
  onEditAssignees: (responsibilityId: string) => void;
  onRemoveResponsibility: (responsibilityId: string) => void;
  onOpenEvents: () => void;
  onOpenEventTab: () => void;
  onOpenService?: () => void;
  suggestAssignments?: (definitionId: string) => SuggestAssignmentsResult | null;
  onConfirmSuggestion?: (
    definitionId: string,
    memberIds: string[],
    strategy: ResponsibilityCategory["strategy"],
  ) => Promise<void>;
  onStatusChange?: (responsibilityId: string, status: Responsibility["status"]) => Promise<void>;
  getAssignmentConflicts?: (
    definitionId: string,
    memberIds: string[],
  ) => Array<{
    memberId: string;
    eventId: string;
    eventTitle: string;
    definitionId: string;
  }>;
}

export const ServiceResponsibilitiesPanel: React.FC<ServiceResponsibilitiesPanelProps> = ({
  event,
  categories,
  canUpdate,
  canCreateEvent,
  isCreating,
  serviceName,
  planDurationLabel,
  manualSuggestions,
  context = "service",
  linkedServiceName,
  onCreateEvent,
  onAddResponsibility,
  onEditAssignees,
  onRemoveResponsibility,
  onOpenEvents,
  onOpenEventTab,
  onOpenService,
  suggestAssignments,
  onConfirmSuggestion,
  onStatusChange,
  getAssignmentConflicts,
}) => {
  const { t } = useI18n();
  const { organization } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Record<string, SuggestAssignmentsResult>>({});
  const [confirming, setConfirming] = useState<string | null>(null);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);

  const responsibilities = event?.responsibilities ?? NO_RESPONSIBILITIES;
  const categoryList = useMemo(() => Object.values(categories), [categories]);
  const existingCategoryIds = useMemo(
    () => responsibilities.map((responsibility) => responsibility.definitionId),
    [responsibilities],
  );

  if (!event) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="mx-auto grid min-h-full w-full max-w-5xl items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div>
            <Badge variant="neutral">{t("serviceDetail.noLinkedEvent")}</Badge>
            <h2 className="mt-2 text-display text-m3-text">
              {t("serviceDetail.responsibilitiesNeedsEventTitle")}
            </h2>
            <p className="mt-2 max-w-lg text-muted">
              {t("serviceDetail.responsibilitiesNeedsEventDesc")}
            </p>
            <Button
              variant="primary"
              className="mt-5"
              disabled={!canCreateEvent || isCreating}
              isLoading={isCreating}
              onClick={() => void onCreateEvent()}
            >
              {isCreating ? t("serviceDetail.eventCreating") : t("serviceDetail.eventCreate")}
            </Button>
            {!canCreateEvent && (
              <p className="mt-2 text-xs font-medium text-m3-warning">
                {t("serviceDetail.eventCreateBlocked")}
              </p>
            )}
          </div>
          <div className="rounded-lg border border-m3-border bg-m3-card p-4">
            <p className="text-label">{t("serviceDetail.eventCreatePreview")}</p>
            <p className="mt-2 text-sm font-medium text-m3-text">{serviceName}</p>
            <p className="mt-0.5 text-caption tabular-nums">{planDurationLabel}</p>
            <p className="mt-3 border-t border-m3-border pt-3 text-caption">
              {t("serviceDetail.responsibilitiesNeedsEventPreview")}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const assignedCount = responsibilities.filter(
    (responsibility) => responsibility.assignees.length > 0,
  ).length;
  const people = new Set(
    responsibilities.flatMap((responsibility) =>
      responsibility.assignees.map((assignee) =>
        assignee.type === "member"
          ? `member:${assignee.memberId}`
          : `external:${assignee.name.trim().toLowerCase()}`,
      ),
    ),
  ).size;
  const memberNameById = new Map(
    (organization?.members ?? []).map((member) => [member.id, member.user.name]),
  );
  const coverage = responsibilities.length
    ? Math.round((assignedCount / responsibilities.length) * 100)
    : 0;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="grid min-h-full lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="min-w-0 px-4 py-4 sm:px-6 lg:px-8">
            <dl className="grid grid-cols-3 gap-4 border-b border-m3-border pb-4">
              <div>
                <dt className="text-label">{t("serviceDetail.responsibilityAreas")}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-m3-text">
                  {responsibilities.length}
                </dd>
              </div>
              <div>
                <dt className="text-label">{t("serviceDetail.responsibilityAssigned")}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-m3-text">
                  {assignedCount}
                </dd>
              </div>
              <div>
                <dt className="text-label">{t("serviceDetail.responsibilityPeople")}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-m3-text">{people}</dd>
              </div>
            </dl>

            <div className="mt-4">
              {responsibilities.length === 0 ? (
                <div className="flex flex-col items-start gap-2 py-8">
                  <Users className="h-6 w-6 text-m3-secondary" aria-hidden="true" />
                  <p className="text-sm font-medium text-m3-text">
                    {t("serviceDetail.noResponsibilitiesYet")}
                  </p>
                  <p className="max-w-md text-xs text-m3-secondary">
                    {t("agenda.noResponsibilities")}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-m3-border/60">
                  {responsibilities.map((responsibility) => (
                    <li key={responsibility.id}>
                      <ResponsibilityRow
                        responsibility={responsibility}
                        category={categories[responsibility.definitionId]}
                        canUpdate={canUpdate}
                        onEditAssignees={() => onEditAssignees(responsibility.id)}
                        onRemove={() => onRemoveResponsibility(responsibility.id)}
                      />
                      {onStatusChange && responsibility.assignees.length > 0 && (
                        <label className="mb-2 flex items-center gap-2 text-caption">
                          <span>{t("agenda.assignmentStatus")}</span>
                          <select
                            value={responsibility.status}
                            onChange={(event) =>
                              void onStatusChange(
                                responsibility.id,
                                event.target.value as Responsibility["status"],
                              )
                            }
                            disabled={!canUpdate}
                            className="min-h-8 rounded-md border border-m3-border bg-m3-card px-2 text-xs text-m3-text focus-visible:outline-2 focus-visible:outline-m3-primary"
                          >
                            {(["pending", "accepted", "declined"] as const).map((status) => (
                              <option key={status} value={status}>
                                {t(`agenda.status.${status}`)}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {responsibility.assignees.length === 0 &&
                        (categories[responsibility.definitionId]?.teamIds.length ?? 0) > 0 && (
                          <p className="pb-2 text-caption">{t("agenda.teamAccountableNoPerson")}</p>
                        )}
                      {responsibility.assignees.length > 0 &&
                        (() => {
                          const memberIds = responsibility.assignees.flatMap((assignee) =>
                            assignee.type === "member" ? [assignee.memberId] : [],
                          );
                          const conflicts =
                            getAssignmentConflicts?.(responsibility.definitionId, memberIds) ?? [];
                          return conflicts.length > 0 ? (
                            <p className="pb-2 text-xs font-medium text-m3-warning">
                              {t("agenda.existingAssignmentConflicts", {
                                count: conflicts.length,
                                events: [
                                  ...new Set(conflicts.map((conflict) => conflict.eventTitle)),
                                ].join(", "),
                              })}
                            </p>
                          ) : null;
                        })()}
                      {canUpdate &&
                        categories[responsibility.definitionId]?.strategy !== "manual" &&
                        !(
                          responsibility.source === "manual" && responsibility.assignees.length > 0
                        ) && (
                          <div className="flex flex-wrap items-center gap-2 pb-3">
                            {!suggestions[responsibility.definitionId] ? (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={!suggestAssignments || !onConfirmSuggestion}
                                onClick={() => {
                                  const result = suggestAssignments?.(responsibility.definitionId);
                                  if (result) {
                                    setSuggestions((current) => ({
                                      ...current,
                                      [responsibility.definitionId]: result,
                                    }));
                                  }
                                }}
                              >
                                {t("agenda.suggestAssignments")}
                              </Button>
                            ) : (
                              <>
                                <span className="text-xs text-m3-secondary">
                                  {suggestions[responsibility.definitionId]!.memberIds.length > 0
                                    ? suggestions[responsibility.definitionId]!.memberIds.map(
                                        (id) => memberNameById.get(id) ?? id,
                                      ).join(", ")
                                    : t("agenda.suggestionNoAvailablePeople")}
                                </span>
                                {suggestions[responsibility.definitionId]!.conflicts.length > 0 && (
                                  <span className="text-xs font-medium text-m3-warning">
                                    {t("agenda.suggestionConflicts", {
                                      count:
                                        suggestions[responsibility.definitionId]!.conflicts.length,
                                    })}
                                  </span>
                                )}
                                {suggestions[responsibility.definitionId]!.memberIds.length > 0 && (
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    disabled={confirming === responsibility.definitionId}
                                    isLoading={confirming === responsibility.definitionId}
                                    onClick={() => {
                                      const result = suggestions[responsibility.definitionId]!;
                                      setConfirming(responsibility.definitionId);
                                      setSuggestionError(null);
                                      void onConfirmSuggestion?.(
                                        responsibility.definitionId,
                                        result.memberIds,
                                        categories[responsibility.definitionId]!
                                          .strategy as ResponsibilityCategory["strategy"],
                                      )
                                        .then(() => {
                                          setSuggestions((current) => {
                                            const next = { ...current };
                                            delete next[responsibility.definitionId];
                                            return next;
                                          });
                                        })
                                        .catch(() => {
                                          setSuggestionError(t("agenda.suggestionSaveError"));
                                        })
                                        .finally(() => setConfirming(null));
                                    }}
                                  >
                                    {t("agenda.confirmSuggestion")}
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    setSuggestions((current) => {
                                      const next = { ...current };
                                      delete next[responsibility.definitionId];
                                      return next;
                                    })
                                  }
                                >
                                  {t("common.cancel")}
                                </Button>
                                {suggestionError && (
                                  <span role="alert" className="text-xs text-m3-danger">
                                    {suggestionError}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        )}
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
            <div className="flex items-center justify-between gap-2">
              <p className="flex min-w-0 items-center gap-1.5 text-label">
                <Users className="h-3.5 w-3.5 shrink-0 text-m3-secondary" aria-hidden="true" />
                <span className="truncate">{t("agenda.responsibilities")}</span>
              </p>
              {canUpdate && (
                <Button
                  variant="primary"
                  size="sm"
                  className="shrink-0 px-2.5"
                  onClick={() => setDrawerOpen(true)}
                  aria-haspopup="dialog"
                  aria-label={t("agenda.addResponsibility")}
                  title={t("agenda.addResponsibility")}
                  icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  {t("agenda.add")}
                </Button>
              )}
            </div>

            <div className="mt-5 border-t border-m3-border pt-4">
              <p className="text-label mb-2">
                {context === "event"
                  ? t("agenda.linkedService")
                  : t("serviceDetail.eventSectionLinked")}
              </p>
              {context === "event" ? (
                linkedServiceName ? (
                  <>
                    <p className="truncate text-sm font-medium text-m3-text">{linkedServiceName}</p>
                    {onOpenService && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2 w-full"
                        onClick={onOpenService}
                        icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        {t("agenda.openService")}
                      </Button>
                    )}
                  </>
                ) : (
                  <p className="text-sm font-medium text-m3-secondary">
                    {t("eventDetail.overview.standalone")}
                  </p>
                )
              ) : (
                <>
                  <p className="truncate text-sm font-medium text-m3-text">{event.title}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-caption tabular-nums">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatLongDate(event.date, t)} · {event.time}
                  </p>
                  {event.location && (
                    <p className="mt-0.5 truncate text-caption">{event.location}</p>
                  )}
                </>
              )}
            </div>

            <div className="mt-5 border-t border-m3-border pt-4">
              <div className="flex items-center justify-between">
                <p className="text-label">{t("serviceDetail.responsibilityCoverage")}</p>
                <span className="text-caption tabular-nums">{coverage}%</span>
              </div>
              <div
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-m3-hover"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={coverage}
                aria-label={t("serviceDetail.responsibilityCoverage")}
              >
                <span
                  className="block h-full rounded-full bg-m3-primary transition-[width] duration-300"
                  style={{ width: `${coverage}%` }}
                />
              </div>
              <p className="mt-2 text-caption">
                {t("serviceDetail.responsibilitiesCoverage", {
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
                {t("serviceDetail.openInEvents")}
              </Button>
              <Button variant="ghost" size="sm" className="w-full" onClick={onOpenEventTab}>
                {context === "event"
                  ? t("eventDetail.tabs.details")
                  : t("serviceDetail.openEventTab")}
              </Button>
            </div>
          </aside>
        </div>
      </div>

      <ResponsibilityDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        categories={categoryList}
        existingCategoryIds={existingCategoryIds}
        manualSuggestions={manualSuggestions}
        onSubmit={onAddResponsibility}
      />
    </div>
  );
};
