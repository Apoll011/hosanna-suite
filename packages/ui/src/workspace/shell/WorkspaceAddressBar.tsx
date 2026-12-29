// SPDX-License-Identifier: AGPL-3.0-only
import { ChevronRight, CornerLeftUp, Menu, MoreHorizontal, Search, X } from "lucide-react";
import type { DragEvent, HTMLAttributes, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { usePresence } from "../../hooks/usePresence";
import { cn } from "../../utils/cn";
import { WorkspaceHeader } from "./WorkspaceFrame";

export interface WorkspaceBreadcrumbItem {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  onSelect?: () => void;
  current?: boolean;
  isDropTarget?: boolean;
  isDropDisabled?: boolean;
  onDragOver?: (event: DragEvent<HTMLButtonElement>) => void;
  onDragLeave?: (event: DragEvent<HTMLButtonElement>) => void;
  onDrop?: (event: DragEvent<HTMLButtonElement>) => void;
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
  secondaryActions?: ReactNode;
  moreLabel?: string;
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window === "undefined" ? false : window.matchMedia(query).matches,
  );

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);

  return matches;
}

interface SearchFieldProps {
  search: WorkspaceAddressSearch;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  className?: string;
}

function SearchField({ search, inputRef, className }: SearchFieldProps) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <input
        ref={inputRef}
        type="search"
        value={search.value}
        onChange={(event) => search.onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") search.onChange("");
        }}
        placeholder={search.placeholder}
        aria-label={search.label}
        className="h-11 w-full rounded-lg border border-m3-control-border bg-m3-card py-2 pl-10 pr-10 text-sm text-m3-text outline-none transition-[border-color,box-shadow] placeholder:text-m3-input focus:border-m3-primary focus:ring-2 focus:ring-m3-primary/20 md:h-10"
      />
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-m3-secondary"
        aria-hidden="true"
      />
      {search.value && (
        <button
          type="button"
          onClick={() => search.onChange("")}
          className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
          aria-label={search.clearLabel}
          title={search.clearLabel}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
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
  secondaryActions,
  moreLabel,
  className,
  ...props
}: WorkspaceAddressBarProps) {
  const inlineSearch = useMediaQuery("(min-width: 1200px)");
  const compactCrumbs = useMediaQuery("(max-width: 767px)");
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreMounted = usePresence(moreOpen, 180);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) setMoreOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const frame = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [searchOpen]);

  useEffect(() => {
    if (inlineSearch) setSearchOpen(false);
  }, [inlineSearch]);

  const visibleCrumbs = compactCrumbs ? breadcrumbs.slice(-1) : breadcrumbs;

  return (
    <WorkspaceHeader className={cn("gap-2 sm:gap-3", className)} {...props}>
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-m3-primary/30 text-m3-primary transition-colors hover:bg-m3-primary/10 md:hidden"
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
          className="hidden h-11 w-11 shrink-0 place-items-center rounded-lg border border-m3-control-border bg-m3-card text-m3-primary transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-default disabled:opacity-40 sm:grid md:h-10 md:w-10"
        >
          <CornerLeftUp className="h-4 w-4" aria-hidden="true" />
        </button>
        <nav
          aria-label={breadcrumbLabel}
          className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto rounded-lg border border-m3-border bg-m3-bg px-2.5 py-2 text-[13px] shadow-sm hide-scrollbar max-[479px]:hidden sm:gap-2 sm:px-3 sm:py-2.5"
        >
          {visibleCrumbs.map((item, index) => {
            const isCurrent = item.current || !item.onSelect;
            const content = (
              <>
                {item.icon}
                <span className="min-w-0 truncate">{item.label}</span>
              </>
            );
            return (
              <span
                key={item.id}
                className={cn(
                  "flex min-w-0 items-center gap-1.5 sm:gap-2",
                  !compactCrumbs && "shrink-0",
                )}
              >
                {index > 0 && (
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-m3-secondary/40"
                    aria-hidden="true"
                  />
                )}
                {isCurrent ? (
                  <span
                    aria-current={item.current ? "page" : undefined}
                    className={cn(
                      "flex min-w-0 items-center gap-1.5 sm:gap-2",
                      item.current
                        ? "font-semibold text-m3-primary"
                        : "font-medium text-m3-secondary",
                    )}
                  >
                    {content}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={item.onSelect}
                    onDragOver={item.onDragOver}
                    onDragLeave={item.onDragLeave}
                    onDrop={item.onDrop}
                    className={cn(
                      "flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md font-medium text-m3-secondary transition-colors hover:text-m3-text focus-visible:outline-2 focus-visible:outline-m3-primary sm:gap-2",
                      item.onDrop && "-mx-1.5 -my-0.5 px-1.5 py-0.5",
                      item.isDropTarget &&
                        !item.isDropDisabled &&
                        "bg-m3-primary/15 text-m3-primary ring-2 ring-m3-primary/40",
                      item.isDropDisabled && "cursor-not-allowed opacity-40",
                    )}
                  >
                    {content}
                  </button>
                )}
              </span>
            );
          })}
          {context}
        </nav>
        <div className="hidden min-w-0 flex-1 items-center gap-2 max-[479px]:flex sm:hidden">
          {breadcrumbs.at(-1)?.icon}
          <span className="truncate text-sm font-semibold text-m3-text">
            {breadcrumbs.at(-1)?.label}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-2 md:gap-3">
        {search && !inlineSearch && (
          <button
            type="button"
            data-tour={search.tourId}
            onClick={() => setSearchOpen((current) => !current)}
            aria-label={search.label}
            aria-expanded={searchOpen}
            className={cn(
              "relative grid h-11 w-11 shrink-0 place-items-center rounded-lg border transition-colors md:h-10 md:w-10",
              search.value
                ? "border-m3-primary/40 bg-m3-primary/10 text-m3-primary"
                : "border-m3-control-border bg-m3-card text-m3-secondary hover:bg-m3-hover hover:text-m3-text",
            )}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {search.value && (
              <span
                className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-m3-primary"
                aria-hidden="true"
              />
            )}
          </button>
        )}
        {search && inlineSearch && (
          <SearchField
            search={search}
            inputRef={searchInputRef}
            className="w-52 shrink-0 lg:w-64"
          />
        )}
        {secondaryActions && (
          <>
            <div className="hidden shrink-0 items-center gap-1 md:flex md:gap-2">
              {secondaryActions}
            </div>
            <div ref={moreRef} className="relative shrink-0 md:hidden">
              <button
                type="button"
                onClick={() => setMoreOpen((current) => !current)}
                aria-label={moreLabel}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                className="grid h-10 w-10 place-items-center rounded-lg border border-m3-control-border bg-m3-card text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text sm:h-11 sm:w-11"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </button>
              {moreMounted && (
                <div
                  role="menu"
                  aria-label={moreLabel}
                  onClickCapture={() => setMoreOpen(false)}
                  style={{ transformOrigin: "top right" }}
                  className={cn(
                    "absolute right-0 top-full z-40 mt-1 flex items-center gap-1 rounded-[var(--radius-xl)] border border-m3-border bg-m3-card p-1.5 shadow-[var(--shadow-lg)]",
                    moreOpen ? "hosanna-surface-enter" : "hosanna-surface-exit pointer-events-none",
                  )}
                >
                  {secondaryActions}
                </div>
              )}
            </div>
          </>
        )}
        {actions}
      </div>
      {search && searchOpen && !inlineSearch && (
        <div className="absolute inset-0 z-30 flex items-center gap-2 border-b border-m3-border bg-m3-sidebar/95 px-2 backdrop-blur-sm">
          <SearchField search={search} inputRef={searchInputRef} className="min-w-0 flex-1" />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            aria-label={search.clearLabel}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </WorkspaceHeader>
  );
}
