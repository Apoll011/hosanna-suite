// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { isSameDay } from "date-fns";
import { useMemo } from "react";

import { CalendarProvider, useCalendar } from "../contexts/calendar-context";
import { getEventEnd, getEventStart } from "../helpers";
import { calendarWeekDays } from "../utils/locale";
import { CalendarAgendaView } from "./agenda-view/calendar-agenda-view";
import { DndProviderWrapper } from "./dnd/dnd-provider";
import { CalendarHeader } from "./header/calendar-header";
import { CalendarMonthView } from "./month-view/calendar-month-view";
import { CalendarDayView } from "./week-and-day-view/calendar-day-view";
import { CalendarWeekView } from "./week-and-day-view/calendar-week-view";
import { CalendarYearView } from "./year-view/calendar-year-view";

import type {
  AgendaEvent,
  EventCreateRequest,
  IUser,
  ResponsibilityCategory,
  Service,
} from "../interfaces";
import type { ReactNode } from "react";
import type { TCalendarView, TVisibleHours, TWorkingHours } from "../types";

export interface CalendarProps {
  events?: AgendaEvent[];
  users?: IUser[];
  categories?: ResponsibilityCategory[];
  services?: Service[];
  workingHours?: TWorkingHours | null;
  visibleHours?: TVisibleHours;
  view?: TCalendarView;
  defaultView?: TCalendarView;
  views?: TCalendarView[];
  initialDate?: Date;
  initialEventId?: string | null;
  eventSelectionView?: TCalendarView | null;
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
  className?: string;
  toolbarTitle?: string;
  fillAvailableSpace?: boolean;
  locale?: string;
  weekStartsOn?: number;
}

export function Calendar({
  events = [],
  users = [],
  categories = [],
  services = [],
  workingHours = null,
  visibleHours,
  view,
  defaultView = "month",
  views,
  initialDate,
  initialEventId,
  eventSelectionView,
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
  className,
  toolbarTitle,
  fillAvailableSpace = false,
  locale,
  weekStartsOn,
}: CalendarProps) {
  return (
    <CalendarProvider
      users={users}
      events={events}
      categories={categories}
      services={services}
      workingHours={workingHours}
      visibleHours={visibleHours}
      initialDate={initialDate}
      initialEventId={initialEventId}
      eventSelectionView={eventSelectionView}
      view={view}
      defaultView={defaultView}
      locale={locale}
      weekStartsOn={weekStartsOn}
      onViewChange={onViewChange}
      onDateChange={onDateChange}
      onEventCreate={onEventCreate}
      onEventUpdate={onEventUpdate}
      onEventDelete={onEventDelete}
      onEventSelect={onEventSelect}
      onAddResponsibility={onAddResponsibility}
      onEditAssignees={onEditAssignees}
      onRemoveResponsibility={onRemoveResponsibility}
      onNotifyAssignments={onNotifyAssignments}
      canNotify={canNotify}
      unnotifiedCount={unnotifiedCount}
      isNotifying={isNotifying}
      onPrintEvent={onPrintEvent}
      onOpenService={onOpenService}
      onOpenEvent={onOpenEvent}
      onRequestCreateEvent={onRequestCreateEvent}
      onRequestEditEvent={onRequestEditEvent}
      editingEventId={editingEventId}
      renderEventEditor={renderEventEditor}
      canCreate={canCreate}
      canUpdate={canUpdate}
      canDelete={canDelete}
    >
      <CalendarContent
        className={className}
        toolbarTitle={toolbarTitle}
        fillAvailableSpace={fillAvailableSpace}
        locale={locale}
        views={views}
      />
    </CalendarProvider>
  );
}

