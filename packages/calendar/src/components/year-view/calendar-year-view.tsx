// SPDX-License-Identifier: AGPL-3.0-only
import { useMemo } from "react";
import { addMonths, startOfYear } from "date-fns";

import { useCalendar } from "../../contexts/calendar-context";

import { YearViewMonth } from "./year-view-month";

import type { AgendaEvent } from "../../interfaces";

interface IProps {
  allEvents: AgendaEvent[];
  onDateClick?: (date: Date) => void;
  onMonthClick?: (date: Date) => void;
  fillAvailableSpace?: boolean;
}

export function CalendarYearView({
  allEvents,
  onDateClick,
  onMonthClick,
  fillAvailableSpace = false,
}: IProps) {
  const { selectedDate } = useCalendar();

  const months = useMemo(() => {
    const yearStart = startOfYear(selectedDate);
    return Array.from({ length: 12 }, (_, i) => addMonths(yearStart, i));
  }, [selectedDate]);

  return (
    <div className={fillAvailableSpace ? "min-h-0 flex-1 overflow-auto p-4" : "p-4"}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {months.map((month) => (
          <YearViewMonth
            key={month.toString()}
            month={month}
            events={allEvents}
            onDateClick={onDateClick}
            onMonthClick={onMonthClick}
          />
        ))}
      </div>
    </div>
  );
}
