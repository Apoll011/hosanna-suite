/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { useI18n } from "@/src/lib/i18n";
import { resolveExclusiveConflictLabels } from "@/src/lib/responsibilityConflicts";
import { getEligibleResponsibilityMemberIds } from "@/src/lib/responsibilityEligibility";
import { usePrint } from "@hosanna/print";
import { Badge, Button, Spinner, Surface, Tabs, useCan } from "@hosanna/ui";
import {
  assigneeKey,
  collectEventMembers,
  formatLongDate,
  groupAssignees,
} from "@hosanna/workspace-data";
import { useAgenda, useAgendaNotifications, useServices } from "@hosanna/workspace-data/react";
import type {
  AgendaEvent,
  Assignee,
  ResponsibilityCategory,
  Service,
} from "@hosanna/workspace-data/types";
import {
  ArrowLeft,
  Bell,
  CalendarDays,
  Clock,
  ExternalLink,
  FileText,
  Link2,
  MapPin,
  Printer,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { AvatarStack } from "../../components/agenda/AvatarStack";
import { DeleteEventModal } from "../../components/agenda/DeleteEventModal";
import { EditAssigneesModal } from "../../components/agenda/EventModals";
import { RemoveAssignmentModal } from "../../components/agenda/RemoveAssignmentModal";
import { ServiceEventPanel, type EventDraft } from "../../components/services/ServiceEventPanel";
import { ServiceResponsibilitiesPanel } from "../../components/services/ServiceResponsibilitiesPanel";
import { useAuth } from "../../contexts/AuthContext";
import { toDateKey } from "../../utils/serviceListModel";
import {
  addMinutesToClock,
  formatClockDuration,
  summarizeTiming,
} from "../../utils/servicePlannerModel";

type EventTab = "overview" | "details" | "responsibilities";

type PendingRemoval =
  | { kind: "responsibility"; respId: string }
  | {
      kind: "assignees";
      respId: string;
      next: Assignee[];
      removed: Assignee[];
    };

const EVENT_COLOR_CLASSES: Record<string, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  yellow: "bg-amber-400",
  purple: "bg-purple-500",
  orange: "bg-orange-500",
  gray: "bg-neutral-500",
};