function CalendarContent({
  className,
  toolbarTitle,
  fillAvailableSpace = false,
  locale,
  views,
}: {
  className?: string;
  toolbarTitle?: string;
  fillAvailableSpace?: boolean;
  locale?: string;
  views?: TCalendarView[];
}) {
  const { view, setView, selectedDate, selectedUserId, events, setSelectedDate, weekStartsOn } =
    useCalendar();
  const canOpenDayView = !views || views.includes("day");

  const userEvents = useMemo(() => {
    return events.filter((event) => {
      if (selectedUserId === "all") return true;
      return (
        event.user?.id === selectedUserId ||
        (event.responsibilities?.some((r) =>
          r.assignees.some(
            (assignee) => assignee.type === "member" && assignee.memberId === selectedUserId,
          ),
        ) ??
          false)
      );
    });
  }, [events, selectedUserId]);

  const filteredEvents = useMemo(() => {
    return userEvents.filter((event) => {
      const start = getEventStart(event);
      const end = getEventEnd(event);

      if (view === "year") {
        return (
          start <= new Date(selectedDate.getFullYear(), 11, 31, 23, 59, 59) &&
          end >= new Date(selectedDate.getFullYear(), 0, 1)
        );
      }
      if (view === "month" || view === "agenda") {
        return (
          start <=
            new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0, 23, 59, 59) &&
          end >= new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
        );
      }
      if (view === "week") {
        const weekDays = calendarWeekDays(selectedDate, locale, weekStartsOn);
        const weekStart = weekDays[0]!;
        const weekEnd = new Date(weekDays[6]!);
        weekEnd.setHours(23, 59, 59, 999);
        return start <= weekEnd && end >= weekStart;
      }
      const dayStart = new Date(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        selectedDate.getDate(),
      );
      const dayEnd = new Date(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        selectedDate.getDate(),
        23,
        59,
        59,
      );
      return start <= dayEnd && end >= dayStart;
    });
  }, [userEvents, selectedDate, view, locale, weekStartsOn]);

  const singleDayEvents = filteredEvents.filter((event) =>
    isSameDay(getEventStart(event), getEventEnd(event)),
  );
  const multiDayEvents = filteredEvents.filter(
    (event) => !isSameDay(getEventStart(event), getEventEnd(event)),
  );
  const eventStartDates = filteredEvents.map((event) => ({ ...event, endDate: event.startDate }));

  return (
    <div
      className={
        className ?? "overflow-hidden rounded-lg border border-m3-border bg-m3-card w-full"
      }
    >
      <CalendarHeader
        view={view}
        events={filteredEvents}
        toolbarTitle={toolbarTitle}
        fillAvailableSpace={fillAvailableSpace}
        locale={locale}
        views={views}
        onViewChange={setView}
      />
      <DndProviderWrapper>
        <div
          className={
            fillAvailableSpace ? "flex min-h-0 flex-1 flex-col overflow-hidden" : undefined
          }
        >
          {view === "day" && (
            <CalendarDayView
              singleDayEvents={singleDayEvents}
              multiDayEvents={multiDayEvents}
              sideCalendarEvents={userEvents}
              fillAvailableSpace={fillAvailableSpace}
            />
          )}
          {view === "month" && (
            <CalendarMonthView
              singleDayEvents={singleDayEvents}
              multiDayEvents={multiDayEvents}
              fillAvailableSpace={fillAvailableSpace}
              onDateClick={(date) => {
                setSelectedDate(date);
                if (canOpenDayView) setView("day");
              }}
            />
          )}
          {view === "week" && (
            <CalendarWeekView
              singleDayEvents={singleDayEvents}
              multiDayEvents={multiDayEvents}
              fillAvailableSpace={fillAvailableSpace}
            />
          )}
          {view === "year" && (
            <CalendarYearView
              allEvents={eventStartDates}
              fillAvailableSpace={fillAvailableSpace}
              onDateClick={(date) => {
                setSelectedDate(date);
                if (canOpenDayView) setView("day");
              }}
              onMonthClick={(date) => {
                setSelectedDate(date);
                setView("month");
              }}
            />
          )}
          {view === "agenda" && (
            <CalendarAgendaView
              singleDayEvents={singleDayEvents}
              multiDayEvents={multiDayEvents}
              fillAvailableSpace={fillAvailableSpace}
            />
          )}
        </div>
      </DndProviderWrapper>
    </div>
  );
}
