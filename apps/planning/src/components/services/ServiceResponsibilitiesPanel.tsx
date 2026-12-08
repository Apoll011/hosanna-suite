/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Badge, Button, SpringDropdown } from "@hosanna/ui";
import type { SpringDropdownOption } from "@hosanna/ui";
import type {
  AgendaEvent,
  Assignee,
  Responsibility,
  ResponsibilityCategory,
  ResponsibilityConflict,
} from "@hosanna/workspace-data/types";
import {
  CalendarDays,
  Check,
  ExternalLink,
  Info,
  Plus,
  RotateCcw,
  Users,
  WandSparkles,
  X,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { formatLongDate } from "@hosanna/workspace-data";
import type { SuggestAssignmentsResult } from "@hosanna/workspace-data/react";
import { useAuth } from "../../contexts/AuthContext";
import { ResponsibilityRow } from "../agenda/ResponsibilityRow";
import { resolveExclusiveConflictLabels } from "../../lib/responsibilityConflicts";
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
  unavailableMemberIds?: string[];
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
    ruleId?: string,
  ) => Promise<void>;
  onStatusChange?: (responsibilityId: string, status: Responsibility["status"]) => Promise<void>;
  getAssignmentConflicts?: (definitionId: string, memberIds: string[]) => ResponsibilityConflict[];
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
  unavailableMemberIds,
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
  const unavailable = new Set(unavailableMemberIds ?? []);
  const [suggestions, setSuggestions] = useState<Record<string, SuggestAssignmentsResult>>({});
  const [confirming, setConfirming] = useState<string | null>(null);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const [fillSuggestions, setFillSuggestions] = useState<Array<{
    category: ResponsibilityCategory;
    result: SuggestAssignmentsResult;
  }> | null>(null);
  const [fillConfirming, setFillConfirming] = useState<string | null>(null);
  const [fillError, setFillError] = useState<string | null>(null);
  const [autoAssigning, setAutoAssigning] = useState<string | null>(null);
  const [declinedError, setDeclinedError] = useState<{ id: string; message: string } | null>(null);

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
  const fillableCategories = categoryList.filter(
    (category) =>
      !category.archivedAt &&
      (category.strategy !== "manual" ||
        category.assignmentRules?.rules.some((rule) => rule.strategy !== "manual")) &&
      !existingCategoryIds.includes(category.id),
  );

  const generateFillSuggestions = () => {
    if (!suggestAssignments) return;
    setFillError(null);
    const results = fillableCategories.flatMap((category) => {
      const result = suggestAssignments(category.id);
      return result ? [{ category, result }] : [];
    });
    setFillSuggestions(results);
  };

  const confirmFillSuggestion = async (
    category: ResponsibilityCategory,
    result: SuggestAssignmentsResult,
  ) => {
    if (!onConfirmSuggestion || fillConfirming) return;
    setFillConfirming(category.id);
    setFillError(null);
    try {
      await onConfirmSuggestion(category.id, result.memberIds, result.strategy, result.ruleId);
      setFillSuggestions((current) => {
        const next = current?.filter((suggestion) => suggestion.category.id !== category.id);
        return next && next.length > 0 ? next : null;
      });
    } catch {
      setFillError(t("agenda.suggestionSaveError"));
    } finally {
      setFillConfirming(null);
    }
  };

  const autoAssignDeclined = async (responsibilityId: string, definitionId: string) => {
    if (!suggestAssignments || !onConfirmSuggestion || autoAssigning) return;
    const result = suggestAssignments(definitionId);
    if (!result || result.memberIds.length === 0) {
      setDeclinedError({ id: responsibilityId, message: t("agenda.suggestionNoAvailablePeople") });
      return;
    }
    setAutoAssigning(responsibilityId);
    setDeclinedError(null);
    try {
      await onConfirmSuggestion(definitionId, result.memberIds, result.strategy, result.ruleId);
    } catch {
      setDeclinedError({ id: responsibilityId, message: t("agenda.suggestionSaveError") });
    } finally {
      setAutoAssigning(null);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="grid min-h-full lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="min-w-0 px-3 py-3 sm:px-6 sm:py-4 lg:px-8">
            <dl className="grid grid-cols-3 gap-2 border-b border-m3-border pb-3 sm:gap-4 sm:pb-4">
              <div>
                <dt className="truncate text-[11px] leading-tight text-m3-secondary sm:text-label">
                  {t("serviceDetail.responsibilityAreas")}
                </dt>
                <dd className="mt-0.5 text-base font-semibold tabular-nums text-m3-text sm:text-lg">
                  {responsibilities.length}
                </dd>
              </div>
              <div>
                <dt className="truncate text-[11px] leading-tight text-m3-secondary sm:text-label">
                  {t("serviceDetail.responsibilityAssigned")}
                </dt>
                <dd className="mt-0.5 text-base font-semibold tabular-nums text-m3-text sm:text-lg">
                  {assignedCount}
                </dd>
              </div>
              <div>
                <dt className="truncate text-[11px] leading-tight text-m3-secondary sm:text-label">
                  {t("serviceDetail.responsibilityPeople")}
                </dt>
                <dd className="mt-0.5 text-base font-semibold tabular-nums text-m3-text sm:text-lg">
                  {people}
                </dd>
              </div>
            </dl>

            <div className="mt-4">
              {fillSuggestions && (
                <section
                  aria-labelledby="responsibility-suggestion-title"
                  className="mb-5 rounded-xl border border-m3-primary/20 bg-m3-primary/[0.035] p-4 sm:p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div>
                        <h3
                          id="responsibility-suggestion-title"
                          className="text-sm font-semibold text-m3-text"
                        >
                          {t("agenda.fillReviewTitle")}
                        </h3>
                        <p className="mt-1 text-caption">{t("agenda.fillReviewDescription")}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFillSuggestions(null);
                        setFillError(null);
                      }}
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
                      aria-label={t("common.cancel")}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-4 divide-y divide-m3-border/70">
                    {fillSuggestions.length === 0 ? (
                      <p className="py-3 text-sm text-m3-secondary">
                        {t("agenda.fillNoSuggestions")}
                      </p>
                    ) : (
                      fillSuggestions.map(({ category, result }) => (
                        <div
                          key={category.id}
                          className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-m3-text">{category.label}</p>
                            <p className="mt-0.5 text-sm text-m3-secondary">
                              {result.memberIds.length > 0
                                ? result.memberIds
                                    .map((id) => memberNameById.get(id) ?? id)
                                    .join(", ")
                                : t("agenda.suggestionNoAvailablePeople")}
                            </p>
                            {result.conflicts.length > 0 && (
                              <p className="mt-1 text-xs font-medium text-m3-warning">
                                {t("agenda.suggestionConflicts", {
                                  count: result.conflicts.length,
                                })}
                              </p>
                            )}
                          </div>
                          {result.memberIds.length > 0 && (
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={!canUpdate || fillConfirming !== null}
                              isLoading={fillConfirming === category.id}
                              onClick={() => void confirmFillSuggestion(category, result)}
                              icon={<Check className="h-4 w-4" aria-hidden="true" />}
                            >
                              {t("agenda.confirmSuggestion")}
                            </Button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                  {fillError && (
                    <p role="alert" className="mt-3 text-sm font-medium text-m3-danger">
                      {fillError}
                    </p>
                  )}
                  <p className="mt-4 flex items-start gap-2 border-t border-m3-border/70 pt-3 text-caption">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t("agenda.fillReviewNotifications")}</span>
                  </p>
                </section>
              )}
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
                        onSuggestPeople={
                          canUpdate &&
                          !categories[responsibility.definitionId]?.archivedAt &&
                          (categories[responsibility.definitionId]?.strategy !== "manual" ||
                            categories[responsibility.definitionId]?.assignmentRules?.rules.some(
                              (rule) => rule.strategy !== "manual",
                            )) &&
                          !(
                            responsibility.source === "manual" &&
                            responsibility.assignees.length > 0
                          )
                            ? () => {
                                const result = suggestAssignments?.(responsibility.definitionId);
                                if (result) {
                                  setSuggestions((current) => ({
                                    ...current,
                                    [responsibility.definitionId]: result,
                                  }));
                                }
                              }
                            : undefined
                        }
                        onEditAssignees={() => onEditAssignees(responsibility.id)}
                        onRemove={() => onRemoveResponsibility(responsibility.id)}
                      />
                      {responsibility.assignees.length > 0 && (
                        <div className="mb-2 flex items-center gap-2 text-caption">
                          <span>{t("agenda.assignmentStatus")}</span>
                          {responsibility.assignees.some(
                            (assignee) =>
                              assignee.type === "member" && assignee.responseStatus !== undefined,
                          ) ? (
                            <Badge
                              variant={
                                responsibility.status === "accepted"
                                  ? "success"
                                  : responsibility.status === "declined"
                                    ? "danger"
                                    : "warning"
                              }
                            >
                              {t(`agenda.status.${responsibility.status}`)}
                            </Badge>
                          ) : onStatusChange ? (
                            <SpringDropdown<Responsibility["status"]>
                              mode="single"
                              ariaLabel={t("agenda.assignmentStatus")}
                              options={
                                (["pending", "accepted", "declined"] as const).map((status) => ({
                                  id: status,
                                  label: t(`agenda.status.${status}`),
                                })) satisfies SpringDropdownOption<Responsibility["status"]>[]
                              }
                              selected={responsibility.status}
                              onChange={(status) => void onStatusChange(responsibility.id, status)}
                              disabled={!canUpdate}
                              className="w-48"
                            />
                          ) : null}
                        </div>
                      )}
                      {(() => {
                        const declinedNames = responsibility.assignees.flatMap((assignee) =>
                          assignee.type === "member" && assignee.responseStatus === "declined"
                            ? [
                                memberNameById.get(assignee.memberId) ??
                                  t("agenda.assignmentDeclinedFallbackName"),
                              ]
                            : [],
                        );
                        if (declinedNames.length === 0) return null;
                        return (
                          <div className="mb-3 flex flex-col gap-2 rounded-lg border border-m3-danger/30 bg-m3-danger/5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs font-medium text-m3-danger">
                              {t("agenda.assignmentDeclinedWarning", {
                                names: declinedNames.join(", "),
                              })}
                            </p>
                            {canUpdate ? (
                              <div className="flex shrink-0 flex-wrap gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => onEditAssignees(responsibility.id)}
                                  icon={<RotateCcw className="h-3.5 w-3.5" />}
                                >
                                  {t("agenda.reassign")}
                                </Button>
                                {suggestAssignments && onConfirmSuggestion ? (
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    isLoading={autoAssigning === responsibility.id}
                                    disabled={
                                      autoAssigning !== null && autoAssigning !== responsibility.id
                                    }
                                    onClick={() =>
                                      void autoAssignDeclined(
                                        responsibility.id,
                                        responsibility.definitionId,
                                      )
                                    }
                                    icon={<WandSparkles className="h-3.5 w-3.5" />}
                                  >
                                    {t("agenda.autoAssign")}
                                  </Button>
                                ) : null}
                              </div>
                            ) : null}
                            {declinedError?.id === responsibility.id ? (
                              <p role="alert" className="text-xs font-medium text-m3-danger">
                                {declinedError.message}
                              </p>
                            ) : null}
                          </div>
                        );
                      })()}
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
                          const exclusiveConflicts = conflicts.filter(
                            (conflict) => conflict.reason === "exclusive",
                          );
                          const overlapConflicts = conflicts.filter(
                            (conflict) => conflict.reason === "overlap",
                          );
                          const unavailableNames = memberIds
                            .filter((memberId) => unavailable.has(memberId))
                            .map(
                              (memberId) =>
                                organization?.members?.find((member) => member.id === memberId)
                                  ?.user.name ?? memberId,
                            );
                          return conflicts.length > 0 || unavailableNames.length > 0 ? (
                            <>
                              {exclusiveConflicts.length > 0 ? (
                                <p className="pb-2 text-xs font-medium text-m3-warning">
                                  {t("agenda.exclusiveConflict", {
                                    responsibilities: [
                                      ...new Set(
                                        exclusiveConflicts.map(
                                          (conflict) =>
                                            categories[conflict.definitionId]?.label ??
                                            t("agenda.responsibility"),
                                        ),
                                      ),
                                    ].join(", "),
                                  })}
                                </p>
                              ) : null}
                              {overlapConflicts.length > 0 ? (
                                <p className="pb-2 text-xs font-medium text-m3-warning">
                                  {t("agenda.existingAssignmentConflicts", {
                                    count: overlapConflicts.length,
                                    events: [
                                      ...new Set(
                                        overlapConflicts.map((conflict) => conflict.eventTitle),
                                      ),
                                    ].join(", "),
                                  })}
                                </p>
                              ) : null}
                              {unavailableNames.length > 0 ? (
                                <p className="pb-2 text-xs font-medium text-m3-danger">
                                  {t("agenda.unavailableWarning", {
                                    names: unavailableNames.join(", "),
                                  })}
                                </p>
                              ) : null}
                            </>
                          ) : null;
                        })()}
                    </li>
                  ))}
                </ul>
              )}
              {responsibilities.map((responsibility) => {
                const suggestion = suggestions[responsibility.definitionId];
                if (!suggestion) return null;
                return (
                  <section
                    key={`suggestion:${responsibility.id}`}
                    className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-m3-border bg-m3-card p-3"
                  >
                    <span className="text-label text-m3-text">
                      {categories[responsibility.definitionId]?.label ?? t("agenda.responsibility")}
                    </span>
                    <span className="text-sm text-m3-text">
                      {suggestion.memberIds.length > 0
                        ? suggestion.memberIds.map((id) => memberNameById.get(id) ?? id).join(", ")
                        : t("agenda.suggestionNoAvailablePeople")}
                    </span>
                    {suggestion.conflicts.length > 0 && (
                      <span className="text-xs font-medium text-m3-warning">
                        {t("agenda.suggestionConflicts", { count: suggestion.conflicts.length })}
                      </span>
                    )}
                    {suggestion.memberIds.length > 0 && (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={confirming === responsibility.definitionId}
                        isLoading={confirming === responsibility.definitionId}
                        onClick={() => {
                          const category = categories[responsibility.definitionId];
                          if (!category || !onConfirmSuggestion) return;
                          setConfirming(responsibility.definitionId);
                          setSuggestionError(null);
                          void onConfirmSuggestion(
                            responsibility.definitionId,
                            suggestion.memberIds,
                            suggestion.strategy,
                            suggestion.ruleId,
                          )
                            .then(() =>
                              setSuggestions((current) => {
                                const next = { ...current };
                                delete next[responsibility.definitionId];
                                return next;
                              }),
                            )
                            .catch(() => setSuggestionError(t("agenda.suggestionSaveError")))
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
                  </section>
                );
              })}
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
            </div>
            {canUpdate && (
              <div className="mt-3 flex flex-col gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full"
                  onClick={() => setDrawerOpen(true)}
                  aria-haspopup="dialog"
                  aria-label={t("agenda.addResponsibility")}
                  icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  {t("agenda.addResponsibility")}
                </Button>
                {responsibilities.length === 0 && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      disabled={
                        fillableCategories.length === 0 ||
                        !suggestAssignments ||
                        !onConfirmSuggestion
                      }
                      onClick={generateFillSuggestions}
                      icon={<WandSparkles className="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      {t("agenda.fillResponsibilities")}
                    </Button>
                    {fillableCategories.length === 0 && (
                      <p className="text-caption">{t("agenda.fillResponsibilitiesHint")}</p>
                    )}
                  </>
                )}
              </div>
            )}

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
        unavailableMemberIds={unavailableMemberIds}
        exclusiveConflictLabels={(definitionId, memberIds) =>
          resolveExclusiveConflictLabels(
            getAssignmentConflicts?.(definitionId, memberIds) ?? [],
            categories,
            t("agenda.responsibility"),
          )
        }
        onSubmit={onAddResponsibility}
      />
    </div>
  );
};
