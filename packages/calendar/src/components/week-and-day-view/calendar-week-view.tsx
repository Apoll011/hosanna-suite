// SPDX-License-Identifier: AGPL-3.0-only
import { format, isSameDay, isToday, areIntervalsOverlapping } from "date-fns";
import { sharedUiT } from "@hosanna/ui";

import { useCalendar } from "../../contexts/calendar-context";

import { ScrollArea } from "../../ui/scroll-area";

import { AddEventDialog } from "../dialogs/add-event-dialog";
import { EventBlock } from "./event-block";
import { DroppableTimeBlock } from "../dnd/droppable-time-block";
import { CalendarTimeline } from "./calendar-time-line";
import { WeekViewMultiDayEventsRow } from "./week-view-multi-day-events-row";

import { cn } from "../../lib/cn";
import {
  groupEvents,
  getEventBlockStyle,
  isWorkingHour,
  getVisibleHours,
  getEventStart,
  getEventEnd,
} from "../../helpers";
import { calendarDateLocale, calendarWeekDays } from "../../utils/locale";

import type { AgendaEvent } from "../../interfaces";

interface IProps {
  singleDayEvents: AgendaEvent[];
  multiDayEvents: AgendaEvent[];
  fillAvailableSpace?: boolean;
}

export function CalendarWeekView({
  singleDayEvents,
  multiDayEvents,
  fillAvailableSpace = false,
}: IProps) {
  const {
    selectedDate,
    workingHours,
    visibleHours,
    locale,
    weekStartsOn,
    onRequestCreateEvent,
    canCreate,
  } = useCalendar();
  const t = sharedUiT();
  const dateLocale = calendarDateLocale(locale);

  const createSlot = (day: Date, hour: number, minute: number, top: string, height: string) => {
    if (!canCreate) return null;

    const time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    const date = format(day, "yyyy-MM-dd");
    const className = `absolute inset-x-0 ${top} ${height} cursor-pointer transition-colors hover:bg-m3-hover`;

    if (onRequestCreateEvent) {
      return (
        <button
          type="button"
          aria-label={`${t("calendar.addEvent")} ${time}`}
          onClick={(event) => onRequestCreateEvent({ date, time, anchor: event.currentTarget })}
          className={className}
        />
      );
    }

    return (
      <AddEventDialog startDate={day} startTime={{ hour, minute }}>
        <div className={className} />
      </AddEventDialog>
    );
  };

  const { hours, earliestEventHour, latestEventHour } = getVisibleHours(
    visibleHours,
    singleDayEvents,
  );

  const weekDays = calendarWeekDays(selectedDate, locale, weekStartsOn);

  return (
    <>
      <div
        className={`flex flex-col items-center justify-center border-b py-4 text-sm text-m3-secondary sm:hidden ${
          fillAvailableSpace ? "flex-1" : ""
        }`}
      >
        <p>{t("calendar.weekViewUnsupported")}</p>
        <p>{t("calendar.weekViewUseDayOrMonth")}</p>
      </div>

      <div
        className={`hidden flex-col sm:flex ${
          fillAvailableSpace ? "min-h-0 flex-1 overflow-hidden" : ""
        }`}
      >
        <div>
          <WeekViewMultiDayEventsRow selectedDate={selectedDate} multiDayEvents={multiDayEvents} />

          {/* Week header */}
          <div className="relative z-20 flex border-b">
            <div className="w-18"></div>
            <div className="grid flex-1 grid-cols-7 divide-x divide-m3-border">
              {weekDays.map((day, index) => {
                const currentDay = isToday(day);

                return (
                  <span
                    key={index}
                    className="flex items-center justify-center gap-1 py-2 text-center text-xs font-medium text-m3-secondary"
                  >
                    {format(day, "EE", { locale: dateLocale })}
                    <span
                      aria-current={currentDay ? "date" : undefined}
                      className={cn(
                        "inline-flex size-6 items-center justify-center rounded-full font-semibold tabular-nums",
                        currentDay ? "bg-m3-primary text-white shadow-xs" : "text-m3-text",
                      )}
                    >
                      {format(day, "d", { locale: dateLocale })}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        <ScrollArea className={fillAvailableSpace ? "min-h-0 flex-1" : "h-[800px]"} type="always">
          <div className="flex">
            {/* Hours column */}
            <div className="relative w-18">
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

            {/* Week grid */}
            <div className="relative flex flex-1 border-l">
              <div className="grid flex-1 grid-cols-7 divide-x divide-m3-border">
                {weekDays.map((day, dayIndex) => {
                  const dayEvents = singleDayEvents.filter((event) =>
                    isSameDay(getEventStart(event), day),
                  );
                  const groupedEvents = groupEvents(dayEvents);

                  return (
                    <div key={dayIndex} className="relative">
                      {hours.map((hour, index) => {
                        const isDisabled = !isWorkingHour(day, hour, workingHours);

                        return (
                          <div
                            key={hour}
                            className={cn(
                              "relative",
                              isDisabled &&
                                "bg-[repeating-linear-gradient(-60deg,var(--m3-border)_0_0.5px,transparent_0.5px_8px)]",
                            )}
                            style={{ height: "96px" }}
                          >
                            {index !== 0 && (
                              <div className="pointer-events-none absolute inset-x-0 top-0 border-b border-m3-border/40"></div>
                            )}

                            <DroppableTimeBlock date={day} hour={hour} minute={0}>
                              {createSlot(day, hour, 0, "top-0", "h-[24px]")}
                            </DroppableTimeBlock>

                            <DroppableTimeBlock date={day} hour={hour} minute={15}>
                              {createSlot(day, hour, 15, "top-[24px]", "h-[24px]")}
                            </DroppableTimeBlock>

                            <div className="pointer-events-none absolute inset-x-0 top-1/2 border-b border-dashed border-m3-border/30"></div>

                            <DroppableTimeBlock date={day} hour={hour} minute={30}>
                              {createSlot(day, hour, 30, "top-[48px]", "h-[24px]")}
                            </DroppableTimeBlock>

                            <DroppableTimeBlock date={day} hour={hour} minute={45}>
                              {createSlot(day, hour, 45, "top-[72px]", "h-[24px]")}
                            </DroppableTimeBlock>
                          </div>
                        );
                      })}

                      {groupedEvents.map((group, groupIndex) =>
                        group.map((event) => {
                          let style = getEventBlockStyle(
                            event,
                            day,
                            groupIndex,
                            groupedEvents.length,
                            { from: earliestEventHour, to: latestEventHour },
                          );
                          const hasOverlap = groupedEvents.some(
                            (otherGroup, otherIndex) =>
                              otherIndex !== groupIndex &&
                              otherGroup.some((otherEvent) =>
                                areIntervalsOverlapping(
                                  { start: getEventStart(event), end: getEventEnd(event) },
                                  {
                                    start: getEventStart(otherEvent),
                                    end: getEventEnd(otherEvent),
                                  },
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
                  );
                })}
              </div>

              <CalendarTimeline
                firstVisibleHour={earliestEventHour}
                lastVisibleHour={latestEventHour}
              />
            </div>
          </div>
        </ScrollArea>
      </div>
    </>
  );
}
