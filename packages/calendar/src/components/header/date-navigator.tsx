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
    <div className="space-y-0.5">
      <div className="flex items-center gap-2">
        <span className="text-lg font-semibold">
          {month} {year}
        </span>
        <Badge className="px-1.5">{t("calendar.eventCount", { count: eventCount })}</Badge>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          className="size-6.5 px-0 [&_svg]:size-4.5"
          aria-label={t("calendar.previousPeriod")}
          onClick={handlePrevious}
        >
          <ChevronLeft />
        </Button>

        <p className="text-sm text-m3-secondary">
          {rangeText(view, selectedDate, dateLocale, weekStartsOn)}
        </p>

        <Button
          variant="outline"
          className="size-6.5 px-0 [&_svg]:size-4.5"
          aria-label={t("calendar.nextPeriod")}
          onClick={handleNext}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
