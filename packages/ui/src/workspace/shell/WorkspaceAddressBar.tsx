// SPDX-License-Identifier: AGPL-3.0-only
import { ChevronRight, CornerLeftUp, Menu, Search, X } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils/cn";
import { WorkspaceHeader } from "./WorkspaceFrame";

export interface WorkspaceBreadcrumbItem {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  onSelect?: () => void;
  current?: boolean;
}

export interface WorkspaceAddressSearch {
  value: string;
  placeholder: string;
  label: string;
  clearLabel: string;
  onChange: (value: string) => void;
  tourId?: string;
}

export interface WorkspaceAddressBarProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  breadcrumbs: WorkspaceBreadcrumbItem[];
  breadcrumbLabel: string;
  mobileMenuLabel: string;
  onToggleSidebar: () => void;
  backLabel: string;
  backDisabled?: boolean;
  onBack: () => void;
  search?: WorkspaceAddressSearch;
  context?: ReactNode;
  actions?: ReactNode;
}

export function WorkspaceAddressBar({
  breadcrumbs,
  breadcrumbLabel,
  mobileMenuLabel,
  onToggleSidebar,
  backLabel,
  backDisabled = false,
  onBack,
  search,
  context,
  actions,
  className,
  ...props
}: WorkspaceAddressBarProps) {
  return (
    <WorkspaceHeader className={cn("gap-3", className)} {...props}>
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-m3-primary/30 text-m3-primary transition-colors hover:bg-m3-primary/10 md:hidden"
          aria-label={mobileMenuLabel}
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onBack}
          disabled={backDisabled}
          title={backLabel}
          aria-label={backLabel}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-m3-control-border bg-m3-card text-m3-primary transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-default disabled:opacity-40"
        >
          <CornerLeftUp className="h-4 w-4" aria-hidden="true" />
        </button>
        <nav
          aria-label={breadcrumbLabel}
          className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto rounded-lg border border-m3-border bg-m3-bg px-4 py-2.5 text-[13px] shadow-sm hide-scrollbar"
        >
          {breadcrumbs.map((item, index) => (
            <span key={item.id} className="flex shrink-0 items-center gap-2">
              {index > 0 && (
                <ChevronRight className="h-3.5 w-3.5 text-m3-secondary/40" aria-hidden="true" />
              )}
              {item.current || !item.onSelect ? (
                <span
                  aria-current={item.current ? "page" : undefined}
                  className={cn(
                    "flex cursor-pointer items-center gap-2",
                    item.current
                      ? "font-semibold text-m3-primary"
                      : "font-medium text-m3-secondary",
                  )}
                >
                  {item.icon}
                  {item.label}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={item.onSelect}
                  className="flex cursor-pointer items-center gap-2 rounded-md font-medium text-m3-secondary transition-colors hover:text-m3-text focus-visible:outline-2 focus-visible:outline-m3-primary"
                >
                  {item.icon}
                  {item.label}
                </button>
              )}
            </span>
          ))}
          {context}
        </nav>
      </div>
      <div className="flex w-full min-w-0 items-center justify-end gap-2 overflow-visible md:w-auto md:gap-3">
        {search && (
          <div data-tour={search.tourId} className="relative min-w-0 flex-1 sm:w-64 md:flex-none">
            <input
              type="search"
              value={search.value}
              onChange={(event) => search.onChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") search.onChange("");
              }}
              placeholder={search.placeholder}
              aria-label={search.label}
              className="h-10 w-full rounded-lg border border-m3-control-border bg-m3-card py-2 pl-10 pr-10 text-sm text-m3-text outline-none transition-[border-color,box-shadow] placeholder:text-m3-input focus:border-m3-primary focus:ring-2 focus:ring-m3-primary/20"
            />
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-m3-secondary"
              aria-hidden="true"
            />
            {search.value && (
              <button
                type="button"
                onClick={() => search.onChange("")}
                className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
                aria-label={search.clearLabel}
                title={search.clearLabel}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {actions}
      </div>
    </WorkspaceHeader>
  );
}
