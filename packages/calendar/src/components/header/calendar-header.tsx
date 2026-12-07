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
  views?: TCalendarView[];
  toolbarTitle?: string;
  fillAvailableSpace?: boolean;
  locale?: string;
  onViewChange?: (view: TCalendarView) => void;
}

export function CalendarHeader({
  view,
  events,
  views,
  toolbarTitle,
  fillAvailableSpace = false,
  locale,
  onViewChange,
}: IProps) {
  const { canCreate, onRequestCreateEvent } = useCalendar();
  const t = calendarT(locale);

  const viewButtons: Array<{
    view: TCalendarView;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      view: "day",
      label: t("calendar.viewByDay"),
      icon: <List strokeWidth={1.8} />,
    },
    {
      view: "week",
      label: t("calendar.viewByWeek"),
      icon: <Columns strokeWidth={1.8} />,
    },
    {
      view: "month",
      label: t("calendar.viewByMonth"),
      icon: <Grid2x2 strokeWidth={1.8} />,
    },
    {
      view: "year",
      label: t("calendar.viewByYear"),
      icon: <Grid3x3 strokeWidth={1.8} />,
    },
    {
      view: "agenda",
      label: t("calendar.viewByAgenda"),
      icon: <CalendarRange strokeWidth={1.8} />,
    },
  ];
  const visibleViews = views ?? viewButtons.map((button) => button.view);

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-2 border-b border-m3-border sm:gap-3",
        fillAvailableSpace ? "bg-m3-bg px-2 py-2 sm:px-4 sm:py-2.5" : "px-4 py-3",
        "lg:flex-row lg:items-center lg:justify-between",
      )}
    >
      <div
        className={cn(
          "flex min-w-0 items-center gap-2 sm:gap-3",
          fillAvailableSpace && "flex-wrap sm:flex-nowrap",
        )}
      >
        {toolbarTitle ? (
          <h1 className="text-title font-semibold text-m3-text">{toolbarTitle}</h1>
        ) : null}
        <TodayButton locale={locale} />
        <DateNavigator view={view} events={events} locale={locale} />
      </div>

      <div
        className={cn(
          "flex min-w-0 flex-row items-center gap-1.5",
          fillAvailableSpace && "min-w-0 flex-wrap lg:justify-end",
        )}
      >
        <div
          className={cn(
            "flex min-w-0 flex-1 items-center gap-1.5",
            fillAvailableSpace && "lg:w-auto",
          )}
        >
          <div className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-m3-sidebar p-1 sm:gap-1">
            {viewButtons
              .filter((button) => visibleViews.includes(button.view))
              .map((button) => (
                <Button
                  key={button.view}
                  asChild
                  aria-label={button.label}
                  size="icon"
                  variant={view === button.view ? "default" : "outline"}
                  className={cn(
                    "size-10 rounded-md sm:size-11 [&_svg]:size-4 sm:[&_svg]:size-5",
                    (button.view === "week" || button.view === "year") && "hidden sm:inline-flex",
                  )}
                >
                  <button type="button" onClick={() => onViewChange?.(button.view)}>
                    {button.icon}
                  </button>
                </Button>
              ))}
          </div>

          <div className="min-w-0 flex-1 sm:flex-none">
            <UserSelect />
          </div>
        </div>

        {canCreate &&
          (onRequestCreateEvent ? (
            <Button
              className="min-h-11 w-11 shrink-0 justify-center px-0 sm:w-auto sm:justify-start sm:px-4"
              aria-label={t("calendar.addEvent")}
              onClick={() => onRequestCreateEvent()}
            >
              <Plus className="size-4 sm:mr-1" />
              <span className="hidden sm:inline">{t("calendar.addEvent")}</span>
            </Button>
          ) : (
            <AddEventDialog>
              <Button
                className="min-h-11 w-11 shrink-0 justify-center px-0 sm:w-auto sm:justify-start sm:px-4"
                aria-label={t("calendar.addEvent")}
              >
                <Plus className="size-4 sm:mr-1" />
                <span className="hidden sm:inline">{t("calendar.addEvent")}</span>
              </Button>
            </AddEventDialog>
          ))}
      </div>
    </div>
  );
}