export const EventDetailPage: React.FC = () => {
  const { t, tc } = useI18n();
  const { id } = useParams<{ id: string }>();
  const { organization, teams } = useAuth();
  const { navigate } = useAppNavigate();
  const agenda = useAgenda();
  const { servicesQuery, updateService } = useServices(true);
  const { printEvent } = usePrint();
  const { granted: canUpdateEvent } = useCan("agenda.update");
  const { granted: canCreateEvent } = useCan("agenda.create");
  const { granted: canDeleteEvent } = useCan("agenda.delete");
  const { granted: canUpdateService } = useCan("service.update");
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get("tab");
  const tab: EventTab = rawTab === "details" || rawTab === "responsibilities" ? rawTab : "overview";

  const setTab = (next: EventTab) => {
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        if (next === "overview") params.delete("tab");
        else params.set("tab", next);
        return params;
      },
      { replace: true },
    );
  };

  const event = useMemo(
    () => agenda.events.find((item) => item.id === id) ?? null,
    [agenda.events, id],
  );

  const linkedService = useMemo<Service | null>(() => {
    if (!event?.linkedServiceId) return null;
    return (
      (servicesQuery.data ?? []).find((service) => service.id === event.linkedServiceId) ?? null
    );
  }, [event, servicesQuery.data]);

  const timing = useMemo(
    () =>
      summarizeTiming(linkedService?.elements ?? [], {
        startTime: event?.time ?? null,
        eventMinutes: event?.durationMinutes ?? 0,
      }),
    [event?.durationMinutes, event?.time, linkedService?.elements],
  );

  const categoriesById = useMemo(() => {
    const map: Record<string, ResponsibilityCategory> = {};
    for (const category of agenda.categories) map[category.id] = category;
    return map;
  }, [agenda.categories]);

  const reachableMemberIds = useMemo(() => {
    const ids = new Set<string>();
    for (const member of organization?.members ?? []) {
      if (member.userId) ids.add(member.id);
    }
    return ids;
  }, [organization?.members]);

  const isReachable = useMemo(
    () => (memberId: string) => reachableMemberIds.has(memberId),
    [reachableMemberIds],
  );

  const notifications = useAgendaNotifications({
    event: event ?? undefined,
    store: agenda,
    definitionsById: categoriesById,
  });

  const [editingAssigneesFor, setEditingAssigneesFor] = useState<string | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval | null>(null);
  const [isRemovingAssignment, setIsRemovingAssignment] = useState(false);
  const [pendingDeleteEvent, setPendingDeleteEvent] = useState<AgendaEvent | null>(null);

  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const eventsPath = `${slugPrefix}/events`;

  const responsibilities = useMemo(() => event?.responsibilities ?? [], [event]);
  const assignedCount = responsibilities.filter((item) => item.assignees.length > 0).length;
  const assigneeList = useMemo(() => {
    const list: Assignee[] = [];
    const seen = new Set<string>();
    for (const responsibility of responsibilities) {
      for (const assignee of responsibility.assignees) {
        const key = assigneeKey(assignee);
        if (seen.has(key)) continue;
        seen.add(key);
        list.push(assignee);
      }
    }
    return list;
  }, [responsibilities]);

  const editingAssigneesResponsibility = editingAssigneesFor
    ? (event?.responsibilities.find((item) => item.id === editingAssigneesFor) ?? null)
    : null;

  const removalInfo = (() => {
    if (!pendingRemoval || !event) return null;
    const responsibility = event.responsibilities.find((item) => item.id === pendingRemoval.respId);
    const label = responsibility
      ? (categoriesById[responsibility.definitionId]?.label ?? t("agenda.responsibility"))
      : t("agenda.responsibility");
    return pendingRemoval.kind === "responsibility"
      ? {
          title: t("agenda.removeResponsibility"),
          summary: label,
          count: responsibility?.assignees.length ?? 0,
        }
      : {
          title: t("agenda.notify.removeAssigneesTitle"),
          summary: pendingRemoval.removed
            .map((assignee) =>
              assignee.type === "external"
                ? assignee.name
                : (organization?.members?.find((member) => member.id === assignee.memberId)?.user
                    .name ?? assignee.memberId),
            )
            .join(", "),
          count: pendingRemoval.removed.length,
        };
  })();

  const deleteAffectedCount = useMemo(
    () => (pendingDeleteEvent ? collectEventMembers(pendingDeleteEvent, isReachable).length : 0),
    [pendingDeleteEvent, isReachable],
  );

  const handleSaveEvent = async (draft: EventDraft) => {
    if (!event) return;
    const minutes = Number(draft.durationMinutes);
    const title = draft.title.trim();
    const dateChanged = draft.date !== toDateKey(event.date);

    await agenda.updateEvent(
      event.id,
      {
        title,
        type: draft.type,
        date: draft.date,
        time: draft.time,
        durationMinutes: minutes,
        location: draft.location.trim() || null,
        notes: draft.notes.trim() || null,
        color: draft.color,
      },
      { silent: true },
    );

    if (linkedService && canUpdateService) {
      const nameChanged = title !== linkedService.name;
      if (nameChanged || dateChanged) {
        await updateService(
          {
            id: linkedService.id,
            data: {
              name: nameChanged ? title : linkedService.name,
              ...(dateChanged ? { date: draft.date } : {}),
              updatedAt: linkedService.updatedAt,
            },
          },
          { silent: true },
        );
      }
    }

    const changes: { date?: boolean; location?: boolean } = {};
    if (dateChanged || draft.time !== event.time) changes.date = true;
    if (draft.location.trim() !== (event.location ?? "").trim()) changes.location = true;
    if (changes.date || changes.location) notifications.markChanged(event.id, changes);
  };

  const handleConfirmRemoval = async (notify: boolean) => {
    if (!pendingRemoval || !event || !removalInfo) return;
    const responsibility = event.responsibilities.find((item) => item.id === pendingRemoval.respId);
    const label = responsibility
      ? (categoriesById[responsibility.definitionId]?.label ?? t("agenda.responsibility"))
      : t("agenda.responsibility");

    setIsRemovingAssignment(true);
    try {
      if (pendingRemoval.kind === "responsibility") {
        const affected = responsibility
          ? groupAssignees(responsibility.assignees, label, isReachable)
          : [];
        await agenda.removeResponsibility(event.id, pendingRemoval.respId);
        setPendingRemoval(null);
        if (notify && affected.length > 0) {
          await notifications.notifyRemoval(affected).catch(() => undefined);
        }
      } else {
        const affected = groupAssignees(pendingRemoval.removed, label, isReachable);
        await agenda.updateResponsibilityAssignees(
          event.id,
          pendingRemoval.respId,
          pendingRemoval.next,
        );
        setPendingRemoval(null);
        if (notify && affected.length > 0) {
          await notifications.notifyRemoval(affected).catch(() => undefined);
        }
      }
    } finally {
      setIsRemovingAssignment(false);
    }
  };

  const handleConfirmDelete = async (notify: boolean) => {
    if (!pendingDeleteEvent) return;
    const snapshot = pendingDeleteEvent;
    const groups = collectEventMembers(snapshot, isReachable).map((memberId) => ({
      memberId,
      labels: [] as string[],
    }));

    await agenda.deleteEvent(snapshot.id);
    setPendingDeleteEvent(null);
    if (notify && groups.length > 0) {
      await notifications.notifyEventCancelled(snapshot, groups).catch(() => undefined);
    }
    navigate(eventsPath);
  };

  if (agenda.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-12">
        <Spinner size="lg" label={t("common.loading")} />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-12 text-center">
        <h2 className="text-title text-m3-text">{t("eventDetail.notFoundTitle")}</h2>
        <p className="max-w-md text-muted">{t("eventDetail.notFoundDesc")}</p>
        <Button
          variant="primary"
          icon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
          onClick={() => navigate(eventsPath)}
        >
          {t("eventDetail.backToEvents")}
        </Button>
      </div>
    );
  }

  const endTime = addMinutesToClock(event.time, event.durationMinutes);
  const timeRange = endTime
    ? t("serviceDetail.timeRange", { start: event.time, end: endTime })
    : event.time;

  const responsibilitiesLabel =
    responsibilities.length === 0
      ? t("eventDetail.overview.noResponsibilities")
      : t("eventDetail.overview.assigned", {
          assigned: assignedCount,
          total: responsibilities.length,
        });

  return (
    <div className="relative flex h-full flex-1 flex-col overflow-hidden bg-m3-bg">
      <header className="shrink-0 border-b border-m3-border bg-m3-card">
        <div className="flex flex-wrap items-start gap-x-3 gap-y-2 px-3 py-2.5 sm:px-4">
          <button
            type="button"
            onClick={() => navigate(eventsPath)}
            aria-label={t("eventDetail.backToEvents")}
            title={t("eventDetail.backToEvents")}
            className="mt-0.5 shrink-0 cursor-pointer rounded-md p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  EVENT_COLOR_CLASSES[event.color ?? "blue"] ?? "bg-blue-500"
                }`}
              />
              <h1 className="min-w-0 truncate text-title text-m3-text">{event.title}</h1>
              <Badge variant={linkedService ? "accent" : "neutral"}>
                {linkedService
                  ? t("eventDetail.overview.linkedBadge")
                  : t("eventDetail.overview.standaloneBadge")}
              </Badge>
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption">
              <span>{formatLongDate(event.date, t)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{timeRange}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {t("agenda.minutes", { minutes: event.durationMinutes })}
              </span>
              <span aria-hidden="true">·</span>
              <span>{event.type}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => printEvent(event, agenda.categories)}
              icon={<Printer className="h-3.5 w-3.5 text-m3-primary" aria-hidden="true" />}
              title={t("print.buttons.printEventTitle")}
            >
              <span className="hidden sm:inline">{t("print.buttons.printEvent")}</span>
            </Button>

            {canDeleteEvent && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPendingDeleteEvent(event)}
                icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                className="text-m3-danger hover:bg-m3-danger/10 hover:text-m3-danger"
              >
                <span className="hidden sm:inline">{t("eventDetail.deleteEvent")}</span>
              </Button>
            )}
          </div>
        </div>

        <Tabs
          items={[
            {
              id: "overview",
              label: t("eventDetail.tabs.overview"),
              icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />,
            },
            {
              id: "details",
              label: t("eventDetail.tabs.details"),
              icon: <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />,
            },
            {
              id: "responsibilities",
              label: t("eventDetail.tabs.responsibilities"),
              icon: <Users className="h-3.5 w-3.5" aria-hidden="true" />,
            },
          ]}
          value={tab}
          onChange={(next) => setTab(next as EventTab)}
          aria-label={t("eventDetail.tabsLabel")}
          className="px-2 sm:px-3"
        />
      </header>

      {tab === "overview" && (
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto grid w-full max-w-6xl items-start gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:p-8">
            <div className="space-y-5">
              <Surface padding="md">
                <div className="flex flex-wrap items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-m3-primary/10 text-m3-primary">
                    <CalendarDays className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-label">{t("eventDetail.overview.when")}</p>
                    <p className="mt-1 text-title text-m3-text">{formatLongDate(event.date, t)}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {timeRange}
                      </span>
                      <span className="tabular-nums">
                        {t("agenda.minutes", { minutes: event.durationMinutes })}
                      </span>
                      <span>{event.type}</span>
                    </p>
                  </div>
                </div>
              </Surface>

              <Surface padding="md">
                <div className="flex items-start gap-3">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-m3-secondary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-label">{t("eventDetail.overview.where")}</p>
                    <p className="mt-1 text-sm font-medium text-m3-text">
                      {event.location || t("eventDetail.overview.noLocation")}
                    </p>
                  </div>
                </div>
              </Surface>

              <Surface padding="md">
                <div className="flex items-start gap-3">
                  <FileText
                    className="mt-0.5 h-4 w-4 shrink-0 text-m3-secondary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-label">{t("eventDetail.overview.description")}</p>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-m3-text">
                      {event.notes || t("eventDetail.overview.noDescription")}
                    </p>
                  </div>
                </div>
              </Surface>

              <Surface padding="md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
                    <p className="text-label">{t("agenda.responsibilities")}</p>
                  </div>
                  <Badge variant={responsibilities.length === 0 ? "neutral" : "accent"}>
                    {responsibilitiesLabel}
                  </Badge>
                </div>

                {responsibilities.length === 0 ? (
                  <p className="mt-3 text-sm text-muted">
                    {t("eventDetail.overview.noResponsibilities")}
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-m3-border/60">
                    {responsibilities.map((responsibility) => (
                      <li
                        key={responsibility.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <span className="min-w-0 truncate text-sm font-medium text-m3-text">
                          {categoriesById[responsibility.definitionId]?.label ??
                            t("agenda.responsibility")}
                        </span>
                        <AvatarStack assignees={responsibility.assignees} max={4} />
                      </li>
                    ))}
                  </ul>
                )}

                {assigneeList.length > 0 && (
                  <div className="mt-3 border-t border-m3-border pt-3">
                    <p className="text-caption">{t("eventDetail.overview.people")}</p>
                    <div className="mt-2">
                      <AvatarStack assignees={assigneeList} max={6} />
                    </div>
                  </div>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => setTab("responsibilities")}
                  icon={<Users className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  {t("eventDetail.overview.viewResponsibilities")}
                </Button>
              </Surface>
            </div>

            <aside className="space-y-4">
              <Surface padding="md">
                <div className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
                  <p className="text-label">{t("agenda.linkedService")}</p>
                </div>
                {linkedService ? (
                  <>
                    <p className="mt-2 truncate text-sm font-semibold text-m3-text">
                      {linkedService.name}
                    </p>
                    <p className="mt-1 text-caption tabular-nums">
                      {formatLongDate(linkedService.date, t)} ·{" "}
                      {formatClockDuration(timing.totalSeconds)}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => navigate(`${slugPrefix}/services/${linkedService.id}`)}
                      icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      {t("agenda.openService")}
                    </Button>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-muted">
                    {t("eventDetail.overview.standaloneDesc")}
                  </p>
                )}
              </Surface>

              {notifications.canNotify && (
                <Surface padding="md">
                  <p className="flex items-center gap-1.5 text-label">
                    <Bell className="h-3.5 w-3.5 text-m3-secondary" aria-hidden="true" />
                    {t("agenda.notifications")}
                  </p>

                  <div className="mt-3 space-y-3">
                    <div>
                      <p className="text-xs font-semibold text-m3-text">
                        {t("agenda.notify.assignSection")}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-m3-secondary">
                        {notifications.unnotifiedCount > 0
                          ? tc("agenda.notify.pending", notifications.unnotifiedCount)
                          : t("agenda.notify.allNotified")}
                      </p>
                      <Button
                        variant="primary"
                        size="sm"
                        className="mt-2 w-full"
                        disabled={notifications.unnotifiedCount === 0 || notifications.isNotifying}
                        isLoading={notifications.isNotifying}
                        onClick={() => void notifications.notifyAssignments()}
                        icon={<Bell className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        {t("agenda.notify.assignBtn")}
                      </Button>
                    </div>

                    <div className="border-t border-m3-border/40 pt-3">
                      <p className="text-xs font-semibold text-m3-text">
                        {t("agenda.notify.updateSection")}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-m3-secondary">
                        {notifications.pendingDate && notifications.pendingLocation
                          ? t("agenda.notify.bothHint")
                          : notifications.pendingDate
                            ? t("agenda.notify.datePending")
                            : notifications.pendingLocation
                              ? t("agenda.notify.locationPending")
                              : t("agenda.notify.noPendingChanges")}
                      </p>
                      {(notifications.pendingDate || notifications.pendingLocation) && (
                        <Button
                          variant="primary"
                          size="sm"
                          className="mt-2 w-full"
                          disabled={notifications.isNotifying}
                          isLoading={notifications.isNotifying}
                          onClick={() => void notifications.notifyUpdate()}
                          icon={<Send className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          {notifications.pendingDate && notifications.pendingLocation
                            ? t("agenda.notify.bothBtn")
                            : notifications.pendingDate
                              ? t("agenda.notify.dateBtn")
                              : t("agenda.notify.locationBtn")}
                        </Button>
                      )}
                    </div>
                  </div>
                </Surface>
              )}
            </aside>
          </div>
        </div>
      )}

      {tab === "details" && (
        <ServiceEventPanel
          event={event}
          linkedService={linkedService}
          timing={timing}
          canEditEvent={canUpdateEvent}
          canCreateEvent={canCreateEvent}
          onSave={handleSaveEvent}
          onOpenService={
            linkedService ? () => navigate(`${slugPrefix}/services/${linkedService.id}`) : undefined
          }
          onOpenResponsibilities={() => setTab("responsibilities")}
        />
      )}

      {tab === "responsibilities" && (
        <ServiceResponsibilitiesPanel
          event={event}
          categories={categoriesById}
          canUpdate={canUpdateEvent}
          canCreateEvent={canCreateEvent}
          isCreating={false}
          serviceName={linkedService?.name ?? event.title}
          planDurationLabel={
            linkedService
              ? t("serviceDetail.planSummary", {
                  count: linkedService.elements?.length ?? 0,
                  duration: formatClockDuration(timing.totalSeconds),
                })
              : t("agenda.minutes", { minutes: event.durationMinutes })
          }
          context="event"
          linkedServiceName={linkedService?.name ?? null}
          manualSuggestions={agenda.manualAssignees}
          unavailableMemberIds={agenda.getUnavailableMemberIds(event.date)}
          onCreateEvent={async () => undefined}
          onAddResponsibility={async (categoryId, assignees) => {
            await agenda.addResponsibility(event.id, categoryId, assignees);
          }}
          suggestAssignments={(definitionId) => agenda.suggestAssignments(event.id, definitionId)}
          onConfirmSuggestion={async (definitionId, memberIds, strategy, ruleId) => {
            await agenda.addResponsibility(
              event.id,
              definitionId,
              memberIds.map((memberId) => ({ type: "member", memberId })),
              { source: `auto:${strategy}`, status: "pending", ruleId },
            );
          }}
          onStatusChange={(responsibilityId, status) =>
            agenda.setResponsibilityStatus(event.id, responsibilityId, status)
          }
          getAssignmentConflicts={(definitionId, memberIds) =>
            agenda.getAssignmentConflicts(event.id, definitionId, memberIds)
          }
          onEditAssignees={(responsibilityId) => setEditingAssigneesFor(responsibilityId)}
          onRemoveResponsibility={(responsibilityId) =>
            setPendingRemoval({ kind: "responsibility", respId: responsibilityId })
          }
          onOpenEvents={() => navigate(eventsPath)}
          onOpenEventTab={() => setTab("details")}
          onOpenService={
            linkedService ? () => navigate(`${slugPrefix}/services/${linkedService.id}`) : undefined
          }
        />
      )}

      {editingAssigneesResponsibility && event && (
        <EditAssigneesModal
          isOpen={Boolean(editingAssigneesFor)}
          onClose={() => setEditingAssigneesFor(null)}
          definitionId={editingAssigneesResponsibility.definitionId}
          categoryLabel={categoriesById[editingAssigneesResponsibility.definitionId]?.label ?? ""}
          exclusiveConflictLabels={(definitionId, memberIds) =>
            resolveExclusiveConflictLabels(
              agenda.getAssignmentConflicts(event.id, definitionId, memberIds),
              categoriesById,
              t("agenda.responsibility"),
            )
          }
          eligibleMemberIds={getEligibleResponsibilityMemberIds(
            categoriesById[editingAssigneesResponsibility.definitionId] ?? {
              memberIds: [],
              teamIds: [],
            },
            organization,
            teams,
          )}
          assignees={editingAssigneesResponsibility.assignees}
          manualSuggestions={agenda.manualAssignees}
          onSubmit={async (assignees) => {
            const previous = editingAssigneesResponsibility.assignees;
            const removed = previous.filter(
              (item) => !assignees.some((next) => assigneeKey(next) === assigneeKey(item)),
            );
            if (removed.length > 0) {
              setEditingAssigneesFor(null);
              setPendingRemoval({
                kind: "assignees",
                respId: editingAssigneesResponsibility.id,
                next: assignees,
                removed,
              });
              return;
            }
            await agenda.updateResponsibilityAssignees(
              event.id,
              editingAssigneesResponsibility.id,
              assignees,
            );
            setEditingAssigneesFor(null);
          }}
        />
      )}

      {pendingRemoval && removalInfo && (
        <RemoveAssignmentModal
          isOpen
          onClose={() => setPendingRemoval(null)}
          title={removalInfo.title}
          summary={removalInfo.summary}
          affectedCount={removalInfo.count}
          isBusy={isRemovingAssignment}
          onConfirm={handleConfirmRemoval}
        />
      )}

      {pendingDeleteEvent && (
        <DeleteEventModal
          isOpen
          onClose={() => setPendingDeleteEvent(null)}
          eventTitle={pendingDeleteEvent.title}
          affectedCount={deleteAffectedCount}
          canNotify={notifications.canNotify}
          isBusy={agenda.isDeleting || notifications.isNotifying}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
};

export default EventDetailPage;
