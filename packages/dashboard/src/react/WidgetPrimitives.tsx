import type { ReactNode } from "react";

export function WidgetHeader({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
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
}: {
  href: string;
  label: string;
}) {
  const className =
    "inline-flex shrink-0 items-center gap-1 text-xs font-medium text-m3-primary hover:underline";
  return (
    <a href={href} className={className}>
      {label}
      <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M5 11 11 5M6 5h5v5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </a>
  );
}

export function WidgetErrorBox({
  message,
  action,
}: {
  message: string;
  action?: ReactNode;
}) {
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

export function SkeletonLine({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded bg-m3-border/45 motion-reduce:animate-none ${className}`}
    />
  );
}
