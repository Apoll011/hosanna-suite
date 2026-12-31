/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Calendar, type EventCreateRequest, type IUser } from "@hosanna/calendar";
import "@hosanna/calendar/styles.css";
import { Spinner, useCan } from "@hosanna/ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { DeleteEventModal } from "@/src/components/agenda/DeleteEventModal";
import { AddResponsibilityModal, EditAssigneesModal } from "@/src/components/agenda/EventModals";
import { EventEditorPanel, type EventEditorMode } from "@/src/components/agenda/EventEditorPanel";
import { EventQuickCreate } from "@/src/components/agenda/EventQuickCreate";
import {
  eventToDraft,
  type EventDraft,
  type EventDraftDefaults,
} from "@/src/components/agenda/eventFormModel";
import { RemoveAssignmentModal } from "@/src/components/agenda/RemoveAssignmentModal";
import { useAuth } from "@/src/contexts/AuthContext";
import { usePrint } from "@hosanna/print";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import {
  useAgenda,
  useAgendaNotifications,
  useOrgSettings,
  useServices,
} from "@hosanna/workspace-data/react";
import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import { usePlanningSettings } from "@/src/hooks/usePersonalSettings";
import { toDateKey } from "@/src/utils/serviceListModel";
import { resolveExclusiveConflictLabels } from "@/src/lib/responsibilityConflicts";
import { getEligibleResponsibilityMemberIds } from "@/src/lib/responsibilityEligibility";
import {
  getDefaultEventTypes,
  resolveDefaultEventType,
  resolveEventTypes,
} from "@/src/lib/eventTypes";
import { assigneeKey, collectEventMembers, groupAssignees } from "@hosanna/workspace-data";
import type { AgendaEvent, Assignee, ResponsibilityCategory } from "@hosanna/workspace-data/types";

type PendingRemoval =
  | { kind: "responsibility"; eventId: string; respId: string }
  | {
      kind: "assignees";
      eventId: string;
      respId: string;
      next: Assignee[];
      removed: Assignee[];
    };

