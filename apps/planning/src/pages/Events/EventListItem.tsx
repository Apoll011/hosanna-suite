/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Badge } from "@hosanna/ui";
import type { EventListEntry } from "@/src/utils/eventListModel";
import { useI18n } from "@/src/lib/i18n";
import { CalendarRange, Clock, FileText, Link2, MapPin, MoreHorizontal, Users } from "lucide-react";
import React from "react";

interface EventListItemProps {
  entry: EventListEntry;
  locale?: string;
  selected: boolean;
  selectable: boolean;
  onToggleSelect: () => void;
  onOpen: () => void;
  onOpenService: (serviceId: string) => void;
  onOpenMenu: (position: { x: number; y: number }) => void;
}

const EVENT_COLOR_CLASSES: Record<string, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  yellow: "bg-amber-400",
  purple: "bg-purple-500",
  orange: "bg-orange-500",
  gray: "bg-neutral-500",
};

function formatClock(time: string, locale?: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function formatUpdated(value: string | undefined, locale?: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}

export const EventListItem: React.FC<EventListItemProps> = ({
  entry,
  locale,
  selected,
  selectable,
  onToggleSelect,
  onOpen,
  onOpenService,
  onOpenMenu,
}) => {
  const { t, tc } = useI18n();
  const { event } = entry;

  const openMenuAt = (x: number, y: number) => {
    const menuWidth = 240;
    const menuHeight = 280;
    const left = Math.min(Math.max(8, x), window.innerWidth - menuWidth - 8);
    const top = y + menuHeight > window.innerHeight - 8 ? Math.max(8, y - menuHeight - 8) : y;
    onOpenMenu({ x: left, y: top });
  };

  const date = new Date(`${entry.dateKey}T00:00:00`);
  const weekday = date.toLocaleDateString(locale, { weekday: "short" });
  const day = date.toLocaleDateString(locale, { day: "numeric" });
  const month = date.toLocaleDateString(locale, { month: "short" });
  const shortDate = date.toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const fullDate = date.toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeLabel = entry.endTime
    ? `${formatClock(event.time, locale)} – ${formatClock(entry.endTime, locale)}`
    : formatClock(event.time, locale);
  const updated = formatUpdated(event.updatedAt, locale);
  const relativeLabel =
    entry.daysFromToday === 0
      ? t("eventsList.today")
      : entry.daysFromToday === 1
        ? t("eventsList.tomorrow")
        : entry.daysFromToday === -1
          ? t("eventsList.yesterday")
          : null;
  const assignmentPercent =
    entry.responsibilityCount > 0
      ? Math.round((entry.assignedResponsibilityCount / entry.responsibilityCount) * 100)
      : 0;
  const notesPreview = event.notes?.trim();

  const handleRowKeyDown = (keyEvent: React.KeyboardEvent<HTMLDivElement>) => {
    if (keyEvent.target !== keyEvent.currentTarget) return;
    if (keyEvent.key === "Enter" || keyEvent.key === " ") {
      keyEvent.preventDefault();
      onOpen();
    }
  };

  return (
    <li
      data-item-type="event"
      data-event-id={event.id}
      data-event-linked={entry.isLinked ? "true" : "false"}
      onContextMenu={(clickEvent) => {
        clickEvent.preventDefault();
        openMenuAt(clickEvent.clientX, clickEvent.clientY);
      }}
      className={`group flex gap-2.5 px-3 py-3.5 transition-colors sm:gap-3 sm:px-4 ${
        selected ? "bg-m3-primary/5" : "hover:bg-m3-hover/40"
      }`}
    >
      {selectable ? (
        <label className="flex min-h-10 min-w-8 shrink-0 cursor-pointer items-center justify-center self-start">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleSelect}
            aria-label={t("eventsList.selectEvent", { name: event.title })}
            className="h-4 w-4 cursor-pointer accent-m3-primary"
          />
        </label>
      ) : null}

      <div
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={handleRowKeyDown}
        aria-label={t("eventsList.openEventNamed", { name: event.title })}
        className="flex min-w-0 flex-1 cursor-pointer gap-2.5 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary sm:gap-3"
      >
        <div
          className="hidden w-18 shrink-0 flex-col items-center self-start border-r border-m3-border/50 pt-0.5 pr-2.5 sm:flex"
          aria-hidden="true"
        >
          <span className="text-caption uppercase">{weekday}</span>
          <span className="text-title leading-none tabular-nums">{day}</span>
          <span className="text-caption">{month}</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                EVENT_COLOR_CLASSES[event.color ?? "blue"] ?? "bg-blue-500"
              }`}
            />
            <span className="min-w-0 max-w-full truncate text-left text-sm font-semibold text-m3-text">
              {event.title}
            </span>
            {relativeLabel ? (
              <span className="shrink-0 rounded-sm bg-m3-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-m3-primary">
                {relativeLabel}
              </span>
            ) : null}
            <Badge variant={entry.isLinked ? "accent" : "neutral"} className="shrink-0 gap-1">
              <Link2 className="h-3 w-3" aria-hidden="true" />
              {entry.isLinked ? t("eventsList.linkedBadge") : t("eventsList.standaloneBadge")}
            </Badge>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-m3-secondary">
            <span className="sm:hidden">{shortDate}</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {timeLabel}
            </span>
            {event.location ? (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{event.location}</span>
              </span>
            ) : null}
            {event.type ? <span className="truncate">{event.type}</span> : null}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-m3-secondary">
            {entry.linkedService ? (
              <button
                type="button"
                onClick={(clickEvent) => {
                  clickEvent.stopPropagation();
                  onOpenService(entry.linkedService!.id);
                }}
                aria-label={t("eventsList.openServiceNamed", { name: entry.linkedService.name })}
                className="inline-flex min-w-0 items-center gap-1 rounded-sm text-left text-m3-secondary underline-offset-2 hover:text-m3-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
              >
                <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="max-w-52 truncate">{entry.linkedService.name}</span>
              </button>
            ) : entry.isLinked ? (
              <span className="inline-flex items-center gap-1 text-m3-secondary">
                <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t("eventsList.linkedServiceUnavailable")}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-m3-secondary">
                <CalendarRange className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t("eventsList.standaloneDesc")}
              </span>
            )}

            {entry.responsibilityCount > 0 ? (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span
                  className={
                    entry.assignedResponsibilityCount < entry.responsibilityCount
                      ? "text-m3-warning"
                      : "text-m3-success"
                  }
                >
                  {entry.assignedResponsibilityCount < entry.responsibilityCount
                    ? t("eventsList.assignments", {
                        filled: entry.assignedResponsibilityCount,
                        total: entry.responsibilityCount,
                      })
                    : t("eventsList.assignmentsComplete")}
                </span>
                <span
                  className="hidden h-1 w-14 overflow-hidden rounded-full bg-m3-hover sm:block"
                  aria-hidden="true"
                >
                  <span
                    className={`block h-full rounded-full ${
                      assignmentPercent === 100 ? "bg-m3-success" : "bg-m3-warning"
                    }`}
                    style={{ width: `${assignmentPercent}%` }}
                  />
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t("eventsList.noResponsibilities")}
              </span>
            )}

            {notesPreview ? (
              <span className="hidden min-w-0 items-center gap-1 lg:inline-flex">
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="max-w-64 truncate">{notesPreview}</span>
              </span>
            ) : null}

            {updated ? (
              <span className="hidden text-m3-secondary/80 xl:inline">
                {t("eventsList.updated", { date: updated })}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-start">
        <button
          type="button"
          onClick={(clickEvent) => {
            clickEvent.stopPropagation();
            const rect = clickEvent.currentTarget.getBoundingClientRect();
            const below = rect.bottom + 6;
            const above = rect.top - 286;
            const y = below + 280 > window.innerHeight - 8 ? Math.max(8, above) : below;
            openMenuAt(rect.right - 240, y);
          }}
          aria-label={t("eventsList.moreActions", { name: event.title })}
          aria-haspopup="menu"
          className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-m3-primary"
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <span className="sr-only">
        {fullDate}
        {timeLabel ? `, ${timeLabel}` : ""}
        {entry.responsibilityCount > 0
          ? `, ${tc("eventsList.tasks", entry.responsibilityCount)}`
          : ""}
      </span>
    </li>
  );
};
