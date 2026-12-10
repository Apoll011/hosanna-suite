// SPDX-License-Identifier: AGPL-3.0-only
import { useAuth } from "@/src/contexts/AuthContext";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { useI18n } from "@/src/lib/i18n";
import { type EventCreateRequest } from "@hosanna/calendar";
import { usePrint } from "@hosanna/print";
import {
  Badge,
  BatchActionFloatingBar,
  Button,
  ConfirmDialog,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSurface,
  EmptyState,
  MarqueeSelectionBox,
  SpringDropdown,
  Surface,
  Tabs,
  useCan,
  useMarqueeSelection,
  usePermissionValue,
} from "@hosanna/ui";
import { collectEventMembers } from "@hosanna/workspace-data";
import type { AgendaEvent, ResponsibilityCategory } from "@hosanna/workspace-data/types";
import {
  useAgenda,
  useAgendaNotifications,
  useOrgSettings,
  useServices,
} from "@hosanna/workspace-data/react";
import {
  AlertTriangle,
  Calendar,
  CalendarPlus,
  CalendarRange,
  CheckSquare,
  Clock,
  Edit3,
  ExternalLink,
  FilterX,
  MapPin,
  Printer,
  Trash2,
  Users,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { DeleteEventModal } from "../../components/agenda/DeleteEventModal";
import { EventEditorPanel, type EventEditorMode } from "../../components/agenda/EventEditorPanel";
import { EventQuickCreate } from "../../components/agenda/EventQuickCreate";
import {
  eventToDraft,
  type EventDraft,
  type EventDraftDefaults,
} from "../../components/agenda/eventFormModel";
import { todayKey, toDateKey } from "../../utils/serviceListModel";
import {
  getDefaultEventTypes,
  resolveDefaultEventType,
  resolveEventTypes,
} from "../../lib/eventTypes";
import {
  buildEventListEntries,
  filterEventEntries,
  getEventTypes,
  groupEventEntries,
  summarizeEventEntries,
  type EventListEntry,
  type EventPeriod,
  type EventRange,
  type EventScope,
  type EventTypeFilter,
} from "../../utils/eventListModel";
import { EventListItem } from "./EventListItem";

type PlanningOutletContext = {
  searchQuery?: string;
  setSearchQuery?: (value: string) => void;
};

interface EventsPageProps {
  searchQuery?: string;
}

function formatClock(time: string, locale?: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

export const EventsPage: React.FC<EventsPageProps> = ({ searchQuery: externalSearchQuery }) => {
  const { navigate } = useAppNavigate();
  const { t, tc, locale, language } = useI18n();
  const { organization } = useAuth();
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const context = (useOutletContext<PlanningOutletContext>() || {}) as PlanningOutletContext;
  const searchQuery =
    externalSearchQuery !== undefined ? externalSearchQuery : (context.searchQuery ?? "");
  const setSearchQuery = context.setSearchQuery;

  const agenda = useAgenda();
  const { settings: organizationSettings } = useOrgSettings();
  const { servicesQuery, updateService } = useServices(true);
  const { printEvent, printEvents } = usePrint();
  const { granted: canCreateEvent } = useCan("agenda.create");
  const { granted: canUpdateEvent } = useCan("agenda.update");
  const { granted: canDeleteEvent } = useCan("agenda.delete");
  const { granted: canUpdateService } = useCan("service.update");
  const { value: emptyStateAction } = usePermissionValue(
    "agenda.create",
    t("eventsList.createFirst"),
    undefined,
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const periodParam = searchParams.get("period");
  const period: EventPeriod =
    periodParam === "past" || periodParam === "all" ? periodParam : "upcoming";
  const rangeParam = searchParams.get("range");
  const range: EventRange =
    rangeParam === "7" || rangeParam === "30" || rangeParam === "90" ? rangeParam : "any";
  const typeFilter: EventTypeFilter = searchParams.get("type") ?? "all";
  const scopeParam = searchParams.get("scope");
  const scope: EventScope =
    scopeParam === "linked" || scopeParam === "all" ? scopeParam : "standalone";

  const updateParams = useCallback(
    (patch: Record<string, string | null>) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(patch)) {
            if (value === null) next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const [quickCreate, setQuickCreate] = useState<{
    open: boolean;
    request: EventCreateRequest | null;
  }>({ open: false, request: null });
  const wantsCreate = searchParams.get("create") === "1" && canCreateEvent;
  const [previousWantsCreate, setPreviousWantsCreate] = useState(false);
  if (wantsCreate && !previousWantsCreate) {
    setPreviousWantsCreate(true);
    setQuickCreate({ open: true, request: { date: todayKey(new Date()) } });
  } else if (!wantsCreate && previousWantsCreate) {
    setPreviousWantsCreate(false);
  }

  useEffect(() => {
    if (!wantsCreate) return;
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete("create");
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams, wantsCreate]);

  const requestedEventId = searchParams.get("event");
  useEffect(() => {
    if (!requestedEventId) return;
    navigate(`${slugPrefix}/events/${requestedEventId}`, { replace: true });
  }, [navigate, requestedEventId, slugPrefix]);

  const [editTarget, setEditTarget] = useState<EventListEntry | null>(null);
  const [editor, setEditor] = useState<{
    open: boolean;
    session: number;
    mode: EventEditorMode;
    eventId: string | null;
    initial?: Partial<EventDraft>;
  }>({ open: false, session: 0, mode: "create", eventId: null });
  const [deleteTarget, setDeleteTarget] = useState<AgendaEvent | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; entry: EventListEntry } | null>(null);
  const [listMenu, setListMenu] = useState<{ x: number; y: number } | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);
  const [isBatchDeleteOpen, setIsBatchDeleteOpen] = useState(false);
  const listContainerRef = useRef<HTMLDivElement>(null);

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

  const isReachable = useCallback(
    (memberId: string) => reachableMemberIds.has(memberId),
    [reachableMemberIds],
  );

  const notifications = useAgendaNotifications({
    event: deleteTarget ?? editTarget?.event ?? undefined,
    store: agenda,
    definitionsById: categoriesById,
  });

  const allEntries = useMemo(
    () => buildEventListEntries(agenda.events, servicesQuery.data ?? [], now),
    [agenda.events, now, servicesQuery.data],
  );
  const scopeEntries = useMemo(
    () =>
      scope === "all"
        ? allEntries
        : allEntries.filter((entry) => (scope === "linked" ? entry.isLinked : !entry.isLinked)),
    [allEntries, scope],
  );
  const summary = useMemo(() => summarizeEventEntries(scopeEntries, now), [now, scopeEntries]);
  const eventTypes = useMemo(
    () =>
      resolveEventTypes(organizationSettings.agenda.eventTypes, getDefaultEventTypes(t), [
        ...getEventTypes(allEntries),
        ...agenda.events.map((event) => event.type),
        ...(organizationSettings.agenda.eventTypes === undefined
          ? [organizationSettings.services.defaultEventType]
          : []),
      ]),
    [
      agenda.events,
      allEntries,
      organizationSettings.agenda.eventTypes,
      organizationSettings.services.defaultEventType,
      t,
    ],
  );
  const defaultEventType = resolveDefaultEventType(
    organizationSettings.services.defaultEventType,
    eventTypes,
  );

  const filteredEntries = useMemo(
    () =>
      filterEventEntries(allEntries, {
        period,
        range,
        type: typeFilter,
        scope,
        search: searchQuery,
        now,
      }),
    [allEntries, now, period, range, scope, searchQuery, typeFilter],
  );
  const groups = useMemo(() => groupEventEntries(filteredEntries), [filteredEntries]);
  const orderedEventIds = useMemo(
    () => filteredEntries.map((entry) => entry.event.id),
    [filteredEntries],
  );
  const selectable = canUpdateEvent || canDeleteEvent;

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
    setLastClickedId(null);
  }, []);

  const { selectionBox, handleMouseDown } = useMarqueeSelection({
    containerRef: listContainerRef,
    enabled: selectable,
    selectedIds,
    onSelectionChange: setSelectedIds,
    onClearSelection: clearSelection,
  });

  useEffect(() => {
    if (!selectable) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
        event.preventDefault();
        setSelectedIds(new Set(orderedEventIds));
        setLastClickedId(null);
        return;
      }
      if (event.key === "Escape") {
        clearSelection();
        setListMenu(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [clearSelection, orderedEventIds, selectable]);

  const openListMenu = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("[data-item-id], button, a, input, [role='menu'], [role='dialog']")) return;
    event.preventDefault();
    setListMenu({ x: event.clientX, y: event.clientY });
  }, []);

  const entriesWithoutScopeFilter = useMemo(
    () =>
      filterEventEntries(allEntries, {
        period,
        range,
        type: typeFilter,
        scope: "all",
        search: searchQuery,
        now,
      }),
    [allEntries, now, period, range, searchQuery, typeFilter],
  );
  const hasHiddenLinkedMatches =
    scope === "standalone" && entriesWithoutScopeFilter.some((entry) => entry.isLinked);

  const selectedEntries = useMemo(
    () => filteredEntries.filter((entry) => selectedIds.has(entry.event.id)),
    [filteredEntries, selectedIds],
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    range !== "any" ||
    typeFilter !== "all" ||
    scope !== "standalone";

  const rangeOptions = useMemo(
    () => [
      { id: "any" as const, label: t("eventsList.rangeAny") },
      {
        id: "7" as const,
        label: t(period === "past" ? "eventsList.rangeLast" : "eventsList.rangeNext", {
          days: 7,
        }),
      },
      {
        id: "30" as const,
        label: t(period === "past" ? "eventsList.rangeLast" : "eventsList.rangeNext", {
          days: 30,
        }),
      },
      {
        id: "90" as const,
        label: t(period === "past" ? "eventsList.rangeLast" : "eventsList.rangeNext", {
          days: 90,
        }),
      },
    ],
    [period, t],
  );

  const typeOptions = useMemo(
    () => [
      { id: "all", label: t("eventsList.typeAll") },
      ...eventTypes.map((type) => ({ id: type, label: type })),
    ],
    [eventTypes, t],
  );

  const scopeOptions = useMemo(
    () => [
      { id: "standalone" as const, label: t("eventsList.scopeStandalone") },
      { id: "linked" as const, label: t("eventsList.scopeLinked") },
      { id: "all" as const, label: t("eventsList.scopeAll") },
    ],
    [t],
  );

  const clearFilters = useCallback(() => {
    updateParams({ range: null, type: null, scope: null });
    setSearchQuery?.("");
  }, [setSearchQuery, updateParams]);

  const openEvent = useCallback(
    (eventId: string) => navigate(`${slugPrefix}/events/${eventId}`),
    [navigate, slugPrefix],
  );

  const openService = useCallback(
    (serviceId: string) => navigate(`${slugPrefix}/services/${serviceId}`),
    [navigate, slugPrefix],
  );

  const handleItemClick = useCallback(
    (event: React.MouseEvent, entryId: string) => {
      if (!selectable) {
        openEvent(entryId);
        return;
      }
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        setSelectedIds((previous) => {
          const next = new Set(previous);
          if (next.has(entryId)) next.delete(entryId);
          else next.add(entryId);
          return next;
        });
        setLastClickedId(entryId);
        return;
      }
      if (event.shiftKey) {
        event.preventDefault();
        const anchor = lastClickedId ?? entryId;
        const anchorIndex = orderedEventIds.indexOf(anchor);
        const targetIndex = orderedEventIds.indexOf(entryId);
        if (anchorIndex !== -1 && targetIndex !== -1) {
          const start = Math.min(anchorIndex, targetIndex);
          const end = Math.max(anchorIndex, targetIndex);
          setSelectedIds(new Set(orderedEventIds.slice(start, end + 1)));
        } else {
          setSelectedIds(new Set([entryId]));
        }
        setLastClickedId(entryId);
        return;
      }
      openEvent(entryId);
    },
    [lastClickedId, openEvent, orderedEventIds, selectable],
  );

  const editorDefaults = useMemo<EventDraftDefaults>(
    () => ({
      type: defaultEventType,
      date: todayKey(new Date()),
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

  const openCreateEditor = useCallback((initial?: Partial<EventDraft>) => {
    setEditor((current) => ({
      open: true,
      session: current.session + 1,
      mode: "create",
      eventId: null,
      initial,
    }));
  }, []);

  const closeEditor = useCallback(() => {
    setEditor((current) => ({ ...current, open: false }));
  }, []);

  const openEditEditor = useCallback((entry: EventListEntry) => {
    setEditTarget(entry);
    setEditor((current) => ({
      open: true,
      session: current.session + 1,
      mode: "edit",
      eventId: entry.event.id,
      initial: eventToDraft(entry.event),
    }));
  }, []);

  const handleCreateFromDraft = async (draft: EventDraft) => {
    const id = await agenda.addEvent({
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
    closeQuickCreate();
    closeEditor();
    openEvent(id);
  };

  const handleEditSubmit = async (draft: EventDraft) => {
    if (!editTarget) return;
    const target = editTarget.event;
    const linkedService = editTarget.linkedService;

    await agenda.updateEvent(
      target.id,
      {
        title: draft.title.trim(),
        type: draft.type,
        date: draft.date,
        time: draft.time,
        durationMinutes: draft.durationMinutes,
        location: draft.location.trim() || null,
        notes: draft.notes.trim() || null,
        color: draft.color,
      },
      { silent: true },
    );

    if (linkedService && canUpdateService) {
      const nameChanged = draft.title.trim() !== linkedService.name;
      const dateChanged = draft.date !== toDateKey(linkedService.date);
      if (nameChanged || dateChanged) {
        await updateService(
          {
            id: linkedService.id,
            data: {
              name: nameChanged ? draft.title.trim() : linkedService.name,
              ...(dateChanged ? { date: draft.date } : {}),
              updatedAt: linkedService.updatedAt,
            },
          },
          { silent: true },
        );
      }
    }

    const changes: { date?: boolean; location?: boolean } = {};
    if (draft.date !== target.date || draft.time !== target.time) changes.date = true;
    if (draft.location.trim() !== (target.location ?? "").trim()) changes.location = true;
    if (changes.date || changes.location) notifications.markChanged(target.id, changes);

    setEditTarget(null);
    closeEditor();
  };

  const handleEditorSubmit = async (draft: EventDraft) => {
    if (editor.mode === "edit") await handleEditSubmit(draft);
    else await handleCreateFromDraft(draft);
  };

  const handleDeleteConfirm = async (notify: boolean) => {
    if (!deleteTarget) return;
    const snapshot = deleteTarget;
    const groups = collectEventMembers(snapshot, isReachable).map((memberId) => ({
      memberId,
      labels: [] as string[],
    }));

    await agenda.deleteEvent(snapshot.id);
    setSelectedIds((previous) => {
      const next = new Set(previous);
      next.delete(snapshot.id);
      return next;
    });
    setDeleteTarget(null);
    if (notify && groups.length > 0) {
      await notifications.notifyEventCancelled(snapshot, groups).catch(() => undefined);
    }
  };

  const handleBatchDelete = async () => {
    const ids = selectedEntries.map((entry) => entry.event.id);
    await Promise.all(ids.map((id) => agenda.deleteEvent(id)));
    clearSelection();
    setIsBatchDeleteOpen(false);
  };

  const handlePrintSelected = () => {
    if (selectedEntries.length === 0) return;
    printEvents(
      selectedEntries.map((entry) => entry.event),
      agenda.categories,
    );
  };

  const renderActiveFilters = () => {
    if (!hasActiveFilters) return null;
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (searchQuery.trim()) {
      chips.push({
        key: "search",
        label: `"${searchQuery.trim()}"`,
        onRemove: () => setSearchQuery?.(""),
      });
    }
    if (range !== "any") {
      const option = rangeOptions.find((item) => item.id === range);
      if (option) {
        chips.push({
          key: "range",
          label: option.label,
          onRemove: () => updateParams({ range: null }),
        });
      }
    }
    if (typeFilter !== "all") {
      const option = typeOptions.find((item) => item.id === typeFilter);
      chips.push({
        key: "type",
        label: option?.label ?? typeFilter,
        onRemove: () => updateParams({ type: null }),
      });
    }
    if (scope !== "standalone") {
      const option = scopeOptions.find((item) => item.id === scope);
      if (option) {
        chips.push({
          key: "scope",
          label: option.label,
          onRemove: () => updateParams({ scope: null }),
        });
      }
    }

    return (
      <div className="flex flex-wrap items-center gap-2" aria-label={t("eventsList.activeFilters")}>
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={chip.onRemove}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-m3-border bg-m3-card px-3 text-xs font-medium text-m3-text transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-m3-primary"
            aria-label={t("eventsList.removeFilter", { filter: chip.label })}
          >
            <span className="max-w-48 truncate">{chip.label}</span>
            <X className="h-3 w-3 shrink-0 text-m3-secondary" aria-hidden="true" />
          </button>
        ))}
        <button
          type="button"
          onClick={clearFilters}
          className="min-h-8 rounded-md px-2 text-xs font-semibold text-m3-primary hover:bg-m3-primary/10 focus-visible:outline-2 focus-visible:outline-m3-primary"
        >
          {t("eventsList.clearFilters")}
        </button>
      </div>
    );
  };

  const renderContent = () => {
    if (agenda.isLoading) {
      return (
        <div className="space-y-6" aria-busy="true" aria-label={t("eventsList.loading")}>
          {[0, 1].map((group) => (
            <div key={group} className="space-y-2">
              <div className="h-5 w-32 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
              <div className="divide-y divide-m3-border/60">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="flex items-start gap-3 px-1 py-3.5 sm:px-2">
                    <div className="h-14 w-11 shrink-0 animate-pulse rounded bg-m3-hover motion-reduce:animate-none sm:w-12" />
                    <div className="flex-1 space-y-2 pt-0.5">
                      <div className="h-4 w-1/2 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
                      <div className="h-3 w-2/3 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
                      <div className="h-3 w-1/3 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (agenda.isError) {
      return (
        <EmptyState
          className="my-0 min-h-0 flex-1"
          icon={<AlertTriangle className="h-8 w-8 text-m3-warning" />}
          title={t("eventsList.errorTitle")}
          description={t("eventsList.errorDesc")}
          actionLabel={t("eventsList.retry")}
          onAction={() => agenda.reload()}
        />
      );
    }

    if (allEntries.length === 0 && !hasActiveFilters) {
      return (
        <EmptyState
          className="my-0 min-h-0 flex-1"
          icon={<CalendarRange className="h-8 w-8" />}
          title={t("eventsList.noEventsTitle")}
          description={t("eventsList.noEventsDesc")}
          actionLabel={canCreateEvent ? emptyStateAction : undefined}
          onAction={
            canCreateEvent ? () => openQuickCreate({ date: todayKey(new Date()) }) : undefined
          }
        />
      );
    }

    if (filteredEntries.length === 0) {
      if (hasActiveFilters) {
        return (
          <EmptyState
            className="my-0 min-h-0 flex-1"
            icon={<CalendarRange className="h-8 w-8" />}
            title={t("eventsList.noMatchTitle")}
            description={t("eventsList.noMatchDesc")}
            actionLabel={t("eventsList.clearFilters")}
            onAction={clearFilters}
          />
        );
      }
      if (hasHiddenLinkedMatches) {
        return (
          <EmptyState
            className="my-0 min-h-0 flex-1"
            icon={<CalendarRange className="h-8 w-8" />}
            title={t("eventsList.noStandaloneTitle")}
            description={t("eventsList.noStandaloneDesc")}
            actionLabel={t("eventsList.showLinked")}
            onAction={() => updateParams({ scope: "linked" })}
          />
        );
      }
      if (period === "past") {
        return (
          <EmptyState
            className="my-0 min-h-0 flex-1"
            icon={<CalendarRange className="h-8 w-8" />}
            title={t("eventsList.noPastTitle")}
            description={t("eventsList.noPastDesc")}
          />
        );
      }
      return (
        <EmptyState
          className="my-0 min-h-0 flex-1"
          icon={<CalendarRange className="h-8 w-8" />}
          title={t("eventsList.noUpcomingTitle")}
          description={t("eventsList.noUpcomingDesc")}
          actionLabel={canCreateEvent ? t("eventsList.newEvent") : undefined}
          onAction={
            canCreateEvent ? () => openQuickCreate({ date: todayKey(new Date()) }) : undefined
          }
        />
      );
    }

    return (
      <div className="space-y-7 pb-24">
        {groups.map((group) => {
          const [year, month] = group.key.split("-").map(Number);
          const label = new Date(year, month - 1, 1).toLocaleDateString(locale, {
            month: "long",
            year: "numeric",
          });
          return (
            <section key={group.key} aria-labelledby={`event-month-${group.key}`}>
              <div className="sticky top-0 z-10 -mx-1 mb-2 flex items-baseline justify-between gap-3 bg-m3-bg px-1 py-2">
                <h2 id={`event-month-${group.key}`} className="text-title capitalize text-m3-text">
                  {label}
                </h2>
                <span className="text-caption tabular-nums">
                  {tc("eventsList.monthCount", group.entries.length)}
                </span>
              </div>
              <ul className="divide-y divide-m3-border/60">
                {group.entries.map((entry, index) => (
                  <EventListItem
                    key={entry.event.id}
                    entry={entry}
                    locale={locale}
                    selected={selectedIds.has(entry.event.id)}
                    isFirst={index === 0}
                    isLast={index === group.entries.length - 1}
                    onItemClick={(event) => handleItemClick(event, entry.event.id)}
                    onOpen={() => openEvent(entry.event.id)}
                    onOpenService={openService}
                    onOpenMenu={({ x, y }) => setMenu({ x, y, entry })}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    );
  };

  const next = summary.next;
  const nextDate = next
    ? new Date(`${next.dateKey}T00:00:00`).toLocaleDateString(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    : null;
  const nextTime = next?.endTime
    ? `${formatClock(next.event.time, locale)} – ${formatClock(next.endTime, locale)}`
    : next
      ? formatClock(next.event.time, locale)
      : null;

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden bg-m3-bg">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-m3-border/60 px-4 pb-2 pt-2 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              aria-label={t("eventsList.periodLabel")}
              items={[
                {
                  id: "upcoming",
                  label: t("eventsList.tabWithCount", {
                    label: t("eventsList.tabUpcoming"),
                    count: summary.upcomingCount,
                  }),
                },
                {
                  id: "past",
                  label: t("eventsList.tabWithCount", {
                    label: t("eventsList.tabPast"),
                    count: summary.pastCount,
                  }),
                },
                {
                  id: "all",
                  label: t("eventsList.tabAll"),
                },
              ]}
              value={period}
              onChange={(value) => updateParams({ period: value === "upcoming" ? null : value })}
              className="min-w-0"
            />

            <div className="flex flex-wrap items-center gap-2">
              <SpringDropdown<EventRange>
                mode="single"
                ariaLabel={t("eventsList.rangeLabel")}
                options={rangeOptions}
                selected={range}
                onChange={(value) => updateParams({ range: value === "any" ? null : value })}
                startAdornment={<Calendar className="h-3.5 w-3.5" />}
              />
              <SpringDropdown
                mode="single"
                ariaLabel={t("eventsList.typeLabel")}
                options={typeOptions}
                selected={typeFilter}
                onChange={(value) => updateParams({ type: value === "all" ? null : value })}
              />
              <SpringDropdown<EventScope>
                mode="single"
                ariaLabel={t("eventsList.scopeLabel")}
                options={scopeOptions}
                selected={scope}
                onChange={(value) => updateParams({ scope: value === "standalone" ? null : value })}
              />
              {canCreateEvent ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  icon={<CalendarPlus className="h-4 w-4" />}
                  onClick={(event) =>
                    openQuickCreate({ anchor: event.currentTarget, date: todayKey(new Date()) })
                  }
                >
                  {t("eventsList.newEvent")}
                </Button>
              ) : null}
            </div>
          </div>

          <div className="mt-2">{renderActiveFilters()}</div>
        </div>

        <div
          ref={listContainerRef}
          role="presentation"
          onMouseDown={handleMouseDown}
          onContextMenu={openListMenu}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4 sm:px-6 lg:px-8"
        >
          {scopeEntries.length > 0 ? (
            <Surface variant="default" padding="none" className="mb-6 overflow-hidden">
              <div className="flex flex-col lg:flex-row">
                <div className="min-w-0 flex-1 border-b border-m3-border/60 p-4 lg:border-b-0 lg:border-r">
                  <p className="text-label">{t("eventsList.nextEvent")}</p>
                  {next ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openEvent(next.event.id)}
                        className="mt-1 block max-w-full truncate rounded-sm text-left text-title text-m3-text hover:text-m3-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
                      >
                        {next.event.title}
                      </button>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-m3-secondary">
                        <span>{nextDate}</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {nextTime}
                        </span>
                        {next.event.location ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                            {next.event.location}
                          </span>
                        ) : null}
                        <Badge variant={next.isLinked ? "accent" : "neutral"}>
                          {next.isLinked
                            ? t("eventsList.linkedBadge")
                            : t("eventsList.standaloneBadge")}
                        </Badge>
                        {next.responsibilityCount > 0 ? (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              next.openResponsibilityCount > 0
                                ? "text-m3-warning"
                                : "text-m3-success"
                            }`}
                          >
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            {next.openResponsibilityCount > 0
                              ? t("eventsList.assignments", {
                                  filled: next.assignedResponsibilityCount,
                                  total: next.responsibilityCount,
                                })
                              : t("eventsList.assignmentsComplete")}
                          </span>
                        ) : null}
                      </div>
                    </>
                  ) : (
                    <p className="mt-1 text-body text-m3-secondary">
                      {t("eventsList.noUpcomingTitle")}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-3 divide-x divide-m3-border/60 lg:w-120">
                  <div className="px-3 py-3 sm:px-4">
                    <p className="text-caption">{t("eventsList.statsNext7")}</p>
                    <p className="mt-1 text-title tabular-nums">{summary.nextSevenDaysCount}</p>
                  </div>
                  <div className="px-3 py-3 sm:px-4">
                    <p className="text-caption">{t("eventsList.statsLinked")}</p>
                    <p className="mt-1 text-title tabular-nums">{summary.linkedCount}</p>
                  </div>
                  <div className="px-3 py-3 sm:px-4">
                    <p className="text-caption">{t("eventsList.statsOpenRoles")}</p>
                    <p className="mt-1 text-title tabular-nums">{summary.openRolesCount}</p>
                  </div>
                </div>
              </div>
            </Surface>
          ) : null}

          {renderContent()}
        </div>
      </div>

      <EventEditorPanel
        key={editor.session}
        isOpen={editor.open}
        mode={editor.mode}
        initial={editor.initial}
        defaults={editorDefaults}
        eventTypes={eventTypes}
        onSubmit={handleEditorSubmit}
        onClose={closeEditor}
        onDelete={
          editor.mode === "edit" && canDeleteEvent
            ? () => {
                const target = agenda.events.find((event) => event.id === editor.eventId);
                closeEditor();
                if (target) setDeleteTarget(target);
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

      <MarqueeSelectionBox box={selectionBox} />

      {listMenu ? (
        <ContextMenuSurface
          x={listMenu.x}
          y={listMenu.y}
          onClose={() => setListMenu(null)}
          ariaLabel={t("eventsList.listActions")}
        >
          {canCreateEvent ? (
            <ContextMenuItem
              onClick={() => {
                setListMenu(null);
                openQuickCreate({ date: todayKey(new Date()) });
              }}
            >
              <CalendarPlus className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("eventsList.newEvent")}
            </ContextMenuItem>
          ) : null}
          {canCreateEvent ? <ContextMenuSeparator /> : null}
          <ContextMenuItem
            disabled={!selectable || orderedEventIds.length === 0}
            onClick={() => {
              setSelectedIds(new Set(orderedEventIds));
              setLastClickedId(null);
              setListMenu(null);
            }}
          >
            <CheckSquare className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            {t("eventsList.selectAll")}
            <span className="ml-auto text-caption">Ctrl+A</span>
          </ContextMenuItem>
          {selectedIds.size > 0 ? (
            <ContextMenuItem
              onClick={() => {
                clearSelection();
                setListMenu(null);
              }}
            >
              <X className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("eventsList.clearSelection")}
            </ContextMenuItem>
          ) : null}
          {hasActiveFilters ? (
            <ContextMenuItem
              onClick={() => {
                clearFilters();
                setListMenu(null);
              }}
            >
              <FilterX className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("eventsList.clearFilters")}
            </ContextMenuItem>
          ) : null}
        </ContextMenuSurface>
      ) : null}

      {menu ? (
        <ContextMenuSurface
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          ariaLabel={t("eventsList.actionsFor", { name: menu.entry.event.title })}
        >
          <ContextMenuLabel>{menu.entry.event.title}</ContextMenuLabel>
          <ContextMenuItem
            onClick={() => {
              openEvent(menu.entry.event.id);
              setMenu(null);
            }}
          >
            <CalendarRange className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            {t("eventsList.open")}
          </ContextMenuItem>

          {canUpdateEvent ? (
            <ContextMenuItem
              onClick={() => {
                openEditEditor(menu.entry);
                setMenu(null);
              }}
            >
              <Edit3 className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("eventsList.edit")}
            </ContextMenuItem>
          ) : null}

          {menu.entry.linkedService ? (
            <ContextMenuItem
              onClick={() => {
                openService(menu.entry.linkedService!.id);
                setMenu(null);
              }}
            >
              <ExternalLink className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("eventsList.openLinkedService")}
            </ContextMenuItem>
          ) : null}

          <ContextMenuItem
            onClick={() => {
              printEvent(menu.entry.event, agenda.categories);
              setMenu(null);
            }}
          >
            <Printer className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            {t("print.buttons.printEvent")}
          </ContextMenuItem>

          {canDeleteEvent ? (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem
                onClick={() => {
                  setDeleteTarget(menu.entry.event);
                  setMenu(null);
                }}
                className="text-m3-danger hover:bg-m3-danger/10"
              >
                <Trash2 className="h-4 w-4 text-m3-danger" aria-hidden="true" />
                {t("eventsList.delete")}
              </ContextMenuItem>
            </>
          ) : null}
        </ContextMenuSurface>
      ) : null}

      <BatchActionFloatingBar
        selectedCount={selectedEntries.length}
        selectedLabel={tc("eventsList.selectedCount", selectedEntries.length)}
        onPrint={handlePrintSelected}
        onDelete={canDeleteEvent ? () => setIsBatchDeleteOpen(true) : undefined}
        onCancel={clearSelection}
        language={language}
      />

      <DeleteEventModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        eventTitle={deleteTarget?.title ?? ""}
        affectedCount={deleteTarget ? collectEventMembers(deleteTarget, isReachable).length : 0}
        canNotify={notifications.canNotify}
        isBusy={agenda.isDeleting || notifications.isNotifying}
        onConfirm={handleDeleteConfirm}
      />

      <ConfirmDialog
        isOpen={isBatchDeleteOpen}
        onClose={() => setIsBatchDeleteOpen(false)}
        onConfirm={handleBatchDelete}
        title={t("eventsList.deleteAllTitle", { count: selectedEntries.length })}
        message={t("eventsList.deleteAllMessage", { count: selectedEntries.length })}
        confirmText={t("eventsList.deleteAll")}
      />
    </div>
  );
};

export default EventsPage;
