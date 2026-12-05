/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Badge } from "@hosanna/ui";
import type { ServiceListEntry, ServiceStatus } from "@/src/utils/serviceListModel";
import { useI18n } from "@/src/lib/i18n";
import {
  Archive,
  CheckCircle2,
  Clock,
  FileText,
  ListMusic,
  MapPin,
  MoreHorizontal,
  Music,
  Users,
} from "lucide-react";
import React from "react";

interface ServiceListItemProps {
  entry: ServiceListEntry;
  locale?: string;
  selected: boolean;
  selectable: boolean;
  onToggleSelect: () => void;
  onOpen: () => void;
  onOpenMenu: (position: { x: number; y: number }) => void;
}

const STATUS_META: Record<
  ServiceStatus,
  {
    variant: "warning" | "success" | "neutral";
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  draft: { variant: "warning", icon: FileText },
  published: { variant: "success", icon: CheckCircle2 },
  archived: { variant: "neutral", icon: Archive },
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

export const ServiceListItem: React.FC<ServiceListItemProps> = ({
  entry,
  locale,
  selected,
  selectable,
  onToggleSelect,
  onOpen,
  onOpenMenu,
}) => {
  const { t, tc } = useI18n();
  const { service } = entry;

  const openMenuAt = (x: number, y: number) => {
    const menuWidth = 240;
    const menuHeight = 300;
    const left = Math.min(Math.max(8, x), window.innerWidth - menuWidth - 8);
    const top = y + menuHeight > window.innerHeight - 8 ? Math.max(8, y - menuHeight - 8) : y;
    onOpenMenu({ x: left, y: top });
  };
  const statusMeta = STATUS_META[entry.status];
  const StatusIcon = statusMeta.icon;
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
  const timeLabel = entry.startTime
    ? entry.endTime
      ? `${formatClock(entry.startTime, locale)} - ${formatClock(entry.endTime, locale)}`
      : formatClock(entry.startTime, locale)
    : null;
  const updated = formatUpdated(service.updatedAt, locale);
  const statusLabel =
    entry.status === "draft"
      ? t("servicesList.statusDraft")
      : entry.status === "published"
        ? t("servicesList.statusPublished")
        : t("servicesList.statusArchived");
  const assignmentPercent =
    entry.responsibilityCount > 0
      ? Math.round((entry.assignedResponsibilityCount / entry.responsibilityCount) * 100)
      : 0;

  const handleRowKeyDown = (keyEvent: React.KeyboardEvent<HTMLDivElement>) => {
    if (keyEvent.target !== keyEvent.currentTarget) return;
    if (keyEvent.key === "Enter" || keyEvent.key === " ") {
      keyEvent.preventDefault();
      onOpen();
    }
  };

  return (
    <li
      data-item-type="service"
      data-service-id={service.id}
      onContextMenu={(event) => {
        event.preventDefault();
        openMenuAt(event.clientX, event.clientY);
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
            aria-label={t("servicesList.selectService", { name: service.name })}
            className="h-4 w-4 cursor-pointer accent-m3-primary"
          />
        </label>
      ) : null}

      <div
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={handleRowKeyDown}
        aria-label={t("servicesList.openServiceNamed", { name: service.name })}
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
            <span className="min-w-0 max-w-full truncate text-left text-sm font-semibold text-m3-text">
              {service.name}
            </span>
            <Badge variant={statusMeta.variant} className="shrink-0 gap-1">
              <StatusIcon className="h-3 w-3" aria-hidden="true" />
              {statusLabel}
            </Badge>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-m3-secondary">
            <span className="sm:hidden">{shortDate}</span>
            {timeLabel ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {timeLabel}
              </span>
            ) : null}
            {entry.location ? (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{entry.location}</span>
              </span>
            ) : null}
            {entry.eventType ? (
              <span className="truncate">{entry.eventType}</span>
            ) : (
              <span>{t("servicesList.noEvent")}</span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-m3-secondary">
            {entry.elementCount > 0 ? (
              <>
                <span className="inline-flex items-center gap-1">
                  <ListMusic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {tc("servicesList.planItems", entry.elementCount)}
                </span>
                {entry.songCount > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <Music className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {tc("servicesList.songs", entry.songCount)}
                  </span>
                ) : null}
              </>
            ) : (
              <span className="inline-flex items-center gap-1 text-m3-warning">
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t("servicesList.noPlanItems")}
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
                    ? t("servicesList.assignments", {
                        filled: entry.assignedResponsibilityCount,
                        total: entry.responsibilityCount,
                      })
                    : t("servicesList.assignmentsComplete")}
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
            ) : null}

            {updated ? (
              <span className="hidden text-m3-secondary/80 lg:inline">
                {t("servicesList.updated", { date: updated })}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-start">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            const rect = event.currentTarget.getBoundingClientRect();
            const below = rect.bottom + 6;
            const above = rect.top - 306;
            const y = below + 300 > window.innerHeight - 8 ? Math.max(8, above) : below;
            openMenuAt(rect.right - 240, y);
          }}
          aria-label={t("servicesList.moreActions", { name: service.name })}
          aria-haspopup="menu"
          className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-m3-primary"
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <span className="sr-only">
        {fullDate}
        {timeLabel ? `, ${timeLabel}` : ""}
      </span>
    </li>
  );
};