export function CalendarPage() {
  const { t, locale } = useI18n();
  const { organization, teams } = useAuth();
  const { navigate } = useAppNavigate();
  const { servicesQuery } = useServices();
  const { settings: organizationSettings } = useOrgSettings();
  const { settings: planningSettings, updateSetting } = usePlanningSettings();
  const [isPhone, setIsPhone] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 639px)").matches : false,
  );
  const [calendarView, setCalendarView] = useState(planningSettings.calendarView);
  const effectiveCalendarView =
    isPhone && ["day", "week", "year"].includes(calendarView) ? "agenda" : calendarView;
  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const update = () => setIsPhone(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const defaultEventTypes = getDefaultEventTypes(t);
  const store = useAgenda();
  const eventTypes = resolveEventTypes(organizationSettings.agenda.eventTypes, defaultEventTypes, [
    ...store.events.map((event) => event.type),
    ...(organizationSettings.agenda.eventTypes === undefined
      ? [organizationSettings.services.defaultEventType]
      : []),
  ]);
  const defaultEventType = resolveDefaultEventType(
    organizationSettings.services.defaultEventType,
    eventTypes,
  );
  const { printEvent } = usePrint();
  const { granted: canCreateAgenda } = useCan("agenda.create");
  const { granted: canUpdateAgenda } = useCan("agenda.update");
  const { granted: canDeleteAgenda } = useCan("agenda.delete");
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedEventId = searchParams.get("event");
  const routeSelectionKey = requestedEventId ?? "";
  const [previousRouteSelectionKey, setPreviousRouteSelectionKey] = useState(routeSelectionKey);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(() => requestedEventId);
  if (routeSelectionKey !== previousRouteSelectionKey) {
    setPreviousRouteSelectionKey(routeSelectionKey);
    setSelectedEventId(requestedEventId);
  }
  const [quickCreate, setQuickCreate] = useState<{
    open: boolean;
    request: EventCreateRequest | null;
  }>({ open: false, request: null });
  const [editor, setEditor] = useState<{
    open: boolean;
    session: number;
    mode: EventEditorMode;
    eventId: string | null;
    initial?: Partial<EventDraft>;
  }>({ open: false, session: 0, mode: "create", eventId: null });
  const [isAddResponsibilityOpen, setIsAddResponsibilityOpen] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [editingAssigneesFor, setEditingAssigneesFor] = useState<string | null>(null);
  const [pendingDeleteEvent, setPendingDeleteEvent] = useState<AgendaEvent | null>(null);

  const selectedEvent = useMemo(
    () => store.events.find((ev) => ev.id === selectedEventId) ?? null,
    [store.events, selectedEventId],
  );

  const selectEvent = useCallback(
    (eventId: string | null) => {
      setSelectedEventId(eventId);
      if (searchParams.get("event") === eventId) return;
      setSearchParams((previous) => {
        if (previous.get("event") === eventId) return previous;
        const next = new URLSearchParams(previous);
        if (eventId) next.set("event", eventId);
        else next.delete("event");
        return next;
      });
    },
    [searchParams, setSearchParams],
  );

  const categoriesById = useMemo(() => {
    const map: Record<string, ResponsibilityCategory> = {};
    for (const c of store.categories) map[c.id] = c;
    return map;
  }, [store.categories]);

  const reachableMemberIds = useMemo(() => {
    const set = new Set<string>();
    for (const member of organization?.members ?? []) {
      if (member.userId) set.add(member.id);
    }
    return set;
  }, [organization?.members]);

  const isReachable = useCallback(
    (memberId: string) => reachableMemberIds.has(memberId),
    [reachableMemberIds],
  );

  const memberUsers: IUser[] = useMemo(() => {
    return (organization?.members ?? []).map((m) => ({
      id: m.id,
      name: m.user?.name || m.id,
      picturePath: m.user?.image ?? null,
      avatarUrl: m.user?.image ?? null,
    }));
  }, [organization?.members]);

  const notifications = useAgendaNotifications({
    event: selectedEvent ?? undefined,
    store,
    definitionsById: categoriesById,
  });

  const deleteAffectedCount = useMemo(
    () => (pendingDeleteEvent ? collectEventMembers(pendingDeleteEvent, isReachable).length : 0),
    [pendingDeleteEvent, isReachable],
  );

  const removalInfo = useMemo(() => {
    if (!pendingRemoval) return null;
    const target = store.events.find((e) => e.id === pendingRemoval.eventId);
    const responsibility = target?.responsibilities.find((r) => r.id === pendingRemoval.respId);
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
  }, [pendingRemoval, store.events, categoriesById, organization?.members, t]);

  const handleConfirmRemoval = async (notifyUser: boolean) => {
    if (!pendingRemoval || !removalInfo) return;
    const { eventId, respId } = pendingRemoval;
    const target = store.events.find((e) => e.id === eventId);
    const responsibility = target?.responsibilities.find((r) => r.id === respId);
    const label = responsibility
      ? (categoriesById[responsibility.definitionId]?.label ?? t("agenda.responsibility"))
      : t("agenda.responsibility");

    setIsRemoving(true);
    try {
      if (pendingRemoval.kind === "responsibility") {
        const affected = responsibility
          ? groupAssignees(responsibility.assignees, label, isReachable)
          : [];
        await store.removeResponsibility(eventId, respId);
        setPendingRemoval(null);
        if (notifyUser && affected.length > 0) {
          await notifications.notifyRemoval(affected).catch(() => undefined);
        }
      } else {
        const affected = groupAssignees(pendingRemoval.removed, label, isReachable);
        await store.updateResponsibilityAssignees(eventId, respId, pendingRemoval.next);
        setPendingRemoval(null);
        if (notifyUser && affected.length > 0) {
          await notifications.notifyRemoval(affected).catch(() => undefined);
        }
      }
    } finally {
      setIsRemoving(false);
    }
  };

  const handleConfirmDelete = async (notifyUsers: boolean) => {
    if (!pendingDeleteEvent) return;
    const snapshot = pendingDeleteEvent;
    const members = collectEventMembers(snapshot, isReachable);
    const groups = members.map((memberId) => ({
      memberId,
      labels: [] as string[],
    }));

    await store.deleteEvent(snapshot.id);
    selectEvent(null);
    setPendingDeleteEvent(null);
    if (notifyUsers && groups.length > 0) {
      await notifications.notifyEventCancelled(snapshot, groups).catch(() => undefined);
    }
  };

  const editingAssigneesResp = (() => {
    if (!editingAssigneesFor) return null;

    for (const ev of store.events) {
      const r = ev.responsibilities.find((x) => x.id === editingAssigneesFor);

      if (r) {
        return {
          eventId: ev.id,
          responsibility: r,
        };
      }
    }

    return null;
  })();

  const editorDefaults = useMemo<EventDraftDefaults>(
    () => ({
      type: defaultEventType,
      date: toDateKey(new Date()),
      time: organizationSettings.services.usualStartTime || "10:00",
      durationMinutes: 90,
    }),
    [defaultEventType, organizationSettings.services.usualStartTime],
  );

  const closeQuickCreate = useCallback(() => {
    setQuickCreate((current) => ({ open: false, request: current.request }));
  }, []);

  const openQuickCreate = useCallback((request: EventCreateRequest) => {
    setQuickCreate({ open: true, request });
  }, []);

  const closeEditor = useCallback(() => {
    setEditor((current) => ({ ...current, open: false }));
  }, []);

  const openCreateEditor = useCallback((initial?: Partial<EventDraft>) => {
    setEditor((current) => ({
      open: true,
      session: current.session + 1,
      mode: "create",
      eventId: null,
      initial,
    }));
  }, []);

  const openEditEditor = useCallback(
    (event: AgendaEvent) => {
      selectEvent(event.id);
      setEditor((current) => ({
        open: true,
        session: current.session + 1,
        mode: "edit",
        eventId: event.id,
        initial: eventToDraft(event),
      }));
    },
    [selectEvent],
  );

  const handleCreateFromDraft = async (draft: EventDraft) => {
    const id = await store.addEvent({
      title: draft.title.trim(),
      type: draft.type,
      date: draft.date,
      time: draft.time,
      durationMinutes: draft.durationMinutes,
      location: draft.location.trim() || null,
      notes: draft.notes.trim() || null,
      color: draft.color,
      linkedServiceId: null,
    });
    selectEvent(id);
    closeQuickCreate();
    closeEditor();
  };

  const handleEditorSubmit = async (draft: EventDraft) => {
    if (!editor.eventId) {
      await handleCreateFromDraft(draft);
      return;
    }

    const target = store.events.find((event) => event.id === editor.eventId);
    if (!target) return;

    await store.updateEvent(editor.eventId, {
      title: draft.title.trim(),
      type: draft.type,
      date: draft.date,
      time: draft.time,
      durationMinutes: draft.durationMinutes,
      location: draft.location.trim() || null,
      notes: draft.notes.trim() || null,
      color: draft.color,
    });

    const changes: { date?: boolean; location?: boolean } = {};
    if (draft.date !== target.date || draft.time !== target.time) changes.date = true;
    if (draft.location.trim() !== (target.location ?? "").trim()) changes.location = true;
    if (changes.date || changes.location) notifications.markChanged(target.id, changes);

    closeEditor();
  };

  const handleUpdateEvent = async (event: AgendaEvent) => {
    await store.updateEvent(event.id, event);
  };

  const handleDeleteEvent = (event: AgendaEvent) => {
    setPendingDeleteEvent(event);
  };

  const responsibilitiesForSelectedEvent = useMemo(
    () => (selectedEventId ? store.getResponsibilitiesForEvent(selectedEventId) : []),
    [store, selectedEventId],
  );

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden bg-m3-bg">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {store.isLoading ? (
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <Spinner label={t("common.loading")} />
          </div>
        ) : (
          <Calendar
            className="flex min-h-0 flex-1 flex-col overflow-hidden bg-m3-bg"
            fillAvailableSpace
            locale={locale}
            weekStartsOn={planningSettings.weekStartsOn}
            events={store.events}
            categories={store.categories}
            users={memberUsers}
            services={servicesQuery.data ?? []}
            view={effectiveCalendarView}
            onViewChange={(nextView) => {
              if (nextView !== calendarView) track("calendar_view_changed", { view: nextView });
              setCalendarView(nextView);
              updateSetting("calendarView", nextView);
            }}
            views={isPhone ? ["month", "agenda"] : undefined}
            eventSelectionView={isPhone ? "agenda" : "day"}
            workingHours={null}
            canCreate={canCreateAgenda}
            canUpdate={canUpdateAgenda}
            canDelete={canDeleteAgenda}
            onEventCreate={(ev) => store.addEvent(ev)}
            onEventUpdate={handleUpdateEvent}
            onEventDelete={handleDeleteEvent}
            onEventSelect={(ev) => selectEvent(ev?.id ?? null)}
            onOpenService={(serviceId) => navigate(`${slugPrefix}/services/${serviceId}`)}
            onOpenEvent={(event) => navigate(`${slugPrefix}/events/${event.id}`)}
            onRequestCreateEvent={(request) => openQuickCreate(request ?? {})}
            onRequestEditEvent={openEditEditor}
            editingEventId={editor.open && editor.mode === "edit" ? editor.eventId : null}
            renderEventEditor={(event) => (
              <EventEditorPanel
                key={editor.session}
                embedded
                isOpen={editor.open && editor.mode === "edit" && editor.eventId === event.id}
                mode="edit"
                initial={editor.initial}
                defaults={editorDefaults}
                eventTypes={eventTypes}
                onSubmit={handleEditorSubmit}
                onClose={closeEditor}
                onOpenEvent={
                  editor.eventId
                    ? () => navigate(`${slugPrefix}/events/${editor.eventId}?tab=details`)
                    : undefined
                }
                onDelete={
                  canDeleteAgenda
                    ? () => {
                        const target = store.events.find(
                          (candidate) => candidate.id === editor.eventId,
                        );
                        closeEditor();
                        if (target) setPendingDeleteEvent(target);
                      }
                    : undefined
                }
              />
            )}
            onAddResponsibility={(eventId) => {
              selectEvent(eventId);
              setIsAddResponsibilityOpen(true);
            }}
            onEditAssignees={(eventId, respId) => {
              selectEvent(eventId);
              setEditingAssigneesFor(respId);
            }}
            onRemoveResponsibility={(eventId, respId) => {
              setPendingRemoval({
                kind: "responsibility",
                eventId,
                respId,
              });
            }}
            onNotifyAssignments={notifications.notifyAssignments}
            canNotify={notifications.canNotify}
            unnotifiedCount={notifications.unnotifiedCount}
            isNotifying={notifications.isNotifying}
            onPrintEvent={(ev) => printEvent(ev as unknown as AgendaEvent, store.categories)}
          />
        )}
      </div>

      <EventEditorPanel
        key={editor.session}
        isOpen={editor.open && editor.mode === "create"}
        mode={editor.mode}
        initial={editor.initial}
        defaults={editorDefaults}
        eventTypes={eventTypes}
        onSubmit={handleEditorSubmit}
        onClose={closeEditor}
        onDelete={
          editor.mode === "edit" && canDeleteAgenda
            ? () => {
                const target = store.events.find((event) => event.id === editor.eventId);
                closeEditor();
                if (target) setPendingDeleteEvent(target);
              }
            : undefined
        }
      />

      <EventQuickCreate
        open={quickCreate.open}
        request={quickCreate.request}
        defaults={editorDefaults}
        onClose={closeQuickCreate}
        onCreate={handleCreateFromDraft}
        onExpand={(draft) => {
          closeQuickCreate();
          openCreateEditor(draft);
        }}
      />

      {selectedEvent && (
        <AddResponsibilityModal
          isOpen={isAddResponsibilityOpen}
          onClose={() => setIsAddResponsibilityOpen(false)}
          categories={store.categories}
          existingCategoryIds={responsibilitiesForSelectedEvent.map((r) => r.definitionId)}
          manualSuggestions={store.manualAssignees}
          exclusiveConflictLabels={(definitionId, memberIds) =>
            resolveExclusiveConflictLabels(
              store.getAssignmentConflicts(selectedEvent.id, definitionId, memberIds),
              categoriesById,
              t("agenda.responsibility"),
            )
          }
          onSubmit={async (categoryId, assignees) => {
            await store.addResponsibility(selectedEvent.id, categoryId, assignees);
            setIsAddResponsibilityOpen(false);
          }}
        />
      )}

      {editingAssigneesResp && (
        <EditAssigneesModal
          isOpen={!!editingAssigneesFor}
          onClose={() => setEditingAssigneesFor(null)}
          definitionId={editingAssigneesResp.responsibility.definitionId}
          categoryLabel={
            categoriesById[editingAssigneesResp.responsibility.definitionId]?.label ?? ""
          }
          exclusiveConflictLabels={(definitionId, memberIds) =>
            resolveExclusiveConflictLabels(
              store.getAssignmentConflicts(editingAssigneesResp.eventId, definitionId, memberIds),
              categoriesById,
              t("agenda.responsibility"),
            )
          }
          eligibleMemberIds={getEligibleResponsibilityMemberIds(
            categoriesById[editingAssigneesResp.responsibility.definitionId] ?? {
              memberIds: [],
              teamIds: [],
            },
            organization,
            teams,
          )}
          assignees={editingAssigneesResp.responsibility.assignees}
          manualSuggestions={store.manualAssignees}
          onSubmit={async (assignees) => {
            const previous = editingAssigneesResp.responsibility.assignees;
            const removed = previous.filter(
              (p) => !assignees.some((a) => assigneeKey(a) === assigneeKey(p)),
            );
            if (removed.length > 0) {
              setPendingRemoval({
                kind: "assignees",
                eventId: editingAssigneesResp.eventId,
                respId: editingAssigneesResp.responsibility.id,
                next: assignees,
                removed,
              });
              setEditingAssigneesFor(null);
              return;
            }
            await store.updateResponsibilityAssignees(
              editingAssigneesResp.eventId,
              editingAssigneesResp.responsibility.id,
              assignees,
            );
            setEditingAssigneesFor(null);
          }}
        />
      )}

      {pendingRemoval && removalInfo && (
        <RemoveAssignmentModal
          isOpen={!!pendingRemoval}
          onClose={() => setPendingRemoval(null)}
          onConfirm={handleConfirmRemoval}
          title={removalInfo.title}
          summary={removalInfo.summary}
          affectedCount={removalInfo.count}
          isBusy={isRemoving}
        />
      )}

      {pendingDeleteEvent && (
        <DeleteEventModal
          isOpen={!!pendingDeleteEvent}
          onClose={() => setPendingDeleteEvent(null)}
          onConfirm={handleConfirmDelete}
          eventTitle={pendingDeleteEvent.title}
          affectedCount={deleteAffectedCount}
          canNotify={notifications.canNotify}
        />
      )}
    </div>
  );
}
