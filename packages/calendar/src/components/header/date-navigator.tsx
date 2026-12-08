// SPDX-License-Identifier: AGPL-3.0-only
import { formatDate } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo } from "react";

import { useCalendar } from "../../contexts/calendar-context";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { getEventsCount, navigateDate, rangeText } from "../../helpers";
import { calendarT, calendarDateLocale } from "../../utils/locale";

import type { AgendaEvent } from "../../interfaces";
import type { TCalendarView } from "../../types";

interface IProps {
  view: TCalendarView;
  events: AgendaEvent[];
  locale?: string;
}

export function DateNavigator({ view, events, locale }: IProps) {
  const { selectedDate, setSelectedDate, weekStartsOn } = useCalendar();
  const t = calendarT(locale);
  const dateLocale = calendarDateLocale(locale);

  const month = formatDate(selectedDate, "MMMM", { locale: dateLocale });
  const year = selectedDate.getFullYear();

  const eventCount = useMemo(
    () => getEventsCount(events, selectedDate, view, dateLocale, weekStartsOn),
    [events, selectedDate, view, dateLocale, weekStartsOn],
  );

  const handlePrevious = () => setSelectedDate(navigateDate(selectedDate, view, "previous"));
  const handleNext = () => setSelectedDate(navigateDate(selectedDate, view, "next"));

  return (
    <div className="min-w-0 flex-1 sm:flex-none">
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <span className="truncate text-base font-semibold sm:text-lg">
          {month} {year}
        </span>
        <Badge className="hidden px-1.5 sm:inline-flex">
          {t("calendar.eventCount", { count: eventCount })}
        </Badge>
        <Button
          variant="outline"
          className="ml-auto size-10 shrink-0 self-center px-0 sm:ml-0 sm:size-8 [&_svg]:size-4"
          aria-label={t("calendar.previousPeriod")}
          onClick={handlePrevious}
        >
          <ChevronLeft />
        </Button>

        <p className="hidden text-sm text-m3-secondary sm:block">
          {rangeText(view, selectedDate, dateLocale, weekStartsOn)}
        </p>

        <Button
          variant="outline"
          className="size-10 shrink-0 self-center px-0 sm:size-8 [&_svg]:size-4"
          aria-label={t("calendar.nextPeriod")}
          onClick={handleNext}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
