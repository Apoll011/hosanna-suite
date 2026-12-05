/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Surface } from "@hosanna/ui";
import React from "react";

export function AnalyticsCard({
  title,
  description,
  icon,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Surface padding="none" className={`overflow-hidden flex flex-col ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 border-b border-m3-border">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-m3-text flex items-center gap-2">
            {icon}
            {title}
          </h3>
          {description ? <p className="mt-1 text-caption">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </Surface>
  );
}

export function StatCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Surface className="h-full">
      <div className="flex items-center gap-2.5 text-m3-secondary">
        <span className="w-8 h-8 rounded-md bg-m3-primary/10 text-m3-primary flex items-center justify-center shrink-0">
          {icon}
        </span>
        <span className="text-xs font-medium truncate">{label}</span>
      </div>
      <p className="mt-3 text-2xl font-semibold tabular-nums tracking-tight text-m3-text">
        {value}
      </p>
      {hint ? <p className="mt-0.5 text-caption">{hint}</p> : null}
    </Surface>
  );
}

export function DataRow({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3">
      <dt className="text-sm text-m3-secondary flex items-center gap-2 min-w-0">
        {icon}
        <span className="min-w-0">
          <span className="block truncate">{label}</span>
          {hint ? <span className="block text-caption font-normal">{hint}</span> : null}
        </span>
      </dt>
      <dd className="text-sm font-semibold tabular-nums text-m3-text shrink-0">{value}</dd>
    </div>
  );
}

export function DistributionRow({
  label,
  value,
  max,
  hint,
  tone = "primary",
}: {
  label: string;
  value: number;
  max: number;
  hint?: string;
  tone?: "primary" | "amber" | "emerald" | "rose";
}) {
  const percentage = max <= 0 ? 0 : Math.round((value / max) * 100);
  const barTone =
    tone === "amber"
      ? "bg-amber-500"
      : tone === "emerald"
        ? "bg-emerald-500"
        : tone === "rose"
          ? "bg-rose-500"
          : "bg-m3-primary";

  return (
    <div className="px-5 py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-sm text-m3-text">{label}</span>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-m3-text">{value}</span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-m3-sidebar">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${barTone}`}
          style={{ width: `${Math.max(percentage, value > 0 ? 3 : 0)}%` }}
        />
      </div>
      {hint ? <p className="mt-1 text-caption">{hint}</p> : null}
    </div>
  );
}

export function MonthlyBarChart({
  months,
  addedLabel,
  updatedLabel,
  locale,
  ariaLabel,
}: {
  months: Array<{ key: string; added: number; updated: number }>;
  addedLabel: string;
  updatedLabel: string;
  locale: string;
  ariaLabel: string;
}) {
  const max = Math.max(1, ...months.flatMap((month) => [month.added, month.updated]));
  const monthFormatter = new Intl.DateTimeFormat(locale, { month: "short" });

  const barHeight = (count: number) => (count === 0 ? 2 : Math.max(6, (count / max) * 100));

  return (
    <div className="px-5 py-4">
      <div className="mb-4 flex flex-wrap items-center gap-4 text-caption">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-m3-primary" aria-hidden="true" />
          {addedLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" aria-hidden="true" />
          {updatedLabel}
        </span>
      </div>

      <div className="flex min-h-40 items-end gap-2" role="group" aria-label={ariaLabel}>
        {months.map((month) => {
          const label = monthFormatter.format(new Date(`${month.key}-01T00:00:00`));
          const total = month.added + month.updated;

          return (
            <div key={month.key} className="flex min-w-10 flex-1 flex-col items-center gap-2">
              <div className="flex h-32 w-full items-end justify-center gap-1">
                <span
                  className="w-2.5 rounded-t-sm bg-m3-primary transition-[height] duration-300"
                  style={{
                    height: `${barHeight(month.added)}%`,
                    opacity: month.added === 0 ? 0.35 : 1,
                  }}
                  title={`${label}: ${month.added} ${addedLabel.toLowerCase()}`}
                />
                <span
                  className="w-2.5 rounded-t-sm bg-amber-500 transition-[height] duration-300"
                  style={{
                    height: `${barHeight(month.updated)}%`,
                    opacity: month.updated === 0 ? 0.35 : 1,
                  }}
                  title={`${label}: ${month.updated} ${updatedLabel.toLowerCase()}`}
                />
              </div>
              <span
                className={`text-[11px] tabular-nums ${
                  total > 0 ? "text-m3-secondary" : "text-m3-secondary/60"
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
