/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { AgendaEvent } from "@hosanna/workspace-data/types";
import { ChevronRight, MapPin, Users } from "lucide-react";
import React from "react";

interface DayAgendaListProps {
  events: AgendaEvent[];
  responsibilityCounts: Record<string, number>;
  onOpenEvent: (id: string) => void;
}

const COLOR_CLASSES: Record<string, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  yellow: "bg-amber-400",
  purple: "bg-purple-500",
  orange: "bg-orange-500",
  gray: "bg-neutral-500",
};

export const DayAgendaList: React.FC<DayAgendaListProps> = ({
  events,
  responsibilityCounts,
  onOpenEvent,
}) => {
  const { t } = useI18n();

  return (
    <div className="rounded-xl border border-m3-border bg-m3-card p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-label">{t("agenda.dayEvents")}</h3>
        <span className="rounded-full bg-m3-sidebar/60 px-2 py-0.5 text-caption">
          {events.length}
        </span>
      </div>

      {events.length === 0 ? (
        <p className="py-4 text-center text-xs text-m3-secondary">{t("agenda.noEventsForDay")}</p>
      ) : (
        <div className="space-y-2">
          {events.map((event) => {
            const count = responsibilityCounts[event.id] ?? 0;
            return (
              <button
                key={event.id}
                type="button"
                onClick={() => onOpenEvent(event.id)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-m3-border/70 p-3 text-left transition-colors hover:border-m3-primary/30 hover:bg-m3-hover"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                      COLOR_CLASSES[event.color ?? "blue"] ?? "bg-blue-500"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-m3-text">
                      <span className="tabular-nums">{event.time}</span>
                      <span className="truncate">{event.title}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-m3-secondary">
                      {event.type}
                      {event.location ? ` · ${event.location}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-[11px] font-bold text-m3-secondary">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {count}
                  </span>
                  {event.location && (
                    <MapPin className="h-3.5 w-3.5 sm:hidden" aria-hidden="true" />
                  )}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
