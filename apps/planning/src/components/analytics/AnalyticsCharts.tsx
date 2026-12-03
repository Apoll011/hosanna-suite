/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Surface } from "@hosanna/ui";
import React from "react";

export function AnalyticsStat({
  value,
  label,
  hint,
  icon,
  active = false,
  onClick,
}: {
  value: string;
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
}) {
  const content = (
    <>
      <div className="flex items-center gap-2 text-m3-secondary">
        {icon}
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-m3-text">
        {value}
      </p>
      {hint ? <p className="mt-0.5 text-caption">{hint}</p> : null}
    </>
  );

  const className = `rounded-md border p-4 text-left transition-colors ${
    active
      ? "border-m3-primary bg-m3-primary/10"
      : "border-m3-border bg-m3-card hover:border-m3-primary/40"
  }`;

  if (!onClick) return <div className={className}>{content}</div>;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${className} cursor-pointer`}
    >
      {content}
    </button>
  );
}

export function ActivityChart({
  buckets,
  selectedKey,
  onSelect,
  locale,
  labels,
}: {
  buckets: Array<{ key: string; services: number; events: number }>;
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
  locale: string;
  labels: { services: string; events: string; aria: string };
}) {
  const max = Math.max(1, ...buckets.flatMap((bucket) => [bucket.services, bucket.events]));
  const monthFormatter = new Intl.DateTimeFormat(locale, { month: "short", year: "2-digit" });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-caption">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-m3-primary" aria-hidden="true" />
          {labels.services}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" aria-hidden="true" />
          {labels.events}
        </span>
      </div>

      <div
        className="flex min-h-44 items-end gap-1.5 overflow-x-auto pb-1"
        role="group"
        aria-label={labels.aria}
      >
        {buckets.map((bucket) => {
          const selected = selectedKey === bucket.key;
          const month = monthFormatter.format(new Date(`${bucket.key}-01T00:00:00`));
          const total = bucket.services + bucket.events;
          return (
            <button
              key={bucket.key}
              type="button"
              onClick={() => onSelect(selected ? null : bucket.key)}
              aria-pressed={selected}
              aria-label={`${month}: ${bucket.services} ${labels.services}, ${bucket.events} ${labels.events}`}
              className={`group flex min-w-11 flex-1 cursor-pointer flex-col items-center gap-2 rounded-md px-1 pt-2 pb-1 transition-colors ${
                selected ? "bg-m3-primary/10" : "hover:bg-m3-sidebar/70"
              }`}
            >
              <div className="flex h-32 w-full items-end justify-center gap-1">
                <span
                  className="w-2.5 rounded-t-sm bg-m3-primary transition-[height] duration-300"
                  style={{
                    height: `${bucket.services === 0 ? 2 : Math.max(6, (bucket.services / max) * 100)}%`,
                    opacity: total === 0 ? 0.35 : 1,
                  }}
                />
                <span
                  className="w-2.5 rounded-t-sm bg-amber-500 transition-[height] duration-300"
                  style={{
                    height: `${bucket.events === 0 ? 2 : Math.max(6, (bucket.events / max) * 100)}%`,
                    opacity: total === 0 ? 0.35 : 1,
                  }}
                />
              </div>
              <span
                className={`text-[11px] tabular-nums ${
                  selected ? "font-semibold text-m3-primary" : "text-m3-secondary"
                }`}
              >
                {month}
              </span>
            </button>
          );
        })}
      </div>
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
    <div className="py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-sm text-m3-text">{label}</span>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-m3-text">{value}</span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-m3-sidebar">
        <div
          className={`h-full rounded-full ${barTone}`}
          style={{ width: `${Math.max(percentage, value > 0 ? 3 : 0)}%` }}
        />
      </div>
      {hint ? <p className="mt-1 text-caption">{hint}</p> : null}
    </div>
  );
}

export function AnalyticsEmpty({
  icon,
  title,
  description,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      {icon}
      <p className="text-sm font-semibold text-m3-text">{title}</p>
      <p className="max-w-md text-caption">{description}</p>
    </div>
  );
}

export function AnalyticsPanel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Surface padding="none" className={`overflow-hidden ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-m3-border px-5 py-4">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-m3-text">{title}</h3>
          {description ? <p className="mt-1 text-caption">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </Surface>
  );
}
