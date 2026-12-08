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
        "flex h-full min-w-0 flex-1 flex-col overflow-hidden p-0 sm:p-4 md:p-0",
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
        "flex h-full flex-1 flex-col overflow-hidden rounded-none border-0 bg-m3-card shadow-none transition-colors duration-300 sm:rounded-xl sm:border sm:border-m3-border sm:shadow-lg md:rounded-none md:border-none md:shadow-none",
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
        "relative flex flex-row items-center justify-between gap-1 border-b border-m3-border/50 bg-m3-sidebar/40 p-1 sm:gap-3 sm:p-3",
        className,
      )}
    />
  );
}
