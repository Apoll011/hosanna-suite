// SPDX-License-Identifier: AGPL-3.0-only
import type { HTMLAttributes } from "react";
import { cn } from "../../utils/cn";

type WorkspaceFrameProps = HTMLAttributes<HTMLDivElement>;

export function WorkspaceFrame({ className, ...props }: WorkspaceFrameProps) {
  return (
    <div
      {...props}
      className={cn("flex h-dvh max-h-dvh w-full flex-row overflow-hidden bg-m3-bg", className)}
    />
  );
}

type WorkspaceMainProps = HTMLAttributes<HTMLDivElement>;

export function WorkspaceMain({ className, ...props }: WorkspaceMainProps) {
  return (
    <div
      {...props}
      className={cn(
        "flex h-full min-w-0 flex-1 flex-col overflow-hidden p-2 sm:p-4 md:p-0",
        className,
      )}
    />
  );
}

type WorkspaceSurfaceProps = HTMLAttributes<HTMLElement>;

export function WorkspaceSurface({ className, ...props }: WorkspaceSurfaceProps) {
  return (
    <section
      {...props}
      className={cn(
        "flex h-full flex-1 flex-col overflow-hidden rounded-xl border border-m3-border bg-m3-card shadow-lg transition-colors duration-300 md:rounded-none md:border-none md:shadow-none",
        className,
      )}
    />
  );
}

type WorkspaceHeaderProps = HTMLAttributes<HTMLElement>;

export function WorkspaceHeader({ className, ...props }: WorkspaceHeaderProps) {
  return (
    <header
      {...props}
      className={cn(
        "relative flex flex-col items-center justify-between gap-3 border-b border-m3-border/50 bg-m3-sidebar/40 p-3 sm:gap-4 sm:p-4 md:flex-row",
        className,
      )}
    />
  );
}
