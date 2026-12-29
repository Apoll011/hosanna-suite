// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { getEventStart } from "../helpers";
import { resolveWeekStartsOn } from "../utils/locale";

import type { Dispatch, ReactNode, SetStateAction } from "react";
import type {
  AgendaEvent,
  EventCreateRequest,
  IUser,
  ResponsibilityCategory,
  Service,
} from "../interfaces";
import type { TBadgeVariant, TCalendarView, TVisibleHours, TWorkingHours } from "../types";

export interface CalendarProviderProps {
  children: React.ReactNode;
  users?: IUser[];
  events?: AgendaEvent[];
  categories?: ResponsibilityCategory[];
  services?: Service[];
  workingHours?: TWorkingHours | null;
  visibleHours?: TVisibleHours;
  initialDate?: Date;
  initialEventId?: string | null;
  view?: TCalendarView;
  defaultView?: TCalendarView;
  /** View to switch to when an event is selected. Null keeps the current view. */
  eventSelectionView?: TCalendarView | null;
  locale?: string;
  weekStartsOn?: number;
  onViewChange?: (view: TCalendarView) => void;
  onDateChange?: (date: Date) => void;
  onEventCreate?: (event: AgendaEvent) => void;
  onEventUpdate?: (event: AgendaEvent) => void;
  onEventDelete?: (event: AgendaEvent) => void;
  onEventSelect?: (event: AgendaEvent | null) => void;
  onAddResponsibility?: (eventId: string) => void;
  onEditAssignees?: (eventId: string, respId: string) => void;
  onRemoveResponsibility?: (eventId: string, respId: string) => void;
  onNotifyAssignments?: () => void;
  canNotify?: boolean;
  unnotifiedCount?: number;
  isNotifying?: boolean;
  onPrintEvent?: (event: AgendaEvent) => void;
  onOpenService?: (serviceId: string) => void;
  onOpenEvent?: (event: AgendaEvent) => void;
  onRequestCreateEvent?: (request?: EventCreateRequest) => void;
  onRequestEditEvent?: (event: AgendaEvent) => void;
  editingEventId?: string | null;
  renderEventEditor?: (event: AgendaEvent) => ReactNode;
  canCreate?: boolean;
  canUpdate?: boolean;
  canDelete?: boolean;
}

