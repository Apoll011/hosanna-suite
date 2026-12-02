// SPDX-License-Identifier: AGPL-3.0-only
import { Columns, Grid3x3, List, Plus, Grid2x2, CalendarRange } from "lucide-react";

import { Button } from "../../ui/button";
import { cn } from "../../lib/cn";
import { calendarT } from "../../utils/locale";

import { UserSelect } from "./user-select";
import { TodayButton } from "./today-button";
import { DateNavigator } from "./date-navigator";
import { AddEventDialog } from "../dialogs/add-event-dialog";
import { useCalendar } from "../../contexts/calendar-context";

import type { AgendaEvent } from "../../interfaces";
import type { TCalendarView } from "../../types";

interface IProps {
  view: TCalendarView;
  events: AgendaEvent[];
  toolbarTitle?: string;
  fillAvailableSpace?: boolean;
  locale?: string;
  onViewChange?: (view: TCalendarView) => void;
}

export function CalendarHeader({
  view,
  events,
  toolbarTitle,
  fillAvailableSpace = false,
  locale,
  onViewChange,
}: IProps) {
  const { canCreate, onRequestCreateEvent } = useCalendar();
  const t = calendarT(locale);

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-3 border-b border-m3-border",
        fillAvailableSpace ? "bg-m3-bg px-3 py-2.5 sm:px-4" : "px-4 py-3",
        "lg:flex-row lg:items-center lg:justify-between",
      )}
    >
      <div className={cn("flex items-center gap-3", fillAvailableSpace && "min-w-0 flex-wrap")}>
        {toolbarTitle ? (
          <h1 className="text-title font-semibold text-m3-text">{toolbarTitle}</h1>
        ) : null}
        <TodayButton locale={locale} />
        <DateNavigator view={view} events={events} locale={locale} />
      </div>

      <div
        className={cn(
          "flex flex-col items-center gap-1.5 sm:flex-row sm:justify-between",
          fillAvailableSpace && "min-w-0 flex-wrap lg:justify-end",
        )}
      >
        <div
          className={cn(
            "flex w-full items-center gap-1.5",
            fillAvailableSpace && "min-w-0 flex-wrap lg:w-auto",
          )}
        >
          <div className="inline-flex items-center gap-1 rounded-lg bg-m3-sidebar p-1">
            <Button
              asChild
              aria-label={t("calendar.viewByDay")}
              size="icon"
              variant={view === "day" ? "default" : "outline"}
              className="rounded-md [&_svg]:size-5"
            >
              <button type="button" onClick={() => onViewChange?.("day")}>
                <List strokeWidth={1.8} />
              </button>
            </Button>

            <Button
              asChild
              aria-label={t("calendar.viewByWeek")}
              size="icon"
              variant={view === "week" ? "default" : "outline"}
              className="rounded-md [&_svg]:size-5"
            >
              <button type="button" onClick={() => onViewChange?.("week")}>
                <Columns strokeWidth={1.8} />
              </button>
            </Button>

            <Button
              asChild
              aria-label={t("calendar.viewByMonth")}
              size="icon"
              variant={view === "month" ? "default" : "outline"}
              className="rounded-md [&_svg]:size-5"
            >
              <button type="button" onClick={() => onViewChange?.("month")}>
                <Grid2x2 strokeWidth={1.8} />
              </button>
            </Button>

            <Button
              asChild
              aria-label={t("calendar.viewByYear")}
              size="icon"
              variant={view === "year" ? "default" : "outline"}
              className="rounded-md [&_svg]:size-5"
            >
              <button type="button" onClick={() => onViewChange?.("year")}>
                <Grid3x3 strokeWidth={1.8} />
              </button>
            </Button>

            <Button
              asChild
              aria-label={t("calendar.viewByAgenda")}
              size="icon"
              variant={view === "agenda" ? "default" : "outline"}
              className="-ml-px rounded-md [&_svg]:size-5"
            >
              <button type="button" onClick={() => onViewChange?.("agenda")}>
                <CalendarRange strokeWidth={1.8} />
              </button>
            </Button>
          </div>

          <UserSelect />
        </div>

        {canCreate &&
          (onRequestCreateEvent ? (
            <Button className="w-full shrink-0 sm:w-auto" onClick={() => onRequestCreateEvent()}>
              <Plus />
              {t("calendar.addEvent")}
            </Button>
          ) : (
            <AddEventDialog>
              <Button className="w-full shrink-0 sm:w-auto">
                <Plus />
                {t("calendar.addEvent")}
              </Button>
            </AddEventDialog>
          ))}
      </div>
    </div>
  );
}
