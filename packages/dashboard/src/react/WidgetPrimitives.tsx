import { Badge, Button } from "@hosanna/ui/primitives";
import type { ReactNode } from "react";

export type WidgetAction = {
  label: string;
  href?: string;
  onClick?: () => void;
};

export function WidgetHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <header className="mb-2 flex items-center justify-between gap-2">
      <h2 className="truncate text-title">{title}</h2>
      {action}
    </header>
  );
}

export function WidgetHeaderLink({
  href,
  label,
  onClick,
}: {
  href: string;
  label: string;
  onClick?: () => void;
}) {
  const className =
    "inline-flex shrink-0 items-center gap-1 text-xs font-medium text-m3-primary hover:underline";
  return (
    <a
      href={href}
      onClick={
        onClick
          ? (event) => {
              if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={className}
    >
      {label}
      <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M5 11 11 5M6 5h5v5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </a>
  );
}

export function WidgetActionControl({
  action,
  variant = "link",
  size = "md",
  className = "",
  trailingIcon,
}: {
  action: WidgetAction;
  variant?: "primary" | "outline" | "link";
  size?: "sm" | "md";
  className?: string;
  trailingIcon?: ReactNode;
}) {
  if (action.href) {
    const baseClasses =
      variant === "primary"
        ? "inline-flex items-center justify-center gap-1.5 rounded-lg bg-m3-primary px-3 py-1.5 min-h-8 text-xs font-semibold text-m3-on-primary shadow-sm transition-colors hover:bg-m3-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
        : variant === "outline"
          ? "inline-flex items-center justify-center gap-1.5 rounded-lg border border-m3-control-border px-3 py-1.5 min-h-8 text-xs font-semibold text-m3-text transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
          : "inline-flex min-h-8 items-center gap-1 rounded-md text-xs font-semibold text-m3-primary underline-offset-2 hover:text-m3-primary-dark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary";
    return (
      <a
        href={action.href}
        onClick={
          action.onClick
            ? (event) => {
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                  event.preventDefault();
                  action.onClick?.();
                }
              }
            : undefined
        }
        className={`${baseClasses} ${className}`}
      >
        {action.label}
        {trailingIcon}
      </a>
    );
  }
  return (
    <Button variant={variant} size={size} className={className} onClick={action.onClick}>
      {action.label}
      {trailingIcon}
    </Button>
  );
}

export function WidgetErrorBox({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-2 rounded-md border border-m3-danger/25 bg-m3-danger/5 px-3 py-2.5 text-sm text-m3-danger"
    >
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 4.5v4M8 11h.01" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <span className="flex-1">{message}</span>
      {action}
    </div>
  );
}

export function WidgetDataError({
  message,
  retryLabel,
  onRetry,
}: {
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <WidgetErrorBox
      message={message}
      action={
        onRetry && retryLabel ? (
          <Button variant="outline" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        ) : undefined
      }
    />
  );
}

export function WidgetLoadingRows({ count = 2 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="space-y-2">
          <div className="h-4 w-2/3 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

export function WidgetDateTile({
  dateKey,
  daysFromToday,
  locale,
  todayLabel,
  tomorrowLabel,
  size = "md",
}: {
  dateKey: string;
  daysFromToday: number;
  locale: string;
  todayLabel: string;
  tomorrowLabel: string;
  size?: "sm" | "md";
}) {
  const date = new Date(`${dateKey}T00:00:00`);
  const weekday = date
    .toLocaleDateString(locale, { weekday: "short" })
    .replace(/\.$/, "")
    .slice(0, 3);
  const label = daysFromToday === 0 ? todayLabel : daysFromToday === 1 ? tomorrowLabel : weekday;
  const compact = size === "sm";
  return (
    <span
      className={`flex shrink-0 flex-col items-center rounded-lg border border-m3-border bg-m3-card text-center shadow-sm ${
        compact ? "w-11 px-0.5 py-1" : "w-14 px-1 py-2"
      }`}
      aria-hidden="true"
    >
      <span
        className={`font-semibold uppercase text-m3-primary ${
          compact ? "text-[0.5rem] tracking-[0.06em]" : "text-[0.625rem] tracking-[0.12em]"
        }`}
      >
        {label}
      </span>
      <span
        className={`font-semibold leading-tight tabular-nums text-m3-text ${
          compact ? "text-sm" : "text-2xl leading-none"
        }`}
      >
        {date.getDate()}
      </span>
      <span
        className={`font-semibold uppercase tracking-[0.1em] text-m3-secondary ${
          compact ? "text-[0.5625rem]" : "text-[0.625rem] tracking-[0.12em]"
        } ${compact ? "" : "mt-1"}`}
      >
        {date.toLocaleDateString(locale, { month: "short" })}
      </span>
    </span>
  );
}

export function WidgetServiceStatusBadge({
  status,
  draftLabel,
  publishedLabel,
}: {
  status: "draft" | "published";
  draftLabel: string;
  publishedLabel: string;
}) {
  return (
    <Badge variant={status === "draft" ? "warning" : "success"}>
      {status === "draft" ? draftLabel : publishedLabel}
    </Badge>
  );
}

export function WidgetStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex min-w-0 flex-col justify-center rounded-lg border border-m3-border/60 bg-m3-sidebar/40 px-2.5 py-2">
      <p className="truncate text-base font-semibold leading-tight tabular-nums text-m3-text">
        {value}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[0.6875rem] leading-tight text-m3-secondary">
        {label}
      </p>
    </div>
  );
}

export function WidgetEmptyBox({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-m3-border bg-m3-sidebar/40 px-3 py-4 text-center">
      <div className="mb-2.5 rounded-md bg-m3-hover p-2 text-m3-secondary" aria-hidden>
        {icon}
      </div>
      <p className="text-sm font-medium text-m3-text">{title}</p>
      {description ? <p className="mt-1 max-w-xs text-caption">{description}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function WidgetEmptyState({
  icon,
  badgeIcon,
  tone = "neutral",
  size = "md",
  title,
  description,
  action,
  className = "",
}: {
  icon: ReactNode;
  badgeIcon?: ReactNode;
  tone?: "neutral" | "success";
  size?: "sm" | "md";
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  const compact = size === "sm";
  return (
    <div
      className={`flex min-h-0 flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-m3-border bg-m3-sidebar/40 text-center ${
        compact ? "gap-2.5 px-4 py-4" : "gap-4 px-5 py-6"
      } ${className}`}
    >
      <div className={`relative ${compact ? "w-12" : "w-16"}`} aria-hidden="true">
        <div
          className={`rounded-lg border border-m3-border bg-m3-card shadow-sm ${
            compact ? "p-1.5" : "p-2"
          }`}
        >
          <div className={`flex items-center justify-between ${compact ? "mb-1" : "mb-1.5"}`}>
            <span className={`rounded-full bg-m3-hover ${compact ? "h-1 w-5" : "h-1.5 w-6"}`} />
            <span
              className={`rounded-full ${compact ? "h-1 w-1" : "h-1.5 w-1.5"} ${
                tone === "success" ? "bg-m3-success/70" : "bg-m3-primary/60"
              }`}
            />
          </div>
          <div className={compact ? "space-y-0.5" : "space-y-1"}>
            <span className="block h-1.5 w-full rounded-full bg-m3-hover" />
            <span className="block h-1.5 w-4/5 rounded-full bg-m3-hover" />
            <span className="block h-1.5 w-3/5 rounded-full bg-m3-hover" />
          </div>
        </div>
        <span
          className={`absolute flex items-center justify-center rounded-full text-white shadow-sm ${
            compact ? "-bottom-1.5 -right-1.5 h-6 w-6" : "-bottom-2 -right-2 h-7 w-7"
          } ${tone === "success" ? "bg-m3-success" : "bg-m3-primary"}`}
        >
          {badgeIcon ?? icon}
        </span>
      </div>
      <div className={compact ? "max-w-64" : "max-w-80"}>
        <p className={`font-semibold text-m3-text ${compact ? "text-xs" : "text-sm"}`}>{title}</p>
        {description ? (
          <p
            className={`mt-1 text-pretty ${compact ? "text-[0.6875rem] leading-snug" : "text-caption"}`}
          >
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function SkeletonLine({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded bg-m3-border/45 motion-reduce:animate-none ${className}`}
    />
  );
}