interface ICalendarContext {
  view: TCalendarView;
  setView: (view: TCalendarView) => void;
  locale?: string;
  weekStartsOn: number;
  selectedDate: Date;
  setSelectedDate: (date: Date | undefined) => void;
  selectedUserId: IUser["id"] | "all";
  setSelectedUserId: (userId: IUser["id"] | "all") => void;
  selectedEventId: string | null;
  setSelectedEventId: (id: string | null) => void;
  selectedEvent: AgendaEvent | null;
  selectEvent: (event: AgendaEvent | null) => void;
  badgeVariant: TBadgeVariant;
  setBadgeVariant: (variant: TBadgeVariant) => void;
  users: IUser[];
  categories: ResponsibilityCategory[];
  services: Service[];
  workingHours?: TWorkingHours | null;
  setWorkingHours: Dispatch<SetStateAction<TWorkingHours | null | undefined>>;
  visibleHours: TVisibleHours;
  setVisibleHours: Dispatch<SetStateAction<TVisibleHours>>;
  events: AgendaEvent[];
  setLocalEvents: Dispatch<SetStateAction<AgendaEvent[]>>;
  createEvent: (event: AgendaEvent) => void;
  updateEvent: (event: AgendaEvent) => void;
  deleteEvent?: (event: AgendaEvent) => void;
  addResponsibility?: (eventId: string) => void;
  editAssignees?: (eventId: string, respId: string) => void;
  removeResponsibility?: (eventId: string, respId: string) => void;
  notifyAssignments?: () => void;
  canNotify: boolean;
  unnotifiedCount: number;
  isNotifying: boolean;
  printEvent?: (event: AgendaEvent) => void;
  onOpenService?: (serviceId: string) => void;
  onOpenEvent?: (event: AgendaEvent) => void;
  onRequestCreateEvent?: (request?: EventCreateRequest) => void;
  onRequestEditEvent?: (event: AgendaEvent) => void;
  editingEventId?: string | null;
  renderEventEditor?: (event: AgendaEvent) => ReactNode;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

const CalendarContext = createContext({} as ICalendarContext);

const DEFAULT_VISIBLE_HOURS: TVisibleHours = { from: 7, to: 22 };

export function CalendarProvider({
  children,
  users = [],
  events = [],
  categories = [],
  services = [],
  workingHours: initialWorkingHours = null,
  visibleHours: initialVisibleHours = DEFAULT_VISIBLE_HOURS,
  initialDate,
  initialEventId = null,
  view: controlledView,
  defaultView,
  eventSelectionView = "day",
  locale,
  weekStartsOn: weekStartsOnProp,
  onViewChange,
  onDateChange,
  onEventCreate,
  onEventUpdate,
  onEventDelete,
  onEventSelect,
  onAddResponsibility,
  onEditAssignees,
  onRemoveResponsibility,
  onNotifyAssignments,
  canNotify = false,
  unnotifiedCount = 0,
  isNotifying = false,
  onPrintEvent,
  onOpenService,
  onOpenEvent,
  onRequestCreateEvent,
  onRequestEditEvent,
  editingEventId,
  renderEventEditor,
  canCreate = true,
  canUpdate = true,
  canDelete = true,
}: CalendarProviderProps) {
  const weekStartsOn = resolveWeekStartsOn(locale, weekStartsOnProp);
  const [badgeVariant, setBadgeVariant] = useState<TBadgeVariant>("colored");
  const [visibleHours, setVisibleHours] = useState<TVisibleHours>(initialVisibleHours);
  const [workingHours, setWorkingHours] = useState<TWorkingHours | null | undefined>(
    initialWorkingHours,
  );

  const [uncontrolledView, setUncontrolledView] = useState<TCalendarView>(defaultView ?? "month");
  const view = controlledView ?? uncontrolledView;
  const setView = (nextView: TCalendarView) => {
    if (controlledView === undefined) setUncontrolledView(nextView);
    onViewChange?.(nextView);
  };

  const [selectedDate, setSelectedDateState] = useState(initialDate ?? new Date());
  const [selectedUserId, setSelectedUserId] = useState<IUser["id"] | "all">("all");
  const [selectedEventId, setSelectedEventIdState] = useState<string | null>(initialEventId);
  const [localEvents, setLocalEvents] = useState<AgendaEvent[]>(events);

  const allEvents = events.length > 0 ? events : localEvents;

  const selectedEvent = useMemo(() => {
    if (!selectedEventId) return null;
    return allEvents.find((e) => e.id === selectedEventId) ?? null;
  }, [allEvents, selectedEventId]);

  const setSelectedDate = (date: Date | undefined) => {
    if (!date) return;
    setSelectedDateState(date);
    onDateChange?.(date);
  };

  const setSelectedEventId = (id: string | null) => {
    setSelectedEventIdState(id);
    const found = id ? (allEvents.find((e) => e.id === id) ?? null) : null;
    onEventSelect?.(found);
  };

  const selectEvent = (event: AgendaEvent | null) => {
    if (!event) {
      setSelectedEventId(null);
      return;
    }
    const eventDate = getEventStart(event);
    setSelectedDate(eventDate);
    setSelectedEventId(event.id);
    if (eventSelectionView !== null) setView(eventSelectionView);
  };

  const createEvent = (event: AgendaEvent) => {
    onEventCreate?.(event);
    setLocalEvents((prev) => [...prev, event]);
  };

  const updateEvent = (event: AgendaEvent) => {
    onEventUpdate?.(event);
    setLocalEvents((prev) => prev.map((current) => (current.id === event.id ? event : current)));
  };

  const deleteEvent = (event: AgendaEvent) => {
    onEventDelete?.(event);
    setLocalEvents((prev) => prev.filter((current) => current.id !== event.id));
    if (selectedEventId === event.id) {
      setSelectedEventId(null);
    }
  };

  return (
    <CalendarContext.Provider
      value={{
        view,
        setView,
        locale,
        weekStartsOn,
        selectedDate,
        setSelectedDate,
        selectedUserId,
        setSelectedUserId,
        selectedEventId,
        setSelectedEventId,
        selectedEvent,
        selectEvent,
        badgeVariant,
        setBadgeVariant,
        users,
        categories,
        services,
        workingHours,
        setWorkingHours,
        visibleHours,
        setVisibleHours,
        events: allEvents,
        setLocalEvents,
        createEvent,
        updateEvent,
        deleteEvent: onEventDelete ? deleteEvent : undefined,
        addResponsibility: onAddResponsibility,
        editAssignees: onEditAssignees,
        removeResponsibility: onRemoveResponsibility,
        notifyAssignments: onNotifyAssignments,
        canNotify,
        unnotifiedCount,
        isNotifying,
        printEvent: onPrintEvent,
        onOpenService,
        onOpenEvent,
        onRequestCreateEvent,
        onRequestEditEvent,
        editingEventId,
        renderEventEditor,
        canCreate,
        canUpdate,
        canDelete,
      }}
    >
      {children}
    </CalendarContext.Provider>
  );
}

export function useCalendar() {
  const context = useContext(CalendarContext);
  if (!context) throw new Error("useCalendar must be used within a CalendarProvider");
  return context;
}
