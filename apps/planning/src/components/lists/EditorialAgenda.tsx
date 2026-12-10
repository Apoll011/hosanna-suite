// SPDX-License-Identifier: AGPL-3.0-only
import { Users } from "lucide-react";
import type { CSSProperties } from "react";

interface EditorialAgendaDateRailProps {
  dateKey: string;
  locale?: string;
  dotClassName?: string;
  isFirst?: boolean;
  isLast?: boolean;
}

export function EditorialAgendaDateRail({
  dateKey,
  locale,
  dotClassName = "bg-m3-primary",
  isFirst = false,
  isLast = false,
}: EditorialAgendaDateRailProps) {
  const date = new Date(`${dateKey}T00:00:00`);
  const weekday = date
    .toLocaleDateString(locale, { weekday: "short" })
    .replace(/\.$/, "")
    .slice(0, 3);
  const day = date.toLocaleDateString(locale, { day: "numeric" });
  const month = date.toLocaleDateString(locale, { month: "short" }).replace(/\.$/, "");
  const lineStyle: CSSProperties = {
    top: isFirst ? 10 : -12,
    bottom: isLast ? "calc(100% - 10px)" : -12,
  };

  return (
    <div
      className="relative flex w-12 shrink-0 flex-col items-center self-stretch px-1 pt-0.5 sm:w-16"
      aria-hidden="true"
    >
      <span className="text-caption font-semibold uppercase tracking-[0.08em]">{weekday}</span>
      <span className="mt-0.5 text-[1.375rem] font-semibold leading-none tabular-nums text-m3-text">
        {day}
      </span>
      <span className="text-caption">{month}</span>
      <span className="absolute right-0 w-px bg-m3-border" style={lineStyle} />
      <span
        className={`absolute right-[-4px] top-1.5 h-2 w-2 rounded-full ring-2 ring-m3-bg ${dotClassName}`}
      />
    </div>
  );
}

interface EditorialAgendaProgressProps {
  label: string;
  percent: number;
  complete: boolean;
  className?: string;
}

export function EditorialAgendaProgress({
  label,
  percent,
  complete,
  className = "",
}: EditorialAgendaProgressProps) {
  const value = Math.min(100, Math.max(0, Math.round(percent)));

  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className={complete ? "text-m3-success" : "text-m3-warning"}>{label}</span>
      <span
        className="hidden h-1 w-14 shrink-0 overflow-hidden rounded-full bg-m3-hover sm:block"
        aria-hidden="true"
      >
        <span
          className={`block h-full rounded-full ${complete ? "bg-m3-success" : "bg-m3-warning"}`}
          style={{ width: `${value}%` }}
        />
      </span>
      <span className="shrink-0 text-[11px] font-semibold tabular-nums text-m3-secondary">
        {value}%
      </span>
    </span>
  );
}
