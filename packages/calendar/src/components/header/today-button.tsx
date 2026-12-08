// SPDX-License-Identifier: AGPL-3.0-only
import { formatDate } from "date-fns";
import { calendarT, calendarDateLocale } from "../../utils/locale";

import { useCalendar } from "../../contexts/calendar-context";

export function TodayButton({ locale }: { locale?: string }) {
  const { setSelectedDate } = useCalendar();
  const t = calendarT(locale);
  const dateLocale = calendarDateLocale(locale);

  const today = new Date();
  const handleClick = () => setSelectedDate(today);

  return (
    <button
      className="flex size-10 self-center flex-col items-center justify-center overflow-hidden rounded-md border border-m3-border bg-m3-card text-m3-text hover:bg-m3-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-m3-primary"
      aria-label={t("calendar.goToToday")}
      title={t("calendar.goToToday")}
      onClick={handleClick}
    >
      <p className="flex h-4 w-full items-center justify-center bg-m3-primary text-center text-xs font-semibold text-white">
        {formatDate(today, "MMM", { locale: dateLocale }).toUpperCase()}
      </p>
      <p className="flex w-full items-center justify-center text-base font-bold">
        {today.getDate()}
      </p>
    </button>
  );
}
