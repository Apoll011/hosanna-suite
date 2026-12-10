/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Badge } from "@hosanna/ui";
import type { EventListEntry } from "@/src/utils/eventListModel";
import { useI18n } from "@/src/lib/i18n";
import { CalendarRange, Clock, FileText, Link2, MapPin, MoreHorizontal, Tag } from "lucide-react";
import React from "react";
import {
  EditorialAgendaDateRail,
  EditorialAgendaProgress,
} from "../../components/lists/EditorialAgenda";

interface EventListItemProps {
  entry: EventListEntry;
  locale?: string;
  selected: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  onItemClick: (event: React.MouseEvent<HTMLDivElement>) => void;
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
  isFirst = false,
  isLast = false,
  onItemClick,
  onOpen,
  onOpenService,
  onOpenMenu,
}) => {
  const { t, tc } = useI18n();
  const { event } = entry;

  const openMenuAt = (x: number, y: number) => {
    onOpenMenu({ x, y });
  };

  const date = new Date(`${entry.dateKey}T00:00:00`);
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
  const assignmentsComplete =
    entry.responsibilityCount > 0 && entry.assignedResponsibilityCount >= entry.responsibilityCount;
  const assignmentLabel =
    entry.responsibilityCount > 0
      ? t("eventsList.assignments", {
          filled: entry.assignedResponsibilityCount,
          total: entry.responsibilityCount,
        })
      : t("eventsList.noResponsibilities");
  const notesPreview = event.notes?.trim();
  const hasContextLine = Boolean(
    entry.linkedService ||
    entry.isLinked ||
    entry.responsibilityCount > 0 ||
    notesPreview ||
    updated,
  );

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
      data-item-id={event.id}
      data-event-id={event.id}
      data-event-linked={entry.isLinked ? "true" : "false"}
      onContextMenu={(clickEvent) => {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        openMenuAt(clickEvent.clientX, clickEvent.clientY);
      }}
      className={`group relative flex gap-2 px-1 py-3 transition-colors sm:gap-3 sm:px-2 ${
        isFirst ? "rounded-t-lg" : ""
      } ${isLast ? "rounded-b-lg" : ""} ${selected ? "bg-m3-primary/5" : "hover:bg-m3-hover/40"}`}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onItemClick}
        onKeyDown={handleRowKeyDown}
        aria-label={t("eventsList.openEventNamed", { name: event.title })}
        className="flex min-w-0 flex-1 cursor-pointer gap-0 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
      >
        <EditorialAgendaDateRail
          dateKey={entry.dateKey}
          locale={locale}
          dotClassName={EVENT_COLOR_CLASSES[event.color ?? "blue"] ?? "bg-blue-500"}
          isFirst={isFirst}
          isLast={isLast}
        />

        <div className="min-w-0 flex-1 pl-3 sm:pl-4">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 max-w-full truncate text-sm font-semibold text-m3-text transition-colors group-hover:text-m3-primary">
              {event.title}
            </span>
            {relativeLabel ? (
              <span className="shrink-0 rounded-sm bg-m3-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-m3-primary">
                {relativeLabel}
              </span>
            ) : null}
            <Badge variant={entry.isLinked ? "accent" : "neutral"} className="shrink-0 gap-1">
              {entry.isLinked ? (
                <Link2 className="h-3 w-3" aria-hidden="true" />
              ) : (
                <CalendarRange className="h-3 w-3" aria-hidden="true" />
              )}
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
            {event.type ? (
              <span className="inline-flex min-w-0 items-center gap-1">
                <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="max-w-48 truncate">{event.type}</span>
              </span>
            ) : null}
          </div>

          {hasContextLine ? (
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-m3-secondary">
              {entry.linkedService ? (
                <button
                  type="button"
                  onClick={(clickEvent) => {
                    clickEvent.stopPropagation();
                    onOpenService(entry.linkedService!.id);
                  }}
                  aria-label={t("eventsList.openServiceNamed", { name: entry.linkedService.name })}
                  className="inline-flex min-w-0 items-center gap-1 rounded-sm text-left underline-offset-2 hover:text-m3-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
                >
                  <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="max-w-52 truncate">{entry.linkedService.name}</span>
                </button>
              ) : entry.isLinked ? (
                <span className="inline-flex items-center gap-1">
                  <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t("eventsList.linkedServiceUnavailable")}
                </span>
              ) : null}

              {entry.responsibilityCount > 0 ? (
                <EditorialAgendaProgress
                  label={assignmentLabel}
                  percent={assignmentPercent}
                  complete={assignmentsComplete}
                />
              ) : null}

              {notesPreview ? (
                <span className="hidden min-w-0 items-center gap-1 lg:inline-flex">
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="max-w-72 truncate">{notesPreview}</span>
                </span>
              ) : null}

              {updated ? (
                <span className="hidden text-m3-secondary/80 xl:inline">
                  {t("eventsList.updated", { date: updated })}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-start">
        <button
          type="button"
          onClick={(clickEvent) => {
            clickEvent.stopPropagation();
            const rect = clickEvent.currentTarget.getBoundingClientRect();
            openMenuAt(rect.right, rect.bottom + 6);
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
