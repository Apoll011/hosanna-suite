// SPDX-License-Identifier: AGPL-3.0-only
import { useMemo } from "react";

import { useCalendar } from "../../contexts/calendar-context";

import { DayCell } from "./day-cell";

import { getCalendarCells, calculateMonthEventPositions } from "../../helpers";

import type { AgendaEvent } from "../../interfaces";

interface IProps {
  singleDayEvents: AgendaEvent[];
  multiDayEvents: AgendaEvent[];
  onDateClick?: (date: Date) => void;
  fillAvailableSpace?: boolean;
}

const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarMonthView({
  singleDayEvents,
  multiDayEvents,
  onDateClick,
  fillAvailableSpace = false,
}: IProps) {
  const { selectedDate } = useCalendar();

  const allEvents = [...multiDayEvents, ...singleDayEvents];

  const cells = useMemo(() => getCalendarCells(selectedDate), [selectedDate]);

  const eventPositions = useMemo(
    () => calculateMonthEventPositions(multiDayEvents, singleDayEvents, selectedDate),
    [multiDayEvents, singleDayEvents, selectedDate],
  );

  return (
    <div className={fillAvailableSpace ? "flex min-h-0 flex-1 flex-col overflow-auto" : undefined}>
      <div className="grid shrink-0 grid-cols-7 divide-x divide-m3-border">
        {WEEK_DAYS.map((day) => (
          <div key={day} className="flex items-center justify-center py-2">
            <span className="text-xs font-medium text-m3-secondary">{day}</span>
          </div>
        ))}
      </div>

      <div
        className={`grid grid-cols-7 overflow-hidden ${fillAvailableSpace ? "min-h-0 flex-1" : ""}`}
        style={
          fillAvailableSpace
            ? { gridTemplateRows: `repeat(${Math.ceil(cells.length / 7)}, minmax(0, 1fr))` }
            : undefined
        }
      >
        {cells.map((cell) => (
          <DayCell
            key={cell.date.toISOString()}
            cell={cell}
            events={allEvents}
            eventPositions={eventPositions}
            onDateClick={onDateClick}
          />
        ))}
      </div>
    </div>
  );
}
