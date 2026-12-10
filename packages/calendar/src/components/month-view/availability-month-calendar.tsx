// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { addMonths, format, isToday, startOfMonth } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { getCalendarCells } from "../../helpers";
import { cn } from "../../lib/cn";
import { calendarDateLocale, calendarWeekdayNames, resolveWeekStartsOn } from "../../utils/locale";

export interface AvailabilityMonthCalendarLabels {
  today: string;
  previousMonth: string;
  nextMonth: string;
  unavailable: string;
  scheduled: string;
  todayLegend: string;
}

export interface AvailabilityMonthCalendarProps {
  month: Date;
  onMonthChange: (date: Date) => void;
  locale?: string;
  weekStartsOn?: number;
  /** Local `yyyy-MM-dd` keys covered by a blockout. */
  unavailableDates?: ReadonlySet<string>;
  /** Local `yyyy-MM-dd` keys with a scheduled service. */
  scheduledDates?: ReadonlySet<string>;
  selectedDate?: string | null;
  onSelectDate?: (date: string | null) => void;
  headerActions?: ReactNode;
  labels: AvailabilityMonthCalendarLabels;
  className?: string;
}

function dateKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function AvailabilityMonthCalendar({
  month,
  onMonthChange,
  locale,
  weekStartsOn,
  unavailableDates,
  scheduledDates,
  selectedDate,
  onSelectDate,
  headerActions,
  labels,
  className,
}: AvailabilityMonthCalendarProps) {
  const resolvedWeekStartsOn = resolveWeekStartsOn(locale, weekStartsOn);
  const cells = getCalendarCells(startOfMonth(month), resolvedWeekStartsOn);
  const weekdays = calendarWeekdayNames(locale, "short", resolvedWeekStartsOn);
  const monthLabel = format(month, "LLLL yyyy", { locale: calendarDateLocale(locale) });

  return (
    <div className={cn("rounded-2xl border border-m3-border bg-m3-card p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={labels.previousMonth}
            onClick={() => onMonthChange(addMonths(startOfMonth(month), -1))}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-m3-border bg-m3-card text-m3-secondary transition-colors hover:border-m3-primary/35 hover:bg-m3-hover hover:text-m3-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-primary/30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={labels.nextMonth}
            onClick={() => onMonthChange(addMonths(startOfMonth(month), 1))}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-m3-border bg-m3-card text-m3-secondary transition-colors hover:border-m3-primary/35 hover:bg-m3-hover hover:text-m3-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-primary/30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <h2 className="ml-1 text-lg font-semibold text-m3-text first-letter:uppercase">
            {monthLabel}
          </h2>
        </div>
        <div
          className={cn(
            "flex min-w-0 items-center gap-2",
            headerActions && "max-sm:w-full max-sm:justify-between",
          )}
        >
          {headerActions}
          <button
            type="button"
            onClick={() => onMonthChange(startOfMonth(new Date()))}
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-m3-border bg-m3-card px-3 text-xs font-semibold text-m3-text transition-colors hover:border-m3-primary/35 hover:bg-m3-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-primary/30"
          >
            {labels.today}
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7" aria-hidden="true">
        {weekdays.map((weekday) => (
          <span key={weekday} className="pb-2 text-center text-xs font-medium text-m3-secondary">
            {weekday}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-m3-border">
        {cells.map((cell) => {
          const key = dateKey(cell.date);
          const unavailable = unavailableDates?.has(key) ?? false;
          const scheduled = scheduledDates?.has(key) ?? false;
          const selected = selectedDate === key;
          const today = isToday(cell.date);

          return (
            <button
              key={key}
              type="button"
              aria-pressed={selected}
              aria-label={format(cell.date, "PPPP", { locale: calendarDateLocale(locale) })}
              onClick={() => onSelectDate?.(selected ? null : key)}
              className={cn(
                "relative flex min-h-12 flex-col items-center justify-center gap-1 border-b border-r border-m3-border/70 px-1 py-1.5 text-xs font-semibold transition-colors last:border-r-0 sm:min-h-16",
                "[&:nth-child(7n)]:border-r-0",
                !cell.currentMonth && "opacity-40",
                unavailable && "bg-m3-danger/[0.08] text-m3-danger hover:bg-m3-danger/[0.14]",
                !unavailable &&
                  scheduled &&
                  "bg-sky-500/[0.09] text-sky-700 hover:bg-sky-500/[0.16] dark:text-sky-300",
                !unavailable && !scheduled && "text-m3-text hover:bg-m3-hover/60",
                selected && "ring-2 ring-inset ring-m3-primary/60",
              )}
            >
              <span
                className={cn(
                  "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold tabular-nums",
                  today && "border border-emerald-500 text-emerald-600 dark:text-emerald-400",
                  unavailable && !today && "font-bold",
                )}
              >
                {cell.day}
              </span>
              {unavailable || scheduled ? (
                <span className="flex items-center gap-1">
                  {unavailable ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-m3-danger" aria-hidden="true" />
                  ) : null}
                  {scheduled ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-500" aria-hidden="true" />
                  ) : null}
                </span>
              ) : (
                <span className="h-1.5" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-m3-secondary">
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-sm bg-m3-danger/15" aria-hidden="true" />
          {labels.unavailable}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-sm bg-sky-500/15" aria-hidden="true" />
          {labels.scheduled}
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="h-3 w-3 rounded-sm border border-emerald-500 bg-transparent"
            aria-hidden="true"
          />
          {labels.todayLegend}
        </span>
      </div>
    </div>
  );
}
