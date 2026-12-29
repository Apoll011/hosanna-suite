// SPDX-License-Identifier: AGPL-3.0-only
import { areIntervalsOverlapping, format, isSameDay, parseISO } from "date-fns";
import { usePresence } from "@hosanna/ui";
import {
  Bell,
  Calendar as CalendarIcon,
  Clock,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  MapPin,
  MoreVertical,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  Pencil,
  Plus,
  Printer,
  Tag,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { calendarT, calendarTc, calendarDateLocale } from "../../utils/locale";
import { useEffect, useState } from "react";

import { useCalendar } from "../../contexts/calendar-context";

import { Button } from "../../ui/button";
import { ScrollArea } from "../../ui/scroll-area";
import { SideMonthCalendar } from "./side-month-calendar";

import { COLOR_MAP, ICON_MAP } from "../../utils/icon-map";
import { AvatarStack } from "../common/avatar-stack";
import { EventFormModal } from "../dialogs/event-form-modal";
import { serviceTotalMinutes } from "../dialogs/service-link-field";
import { DroppableTimeBlock } from "../dnd/droppable-time-block";
import { CalendarTimeline } from "./calendar-time-line";
import { DayViewMultiDayEventsRow } from "./day-view-multi-day-events-row";
import { EventBlock } from "./event-block";

import {
  getEventBlockStyle,
  getEventColor,
  getEventEnd,
  getEventStart,
  getVisibleHours,
  groupEvents,
  isWorkingHour,
} from "../../helpers";
import { cn } from "../../lib/cn";

import type {
  AgendaEvent,
  EventFormValue,
  ResponsibilityColor,
  ResponsibilityIconKey,
} from "../../interfaces";

interface IProps {
  singleDayEvents: AgendaEvent[];
  multiDayEvents: AgendaEvent[];
  sideCalendarEvents?: AgendaEvent[];
  fillAvailableSpace?: boolean;
}

const COLOR_CLASSES: Record<string, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  yellow: "bg-amber-400",
  purple: "bg-purple-500",
  orange: "bg-orange-500",
  gray: "bg-neutral-500",
};

