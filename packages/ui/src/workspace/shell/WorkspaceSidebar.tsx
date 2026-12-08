// SPDX-License-Identifier: AGPL-3.0-only
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePresence } from "../../hooks/usePresence";
import { cn } from "../../utils/cn";
import { sharedUiT, type Language } from "../../utils/i18n";

export interface WorkspaceSidebarItem {
  id: string;
  label: ReactNode;
  icon: ReactNode;
  active: boolean;
  onSelect: () => void;
  badge?: ReactNode;
  title?: string;
  ariaLabel?: string;
  tourId?: string;
}

export interface WorkspaceSidebarProps extends Omit<HTMLAttributes<HTMLElement>, "content"> {
  appName: string;
  logo: ReactNode;
  logoAlt: string;
  open: boolean;
  collapsed: boolean;
  onDismiss: () => void;
  onToggleCollapse: () => void;
  collapseLabel: string;
  expandLabel: string;
  navigationLabel: string;
  navItems: WorkspaceSidebarItem[];
  headerContent?: ReactNode;
  content?: ReactNode;
  footerContent?: ReactNode;
  language?: Language;
}

export function WorkspaceSidebar({
  appName,
  logo,
  logoAlt,
  open,
  collapsed,
  onDismiss,
  onToggleCollapse,
  collapseLabel,
  expandLabel,
  navigationLabel,
  navItems,
  headerContent,
  content,
  footerContent,
  language,
  className,
  ...props
}: WorkspaceSidebarProps) {
  const mounted = usePresence(open, 240);
  const t = sharedUiT(language);
  return (
    <>
      {mounted && (
        <button
          type="button"
          aria-label={t("common.closeNavigation")}
          onClick={onDismiss}
          className={cn(
            "fixed inset-0 z-40 bg-m3-text/40 backdrop-blur-sm transition-opacity duration-200 md:hidden",
            open ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        />
      )}
      <aside
        {...props}
        data-state={open ? "open" : "closed"}
        data-collapsed={collapsed || undefined}
        className={cn(
          "w-72 shrink-0 select-none flex-col gap-1 border-r border-m3-border p-4 transition-[width] duration-[320ms] [transition-timing-function:cubic-bezier(.2,.8,.2,1)]",
          "absolute inset-y-0 left-0 z-50 flex bg-m3-sidebar shadow-lg transition-[transform,opacity,width] duration-[320ms] [transition-timing-function:cubic-bezier(.2,.8,.2,1)] md:relative md:z-30 md:translate-x-0 md:opacity-100 md:pointer-events-auto md:bg-m3-sidebar/30 md:shadow-none",
          open ? "translate-x-0 opacity-100" : "-translate-x-full opacity-0 pointer-events-none",
          collapsed ? "md:w-20" : "md:w-72",
          className,
        )}
      >
        <header className="mb-4 mt-2 flex min-w-0 items-center gap-3 select-none">
          <button
            type="button"
            onClick={onToggleCollapse}
            disabled={!collapsed}
            title={collapsed ? expandLabel : undefined}
            aria-label={collapsed ? expandLabel : undefined}
            className={cn(
              "group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-m3-border/50 bg-m3-card text-m3-secondary shadow-sm transition-colors",
              collapsed && "cursor-pointer hover:bg-m3-hover hover:text-m3-text",
            )}
          >
            <span
              role="img"
              aria-label={logoAlt}
              className="h-10 w-10 transition-opacity group-hover:opacity-90"
            >
              {logo}
            </span>
            {collapsed && (
              <span className="pointer-events-none absolute inset-0 grid place-items-center bg-m3-card/80 opacity-0 transition-opacity group-hover:opacity-100">
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </span>
            )}
          </button>
          <div
            className={cn(
              "flex min-w-0 flex-1 items-center justify-between gap-1 overflow-hidden whitespace-nowrap transition-[opacity,max-width,transform] duration-300 [transition-timing-function:cubic-bezier(.2,.8,.2,1)]",
              collapsed
                ? "max-w-60 translate-x-0 opacity-100 md:pointer-events-none md:max-w-0 md:-translate-x-2 md:opacity-0"
                : "max-w-60 translate-x-0 opacity-100",
            )}
          >
            <div className="flex min-w-0 flex-1 flex-col items-start">
              <h1 className="w-full truncate font-display text-title font-semibold leading-none text-m3-text">
                {appName}
              </h1>
              {headerContent}
            </div>
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text md:flex"
              title={collapseLabel}
              aria-label={collapseLabel}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>
        <nav aria-label={navigationLabel} className="flex min-h-0 flex-1 flex-col gap-1">
          {navItems.map((item) => (
            <WorkspaceNavItem
              key={item.id}
              data-tour={item.tourId}
              icon={item.icon}
              label={item.label}
              active={item.active}
              collapsed={collapsed}
              badge={item.badge}
              title={item.title}
              aria-label={item.ariaLabel}
              onClick={item.onSelect}
            />
          ))}
          {content}
        </nav>
        {footerContent}
      </aside>
    </>
  );
}

interface WorkspaceNavItemProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: ReactNode;
  label: ReactNode;
  active?: boolean;
  collapsed?: boolean;
  badge?: ReactNode;
}

export function WorkspaceNavItem({
  icon,
  label,
  active = false,
  collapsed = false,
  badge,
  className,
  title,
  ...props
}: WorkspaceNavItemProps) {
  return (
    <button
      {...props}
      type={props.type ?? "button"}
      title={title ?? (collapsed ? String(label) : undefined)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary",
        active
          ? "bg-m3-primary/10 text-m3-primary"
          : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text",
        className,
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className={cn(
            "flex h-5 w-5 shrink-0 items-center justify-center",
            active ? "text-m3-primary" : "text-m3-secondary group-hover:text-m3-text",
          )}
        >
          {icon}
        </span>
        <span
          className={cn(
            "truncate overflow-hidden whitespace-nowrap transition-[opacity,max-width,transform] duration-300 [transition-timing-function:cubic-bezier(.2,.8,.2,1)]",
            collapsed
              ? "max-w-35 translate-x-0 opacity-100 md:pointer-events-none md:max-w-0 md:-translate-x-2 md:opacity-0"
              : "max-w-35 translate-x-0 opacity-100",
          )}
        >
          {label}
        </span>
      </span>
      {badge != null && (
        <span
          className={cn(
            "shrink-0 overflow-hidden transition-[opacity,max-width] duration-300 [transition-timing-function:cubic-bezier(.2,.8,.2,1)]",
            collapsed
              ? "max-w-15 opacity-100 md:pointer-events-none md:max-w-0 md:opacity-0"
              : "max-w-15 opacity-100",
          )}
        >
          {badge}
        </span>
      )}
    </button>
  );
}
