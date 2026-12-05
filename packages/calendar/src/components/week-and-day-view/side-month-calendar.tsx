// SPDX-License-Identifier: AGPL-3.0-only
import React, { useMemo, useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  isToday,
  addMonths,
  subMonths,
} from "date-fns";
import type { AgendaEvent } from "../../interfaces";
import {
  calendarDateLocale,
  calendarT,
  calendarWeekdayNames,
  resolveWeekStartsOn,
} from "../../utils/locale";
import { getEventStart } from "../../helpers";

interface SideMonthCalendarProps {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  events?: AgendaEvent[];
  locale?: string;
  weekStartsOn?: number;
}

export function SideMonthCalendar({
  selectedDate,
  onSelectDate,
  events = [],
  locale,
  weekStartsOn,
}: SideMonthCalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(selectedDate));

  useEffect(() => {
    setCurrentMonth(startOfMonth(selectedDate));
  }, [selectedDate]);

  const dateLocale = calendarDateLocale(locale);
  const t = calendarT(locale);
  const resolvedWeekStartsOn = resolveWeekStartsOn(locale, weekStartsOn);
  const weekdays = calendarWeekdayNames(locale, "narrow", resolvedWeekStartsOn);
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const monthDays = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const startDayOfWeek = (monthStart.getDay() - resolvedWeekStartsOn + 7) % 7;
  const leadingBlanks = Array.from({ length: startDayOfWeek }, (_, i) => i);

  const eventCountByDate = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of events) {
      const key = format(getEventStart(ev), "yyyy-MM-dd");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [events]);

  const handlePrevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const handleNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const handleGoToday = () => {
    const today = new Date();
    setCurrentMonth(startOfMonth(today));
    onSelectDate(today);
  };

  return (
    <div className="w-full space-y-2">
      {/* Header: Month Year + Navigation */}
      <div className="flex items-center justify-between px-1">
        <h4 className="text-xs font-bold text-m3-text">
          {format(currentMonth, "MMMM yyyy", { locale: dateLocale })}
        </h4>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-1 rounded-md text-m3-secondary hover:text-m3-text hover:bg-m3-hover cursor-pointer transition-colors"
            title={t("calendar.previousMonth")}
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            className="p-1 rounded-md text-m3-secondary hover:text-m3-text hover:bg-m3-hover cursor-pointer transition-colors"
            title={t("calendar.nextMonth")}
          >
            <ChevronRight className="size-4" />
          </button>
          <button
            type="button"
            onClick={handleGoToday}
            className="ml-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border border-m3-border text-m3-secondary hover:text-m3-text hover:bg-m3-hover cursor-pointer transition-colors"
          >
            {t("calendar.goToToday")}
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 w-full text-center">
        {weekdays.map((w) => (
          <div key={w} className="text-[11px] font-semibold text-m3-secondary py-1">
            {w}
          </div>
        ))}
      </div>

      {/* Days grid - fills full width */}
      <div className="grid grid-cols-7 w-full gap-1">
        {leadingBlanks.map((b) => (
          <div key={`blank-${b}`} className="aspect-square" />
        ))}

        {monthDays.map((day) => {
          const isSelected = isSameDay(day, selectedDate);
          const isCurrentDay = isToday(day);
          const dateStr = format(day, "yyyy-MM-dd");
          const eventCount = eventCountByDate.get(dateStr) ?? 0;

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(day)}
              aria-label={
                eventCount > 0
                  ? `${format(day, "d")}, ${t("calendar.eventsScheduled", { count: eventCount })}`
                  : undefined
              }
              className={`aspect-square w-full rounded-full flex flex-col items-center justify-center text-xs font-semibold transition-all cursor-pointer relative ${
                isSelected
                  ? "bg-m3-primary text-white shadow-xs"
                  : isCurrentDay
                    ? "border border-m3-primary text-m3-primary hover:bg-m3-primary/10"
                    : "text-m3-text hover:bg-m3-hover"
              }`}
            >
              <span>{format(day, "d")}</span>
              {eventCount > 0 && (
                <span aria-hidden="true" className="absolute bottom-1 flex items-center gap-0.5">
                  {Array.from({ length: Math.min(eventCount, 3) }, (_, dotIndex) => (
                    <span
                      key={dotIndex}
                      className={`size-1 rounded-full ${isSelected ? "bg-white/90" : "bg-m3-primary"}`}
                    />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