export function CalendarDayView({
  singleDayEvents,
  multiDayEvents,
  sideCalendarEvents,
  fillAvailableSpace = false,
}: IProps) {
  const {
    selectedDate,
    locale,
    weekStartsOn,
    setSelectedDate,
    visibleHours,
    workingHours,
    setSelectedEventId,
    selectedEvent,
    categories,
    users,
    services,
    onOpenService,
    onOpenEvent,
    onRequestCreateEvent,
    onRequestEditEvent,
    editingEventId,
    renderEventEditor,
    createEvent,
    updateEvent,
    deleteEvent,
    addResponsibility,
    editAssignees,
    removeResponsibility,
    notifyAssignments,
    canNotify,
    unnotifiedCount,
    isNotifying,
    printEvent,
    canCreate,
    canUpdate,
    canDelete,
  } = useCalendar();
  const t = calendarT(locale);
  const tc = calendarTc(locale);
  const dateLocale = calendarDateLocale(locale);

  const [, setCurrentTime] = useState(new Date());
  const [isLeftPanelCollapsed, setIsLeftPanelCollapsed] = useState(false);
  const [isNewEventOpen, setIsNewEventOpen] = useState(false);
  const [isEditEventOpen, setIsEditEventOpen] = useState(false);
  const [modalInitial, setModalInitial] = useState<Partial<EventFormValue>>({});
  const [openRespMenuId, setOpenRespMenuId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!openRespMenuId) return;

    const dismiss = (event: PointerEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === "Escape") setOpenRespMenuId(null);
        return;
      }
      const target = event.target;
      if (target instanceof Element && target.closest("[data-responsibility-menu]")) return;
      setOpenRespMenuId(null);
    };

    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismiss);
    };
  }, [openRespMenuId]);

  const { hours, earliestEventHour, latestEventHour } = getVisibleHours(
    visibleHours,
    singleDayEvents,
  );

  const dayEvents = singleDayEvents.filter((event) =>
    isSameDay(getEventStart(event), selectedDate),
  );
  const groupedEvents = groupEvents(dayEvents);

  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const usersById = new Map(users.map((user) => [user.id, user]));

  const liveSelectedEvent =
    selectedEvent && isSameDay(getEventStart(selectedEvent), selectedDate) ? selectedEvent : null;
  const detailsPresent = Boolean(liveSelectedEvent);
  const detailsMounted = usePresence(detailsPresent, 320);
  const [pinnedEvent, setPinnedEvent] = useState<AgendaEvent | null>(null);
  const [detailsVisible, setDetailsVisible] = useState(false);
  const currentSelectedEvent = liveSelectedEvent ?? pinnedEvent;
  const isEditingSelectedEvent = Boolean(
    liveSelectedEvent && editingEventId === liveSelectedEvent.id && renderEventEditor,
  );

  useEffect(() => {
    if (liveSelectedEvent) setPinnedEvent(liveSelectedEvent);
  }, [liveSelectedEvent]);

  useEffect(() => {
    if (!detailsPresent) {
      setDetailsVisible(false);
      return;
    }
    const frame = requestAnimationFrame(() => setDetailsVisible(true));
    return () => cancelAnimationFrame(frame);
  }, [detailsPresent]);

  const linkedService =
    currentSelectedEvent?.linkedServiceId && services
      ? (services.find((s) => s.id === currentSelectedEvent.linkedServiceId) ?? null)
      : null;

  const selectedResponsibilities = currentSelectedEvent?.responsibilities ?? [];

  const handleOpenCreateModal = (time?: string, anchor?: HTMLElement | null) => {
    if (!canCreate) return;
    const dateStr = format(selectedDate, "yyyy-MM-dd");
    if (onRequestCreateEvent) {
      onRequestCreateEvent({ date: dateStr, time: time ?? "10:00", anchor });
    } else {
      setModalInitial({ date: dateStr, time: time ?? "10:00" });
      setIsNewEventOpen(true);
    }
  };

  const handleOpenEditModal = (event: AgendaEvent) => {
    if (onRequestEditEvent) {
      onRequestEditEvent(event);
    } else {
      setModalInitial({
        title: event.title,
        type: event.type,
        date: event.date,
        time: event.time,
        durationMinutes: event.durationMinutes,
        location: event.location ?? "",
        notes: event.notes ?? "",
        color: (event.color as any) ?? "blue",
        linkedServiceId: event.linkedServiceId ?? null,
      });
      setIsEditEventOpen(true);
    }
  };

  return (
    <div
      className={
        fillAvailableSpace
          ? "relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-m3-card lg:flex-row"
          : "relative flex h-[calc(100vh-210px)] min-h-[620px] w-full flex-col overflow-hidden bg-m3-card lg:flex-row"
      }
    >
      {/* ================= Left Panel: Mini Calendar & Day Events List ================= */}
      <div
        className={cn(
          "relative h-full shrink-0 overflow-hidden border-r border-m3-border bg-m3-card transition-[width] duration-300 ease-in-out motion-reduce:transition-none",
          isLeftPanelCollapsed ? "w-14" : "w-full lg:w-72",
        )}
      >
        {/* Collapsed Left Rail: never collapses fully */}
        <div
          aria-hidden={!isLeftPanelCollapsed}
          inert={!isLeftPanelCollapsed}
          className={cn(
            "absolute inset-y-0 left-0 z-10 flex w-14 select-none flex-col items-center overflow-hidden bg-m3-sidebar/30 py-3 transition-opacity duration-200",
            isLeftPanelCollapsed ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        >
          <button
            type="button"
            onClick={() => setIsLeftPanelCollapsed(false)}
            className="p-2 rounded-lg text-m3-secondary hover:text-m3-primary hover:bg-m3-hover cursor-pointer transition-colors"
            title={t("calendar.expandPanel")}
            aria-label={t("calendar.expandPanel")}
          >
            <PanelLeftOpen className="size-4" />
          </button>

          {/* Date badge */}
          <button
            type="button"
            aria-label={t("calendar.expandForDate", {
              date: format(selectedDate, "MMMM d", { locale: dateLocale }),
            })}
            onClick={() => setIsLeftPanelCollapsed(false)}
            className="mt-4 flex flex-col items-center cursor-pointer hover:opacity-80 transition-opacity"
            title={t("calendar.clickToExpand")}
          >
            <span className="text-[10px] font-bold text-m3-secondary uppercase tracking-wider">
              {format(selectedDate, "MMM", { locale: dateLocale })}
            </span>
            <span className="text-sm font-extrabold text-m3-primary mt-0.5">
              {format(selectedDate, "d")}
            </span>
          </button>

          {/* Event count dot */}
          {dayEvents.length > 0 && (
            <button
              type="button"
              aria-label={t("calendar.eventsScheduledExpand", { count: dayEvents.length })}
              className="mt-3 size-5 rounded-full bg-m3-primary/15 text-m3-primary text-[10px] font-bold flex items-center justify-center cursor-pointer"
              onClick={() => setIsLeftPanelCollapsed(false)}
              title={t("calendar.eventsScheduled", { count: dayEvents.length })}
            >
              {dayEvents.length}
            </button>
          )}
        </div>

        {/* Expanded Left Panel (~280px width: 75% of previous 384px) */}
        <div
          aria-hidden={isLeftPanelCollapsed}
          inert={isLeftPanelCollapsed}
          className={cn(
            "flex h-full w-full flex-col bg-m3-card transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none lg:w-72",
            isLeftPanelCollapsed
              ? "pointer-events-none -translate-x-2 opacity-0"
              : "translate-x-0 opacity-100",
          )}
        >
          {/* Top header with collapse icon */}
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-m3-border shrink-0 bg-m3-sidebar/20">
            <span className="text-xs font-bold text-m3-text flex items-center gap-1.5">
              <CalendarIcon className="size-3.5 text-m3-primary" />
              {t("calendar.title")}
            </span>
            <button
              type="button"
              onClick={() => setIsLeftPanelCollapsed(true)}
              className="p-1 rounded-md text-m3-secondary hover:text-m3-text hover:bg-m3-hover cursor-pointer transition-colors"
              title={t("calendar.collapseSidebar")}
              aria-label={t("calendar.collapseSidebar")}
            >
              <PanelLeftClose className="size-4" />
            </button>
          </div>

          {/* Mini Month Calendar */}
          <div className="p-3 shrink-0 border-b border-m3-border">
            <SideMonthCalendar
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              events={sideCalendarEvents ?? singleDayEvents}
              locale={locale}
              weekStartsOn={weekStartsOn}
            />
          </div>

          {/* Day Events List */}
          <div className="flex-1 min-h-0 p-3 overflow-y-auto space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-m3-secondary uppercase tracking-wider">
                {t("calendar.eventsForDate", {
                  date: format(selectedDate, "d MMM", { locale: dateLocale }),
                })}
              </h4>
              <span className="text-[11px] font-bold text-m3-primary bg-m3-sidebar rounded-full px-2 py-0.5">
                {dayEvents.length}
              </span>
            </div>

            {dayEvents.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <p className="text-xs text-m3-secondary italic">{t("calendar.emptyDay")}</p>
                {canCreate && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1 text-xs cursor-pointer h-7"
                    onClick={(event) => handleOpenCreateModal(undefined, event.currentTarget)}
                  >
                    <Plus className="size-3" />
                    {t("calendar.addEvent")}
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                {dayEvents.map((event) => {
                  const isSelected = liveSelectedEvent?.id === event.id;
                  const respCount = event.responsibilities?.length ?? 0;
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => setSelectedEventId(event.id)}
                      className={`w-full text-left rounded-lg p-2.5 border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? "bg-m3-primary/10 border-m3-primary/40 shadow-xs ring-1 ring-m3-primary/30"
                          : "border-m3-border hover:border-m3-primary/40 hover:bg-m3-hover"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-m3-text">
                          <span
                            className={`size-2 rounded-full shrink-0 ${
                              COLOR_CLASSES[getEventColor(event)] ?? "bg-blue-500"
                            }`}
                          />
                          <span className="text-m3-secondary font-medium">{event.time}</span>
                          <span className="truncate">{event.title}</span>
                        </div>
                        {event.type && (
                          <p className="text-[11px] text-m3-secondary mt-0.5 ml-3.5 truncate">
                            {event.type}
                          </p>
                        )}
                      </div>

                      {respCount > 0 && (
                        <div className="flex items-center gap-1 text-[11px] font-semibold text-m3-secondary shrink-0">
                          <Users className="size-3.5 text-m3-primary" />
                          <span>{respCount}</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ================= Center Panel: Timeline Grid ================= */}
      <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
        {/* Sticky Day Header */}
        <div className="shrink-0 bg-m3-card border-b z-20">
          <DayViewMultiDayEventsRow selectedDate={selectedDate} multiDayEvents={multiDayEvents} />

          <div className="flex items-center justify-between px-4 py-2.5">
            <div className="flex items-center flex-1 min-w-0">
              <div className="w-18 shrink-0"></div>
              <span className="flex-1 pl-4 text-left text-sm font-semibold text-m3-text">
                {format(selectedDate, "EEEE", { locale: dateLocale })},{" "}
                <span className="text-m3-secondary font-normal">
                  {format(selectedDate, "d MMMM yyyy", { locale: dateLocale })}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Timeline ScrollArea: Scrolls independently */}
        <ScrollArea className="flex-1 min-h-0 w-full" type="always">
          <div className="flex w-full min-w-full">
            {/* Hours column */}
            <div className="relative w-18 shrink-0">
              {hours.map((hour, index) => (
                <div key={hour} className="relative" style={{ height: "96px" }}>
                  <div className="absolute -top-3 right-2 flex h-6 items-center">
                    {index !== 0 && (
                      <span className="text-xs text-m3-secondary">
                        {format(new Date().setHours(hour, 0, 0, 0), "HH:mm")}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Day grid: Expands to full available width */}
            <div className="relative flex-1 min-w-0 border-l">
              <div className="relative w-full">
                {hours.map((hour, index) => {
                  const isDisabled = !isWorkingHour(selectedDate, hour, workingHours);

                  return (
                    <div
                      key={hour}
                      className={cn(
                        "relative w-full",
                        isDisabled &&
                          "bg-[repeating-linear-gradient(-60deg,var(--m3-border)_0_0.5px,transparent_0.5px_8px)]",
                      )}
                      style={{ height: "96px" }}
                    >
                      {index !== 0 && (
                        <div className="pointer-events-none absolute inset-x-0 top-0 border-b border-m3-border/40"></div>
                      )}

                      <DroppableTimeBlock date={selectedDate} hour={hour} minute={0}>
                        <button
                          type="button"
                          aria-label={`Create event at ${String(hour).padStart(2, "0")}:00`}
                          onClick={(event) =>
                            handleOpenCreateModal(
                              `${String(hour).padStart(2, "0")}:00`,
                              event.currentTarget,
                            )
                          }
                          className="absolute inset-0 cursor-pointer transition-colors hover:bg-m3-hover"
                        />
                      </DroppableTimeBlock>

                      <DroppableTimeBlock date={selectedDate} hour={hour} minute={15}>
                        <button
                          type="button"
                          aria-label={`Create event at ${String(hour).padStart(2, "0")}:15`}
                          onClick={(event) =>
                            handleOpenCreateModal(
                              `${String(hour).padStart(2, "0")}:15`,
                              event.currentTarget,
                            )
                          }
                          className="absolute inset-0 cursor-pointer transition-colors hover:bg-m3-hover"
                        />
                      </DroppableTimeBlock>

                      <div className="pointer-events-none absolute inset-x-0 top-1/2 border-b border-dashed border-m3-border/30"></div>

                      <DroppableTimeBlock date={selectedDate} hour={hour} minute={30}>
                        <button
                          type="button"
                          aria-label={`Create event at ${String(hour).padStart(2, "0")}:30`}
                          onClick={(event) =>
                            handleOpenCreateModal(
                              `${String(hour).padStart(2, "0")}:30`,
                              event.currentTarget,
                            )
                          }
                          className="absolute inset-0 cursor-pointer transition-colors hover:bg-m3-hover"
                        />
                      </DroppableTimeBlock>

                      <DroppableTimeBlock date={selectedDate} hour={hour} minute={45}>
                        <button
                          type="button"
                          aria-label={`Create event at ${String(hour).padStart(2, "0")}:45`}
                          onClick={(event) =>
                            handleOpenCreateModal(
                              `${String(hour).padStart(2, "0")}:45`,
                              event.currentTarget,
                            )
                          }
                          className="absolute inset-0 cursor-pointer transition-colors hover:bg-m3-hover"
                        />
                      </DroppableTimeBlock>
                    </div>
                  );
                })}

                {groupedEvents.map((group, groupIndex) =>
                  group.map((event) => {
                    let style = getEventBlockStyle(
                      event,
                      selectedDate,
                      groupIndex,
                      groupedEvents.length,
                      {
                        from: earliestEventHour,
                        to: latestEventHour,
                      },
                    );
                    const hasOverlap = groupedEvents.some(
                      (otherGroup, otherIndex) =>
                        otherIndex !== groupIndex &&
                        otherGroup.some((otherEvent) =>
                          areIntervalsOverlapping(
                            { start: getEventStart(event), end: getEventEnd(event) },
                            { start: getEventStart(otherEvent), end: getEventEnd(otherEvent) },
                          ),
                        ),
                    );

                    if (!hasOverlap) style = { ...style, width: "100%", left: "0%" };

                    return (
                      <div key={event.id} className="absolute p-1" style={style}>
                        <EventBlock event={event} />
                      </div>
                    );
                  }),
                )}
              </div>

              <CalendarTimeline
                firstVisibleHour={earliestEventHour}
                lastVisibleHour={latestEventHour}
              />
            </div>
          </div>
        </ScrollArea>
      </div>

      {/* ================= Right Panel: Event Details Card (appears when event is selected) ================= */}
      {detailsMounted && currentSelectedEvent && (
        <aside
          aria-hidden={!detailsPresent}
          inert={!detailsPresent}
          className={cn(
            "flex h-full shrink-0 flex-col overflow-hidden border-l bg-m3-card transition-[width,opacity,transform] duration-300 ease-in-out motion-reduce:transition-none",
            detailsVisible
              ? "w-full translate-x-0 border-m3-border opacity-100 lg:w-84 xl:w-96"
              : "pointer-events-none w-0 translate-x-4 border-l-transparent opacity-0",
          )}
        >
          {isEditingSelectedEvent && renderEventEditor && liveSelectedEvent ? (
            <div className="flex h-full min-h-0 w-full flex-col overflow-hidden lg:w-84 xl:w-96">
              {renderEventEditor(liveSelectedEvent)}
            </div>
          ) : (
            <div className="flex h-full w-full flex-col divide-y lg:w-84 xl:w-96">
              {/* Header */}
              <div className="p-4 border-b flex items-start justify-between gap-2 shrink-0 bg-m3-sidebar/10">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`size-2.5 rounded-full shrink-0 ${
                        COLOR_CLASSES[getEventColor(currentSelectedEvent)] ?? "bg-blue-500"
                      }`}
                    />
                    <h3 className="font-semibold text-base text-m3-text truncate">
                      {currentSelectedEvent.title}
                    </h3>
                  </div>
                  {currentSelectedEvent.type && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-m3-sidebar text-m3-secondary mt-1">
                      <Tag className="size-3" />
                      {currentSelectedEvent.type}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onOpenEvent && (
                    <button
                      type="button"
                      onClick={() => onOpenEvent(currentSelectedEvent)}
                      className="p-1 rounded-md text-m3-secondary hover:text-m3-primary hover:bg-m3-hover cursor-pointer"
                      title={t("calendar.openEvent")}
                      aria-label={t("calendar.openEvent")}
                    >
                      <ExternalLink className="size-4" />
                    </button>
                  )}

                  {printEvent && (
                    <button
                      type="button"
                      onClick={() => printEvent(currentSelectedEvent)}
                      className="p-1 rounded-md text-m3-secondary hover:text-m3-text hover:bg-m3-hover cursor-pointer"
                      title={t("calendar.printEvent")}
                    >
                      <Printer className="size-4" />
                    </button>
                  )}

                  {canUpdate && (
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(currentSelectedEvent)}
                      className="p-1 rounded-md text-m3-secondary hover:text-m3-primary hover:bg-m3-hover cursor-pointer"
                      title={t("agenda.editEvent")}
                    >
                      <Pencil className="size-4" />
                    </button>
                  )}

                  {canDelete && deleteEvent && (
                    <button
                      type="button"
                      onClick={() => deleteEvent(currentSelectedEvent)}
                      className="p-1 rounded-md text-m3-secondary hover:text-red-600 hover:bg-m3-hover cursor-pointer"
                      title={t("agenda.deleteEvent")}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedEventId(null)}
                    className="p-1 rounded-md text-m3-secondary hover:text-m3-text hover:bg-m3-hover cursor-pointer ml-1"
                    title={t("calendar.closeDetails")}
                    aria-label={t("calendar.closeDetails")}
                  >
                    <PanelRightClose className="size-4" />
                  </button>
                </div>
              </div>

              {/* Details Content (Scrollable) */}
              <div className="flex-1 min-h-0 p-4 overflow-y-auto space-y-4">
                {/* Time & Duration */}
                <div className="flex items-center gap-2 text-xs text-m3-secondary">
                  <Clock className="size-4 shrink-0 text-m3-primary" />
                  <span>
                    {currentSelectedEvent.time ||
                      format(getEventStart(currentSelectedEvent), "HH:mm")}
                    {currentSelectedEvent.durationMinutes
                      ? ` (${t("agenda.minutes", { minutes: currentSelectedEvent.durationMinutes })})`
                      : ""}
                  </span>
                </div>

                {/* Location */}
                {currentSelectedEvent.location && (
                  <div className="flex items-center gap-2 text-xs text-m3-secondary">
                    <MapPin className="size-4 shrink-0 text-m3-primary" />
                    <span className="truncate">{currentSelectedEvent.location}</span>
                  </div>
                )}

                {/* Linked Service */}
                {linkedService && (
                  <div className="border-t pt-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-m3-secondary">
                      <Link2 className="size-3.5 text-m3-primary" />
                      <span>{t("agenda.linkedService")}</span>
                    </div>
                    <div className="bg-m3-sidebar/50 rounded-xl p-3 border border-m3-border/60">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-m3-text truncate min-w-0">
                          {linkedService.name}
                        </span>
                        {onOpenService && (
                          <button
                            type="button"
                            onClick={() => onOpenService(linkedService.id)}
                            className="text-m3-primary hover:text-m3-primary/80 flex items-center gap-1 text-xs font-semibold cursor-pointer shrink-0"
                            title={t("agenda.openService")}
                          >
                            <span>{t("agenda.openService")}</span>
                            <ExternalLink className="size-3" />
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-m3-secondary mt-1">
                        {format(parseISO(linkedService.date.slice(0, 10)), "P", {
                          locale: dateLocale,
                        })}
                        {linkedService.elements?.length
                          ? ` · ${t("agenda.minutes", {
                              minutes: serviceTotalMinutes(linkedService),
                            })}`
                          : ""}
                      </p>
                    </div>
                  </div>
                )}

                {/* Notes */}
                {currentSelectedEvent.notes && (
                  <div className="flex items-start gap-2 text-xs text-m3-secondary bg-m3-sidebar/50 p-2.5 rounded-lg border border-m3-border/40">
                    <FileText className="size-4 shrink-0 text-m3-primary mt-0.5" />
                    <p className="whitespace-pre-line text-m3-text/90 leading-relaxed">
                      {currentSelectedEvent.notes}
                    </p>
                  </div>
                )}

                {/* Responsibilities Section */}
                <div className="space-y-2.5 pt-3 border-t">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-m3-text">
                      <Users className="size-4 text-m3-primary" />
                      <span>{t("agenda.responsibilities")}</span>
                      <span className="rounded-full bg-m3-sidebar px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-m3-secondary">
                        {selectedResponsibilities.length}
                      </span>
                    </div>

                    {canUpdate && addResponsibility && (
                      <button
                        type="button"
                        onClick={() => addResponsibility(currentSelectedEvent.id)}
                        title={t("agenda.addResponsibility")}
                        aria-label={t("agenda.addResponsibility")}
                        className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-m3-border bg-m3-card text-m3-secondary transition-colors hover:border-m3-primary/40 hover:bg-m3-primary/10 hover:text-m3-primary cursor-pointer"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    )}
                  </div>

                  {canNotify && notifyAssignments && unnotifiedCount > 0 && (
                    <div className="rounded-xl border border-m3-primary/25 bg-m3-primary/5 p-3">
                      <div className="flex items-start gap-2">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-m3-primary/10 text-m3-primary">
                          <Bell className="size-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-m3-text">
                            {tc("agenda.notify.pending", unnotifiedCount)}
                          </p>
                          <p className="mt-0.5 text-[10px] leading-snug text-m3-secondary">
                            {t("agenda.notify.assignHint")}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        className="mt-2.5 h-8 w-full"
                        disabled={isNotifying}
                        onClick={notifyAssignments}
                      >
                        {isNotifying ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Bell className="size-3.5" />
                        )}
                        {t("agenda.notify.assignBtn")}
                      </Button>
                    </div>
                  )}

                  {selectedResponsibilities.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-m3-border/80 px-3 py-4 text-center">
                      <p className="text-[11px] text-m3-secondary">
                        {t("agenda.noResponsibilities")}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-m3-border/50 overflow-hidden rounded-xl border border-m3-border/80 bg-m3-card">
                      {selectedResponsibilities.map((r) => {
                        const cat = categoriesById.get(r.definitionId);
                        const iconKey = (cat?.icon ?? "custom") as ResponsibilityIconKey;
                        const IconComponent = ICON_MAP[iconKey] ?? ICON_MAP.custom;
                        const colorKey = (cat?.color ?? "slate") as ResponsibilityColor;
                        const colorScheme = COLOR_MAP[colorKey] ?? COLOR_MAP.slate;
                        const isMenuOpen = openRespMenuId === r.id;

                        return (
                          <div
                            key={r.id}
                            className="flex items-center gap-2.5 px-2.5 py-2 transition-colors hover:bg-m3-hover/40"
                          >
                            <div
                              className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${colorScheme.bg} ${colorScheme.text}`}
                            >
                              <IconComponent className="size-4" />
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-bold text-m3-text">
                                {cat?.label ?? t("agenda.responsibility")}
                              </p>
                              {canUpdate && editAssignees ? (
                                <button
                                  type="button"
                                  onClick={() => editAssignees(currentSelectedEvent.id, r.id)}
                                  title={t("agenda.editAssignments")}
                                  className="mt-0.5 flex max-w-full items-center rounded cursor-pointer transition-colors hover:text-m3-primary"
                                >
                                  <AvatarStack
                                    assignees={r.assignees}
                                    usersById={usersById}
                                    max={3}
                                    unassignedLabel={t("agenda.unassigned")}
                                  />
                                </button>
                              ) : (
                                <div className="mt-0.5">
                                  <AvatarStack
                                    assignees={r.assignees}
                                    usersById={usersById}
                                    max={3}
                                    unassignedLabel={t("agenda.unassigned")}
                                  />
                                </div>
                              )}
                            </div>

                            {canUpdate && (editAssignees || removeResponsibility) && (
                              <div className="relative shrink-0" data-responsibility-menu>
                                <button
                                  type="button"
                                  onClick={() => setOpenRespMenuId(isMenuOpen ? null : r.id)}
                                  aria-expanded={isMenuOpen}
                                  aria-haspopup="menu"
                                  aria-label={t("calendar.options")}
                                  className="flex size-7 items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text cursor-pointer"
                                  title={t("calendar.options")}
                                >
                                  <MoreVertical className="size-3.5" />
                                </button>

                                {isMenuOpen && (
                                  <div
                                    role="menu"
                                    className="absolute right-0 z-30 mt-1 w-44 space-y-0.5 rounded-xl border border-m3-border bg-m3-card p-1 shadow-xl"
                                  >
                                    {editAssignees && (
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setOpenRespMenuId(null);
                                          editAssignees(currentSelectedEvent.id, r.id);
                                        }}
                                        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-m3-text hover:bg-m3-hover rounded-lg transition-colors cursor-pointer text-left"
                                      >
                                        <UserPlus className="w-3.5 h-3.5 text-m3-primary" />
                                        <span>{t("agenda.editAssignments")}</span>
                                      </button>
                                    )}
                                    {removeResponsibility && (
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setOpenRespMenuId(null);
                                          removeResponsibility(currentSelectedEvent.id, r.id);
                                        }}
                                        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer text-left"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>{t("agenda.remove")}</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Internal Modals (Fallback if not handled by host) */}
      <EventFormModal
        isOpen={isNewEventOpen}
        onClose={() => setIsNewEventOpen(false)}
        initial={modalInitial}
        title={t("agenda.newEvent")}
        submitLabel={t("agenda.createEvent")}
        locale={locale}
        onSubmit={(formVal) => {
          createEvent({
            id: `evt-${Date.now()}`,
            ...formVal,
            responsibilities: [],
          });
          setIsNewEventOpen(false);
        }}
      />

      {liveSelectedEvent && (
        <EventFormModal
          isOpen={isEditEventOpen}
          onClose={() => setIsEditEventOpen(false)}
          initial={modalInitial}
          title={t("agenda.editEvent")}
          submitLabel={t("common.save")}
          locale={locale}
          onDelete={
            canDelete && deleteEvent
              ? () => {
                  deleteEvent(liveSelectedEvent);
                  setIsEditEventOpen(false);
                }
              : undefined
          }
          onSubmit={(formVal) => {
            updateEvent({
              ...liveSelectedEvent,
              ...formVal,
            });
            setIsEditEventOpen(false);
          }}
        />
      )}
    </div>
  );
}
