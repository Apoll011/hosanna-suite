// SPDX-License-Identifier: AGPL-3.0-only
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function PreviewLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-card/95 px-2.5 py-1 text-[10px] font-medium tracking-wide text-muted-foreground ring-1 ring-border",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function BrowserFrame({
  title,
  children,
  className,
  label,
}: {
  title: string;
  children: ReactNode;
  className?: string | undefined;
  label?: string | undefined;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl bg-card font-ui shadow-lift ring-1 ring-border",
        className,
      )}
      aria-hidden={label ? undefined : true}
    >
      <div className="flex items-center gap-2 border-b border-border bg-secondary px-3 py-2">
        <span className="flex gap-1.5">
          <i className="h-2.5 w-2.5 rounded-full bg-border" />
          <i className="h-2.5 w-2.5 rounded-full bg-border" />
          <i className="h-2.5 w-2.5 rounded-full bg-border" />
        </span>
        <span className="mx-auto truncate rounded bg-card px-3 py-0.5 text-[10px] text-muted-foreground">
          {title}
        </span>
      </div>
      {children}
      {label ? <PreviewLabel className="absolute right-3 bottom-3">{label}</PreviewLabel> : null}
    </div>
  );
}

export function PhoneFrame({
  children,
  className,
}: {
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <div
      className={cn(
        "relative w-[220px] rounded-[2.2rem] bg-navy p-2 font-ui shadow-lift",
        className,
      )}
    >
      <div className="relative overflow-hidden rounded-[1.8rem] bg-card">
        <div className="mx-auto mt-2 h-4 w-20 rounded-full bg-navy" />
        {children}
      </div>
    </div>
  );
}
