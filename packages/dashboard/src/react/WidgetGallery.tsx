import { Button } from "@hosanna/ui/primitives";
import { useFocusTrap } from "@hosanna/ui/hooks";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ChartColumn,
  ChartColumnIncreasing,
  ChartNoAxesColumnIncreasing,
  ChartPie,
  ChartSpline,
  Check,
  Church,
  CircleCheck,
  ClipboardCheck,
  Clock,
  CreditCard,
  Folder,
  HardDrive,
  HeartPulse,
  Layers,
  LayoutGrid,
  ListChecks,
  ListMusic,
  Mail,
  Music,
  Plus,
  Puzzle,
  Search,
  ShieldCheck,
  Star,
  Tags,
  Trash2,
  TrendingUp,
  User,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { DashboardLayout, WidgetDefinition, WidgetInstance } from "../core/index.js";
import type { WidgetRenderers } from "./Dashboard.js";

const WIDGET_ICONS: Record<string, LucideIcon> = {
  bell: Bell,
  building: Building2,
  calendar: CalendarDays,
  "calendar-clock": CalendarClock,
  "calendar-days": CalendarDays,
  "calendar-range": CalendarRange,
  "chart-column": ChartColumn,
  "chart-column-increasing": ChartColumnIncreasing,
  "chart-no-axes-column-increasing": ChartNoAxesColumnIncreasing,
  "chart-pie": ChartPie,
  "chart-spline": ChartSpline,
  church: Church,
  "circle-check": CircleCheck,
  "clipboard-check": ClipboardCheck,
  clock: Clock,
  "credit-card": CreditCard,
  folder: Folder,
  grid: LayoutGrid,
  "hard-drive": HardDrive,
  "heart-pulse": HeartPulse,
  layers: Layers,
  "list-checks": ListChecks,
  "list-music": ListMusic,
  mail: Mail,
  music: Music,
  "shield-check": ShieldCheck,
  star: Star,
  tags: Tags,
  trash: Trash2,
  "trending-up": TrendingUp,
  user: User,
  "user-check": UserCheck,
  users: Users,
};

export type WidgetGalleryProps<TApp extends { id: string }> = {
  isOpen: boolean;
  title: string;
  labels: {
    all: string;
    search: string;
    noResults: string;
    previewHint: string;
    add: string;
    added: string;
    description?: string;
    preview?: string;
    close?: string;
  };
  widgets: readonly WidgetDefinition[];
  draft: DashboardLayout | null;
  apps: readonly TApp[];
  renderers: WidgetRenderers;
  translate: (key: string) => string;
  onClose: () => void;
  onAddWidget: (widgetId: string) => void;
  renderPreview?: (content: ReactNode, apps: readonly TApp[]) => ReactNode;
};

function widgetGroup(widget: WidgetDefinition) {
  return widget.group ?? `suite.apps.${widget.app}.name`;
}

function WidgetIcon({ name, className }: { name: string; className?: string }) {
  const Icon = WIDGET_ICONS[name] ?? Puzzle;
  return <Icon className={className} aria-hidden="true" />;
}

export function WidgetGallery<TApp extends { id: string }>({
  isOpen,
  title,
  labels,
  widgets,
  draft,
  apps,
  renderers,
  translate,
  onClose,
  onAddWidget,
  renderPreview,
}: WidgetGalleryProps<TApp>) {
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rendered, setRendered] = useState(isOpen);
  const [shown, setShown] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const groupIdPrefix = useId();

  const sections = useMemo(
    () => [...new Set(widgets.map((widget) => widgetGroup(widget)))],
    [widgets],
  );
  const sectionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const widget of widgets) {
      const group = widgetGroup(widget);
      counts.set(group, (counts.get(group) ?? 0) + 1);
    }
    return counts;
  }, [widgets]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return widgets.filter((widget) => {
      const group = widgetGroup(widget);
      if (section !== "all" && group !== section) return false;
      if (!needle) return true;
      const values = [
        translate(widget.title),
        translate(widget.description),
        translate(group),
        ...(widget.searchPatterns ?? []).map(translate),
      ];
      return values.some((value) => value.toLowerCase().includes(needle));
    });
  }, [widgets, section, query, translate]);
  const grouped = useMemo(() => {
    const groups = new Map<string, WidgetDefinition[]>();
    for (const widget of filtered) {
      const group = widgetGroup(widget);
      const existing = groups.get(group);
      if (existing) existing.push(widget);
      else groups.set(group, [widget]);
    }
    return [...groups.entries()];
  }, [filtered]);
  const selected = filtered.find((widget) => widget.id === selectedId) ?? filtered[0] ?? null;

  useFocusTrap(isOpen, dialogRef, { focusPanel: true });

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setSection("all");
  }, [isOpen]);

  useEffect(() => {
    if (section !== "all" && !sections.includes(section)) setSection("all");
  }, [section, sections]);

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      const frame = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(frame);
    }
    setShown(false);
    const timer = window.setTimeout(() => setRendered(false), 200);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (!selected || !filtered.some((widget) => widget.id === selectedId)) {
      setSelectedId(filtered[0]?.id ?? null);
    }
  }, [filtered, isOpen, selected, selectedId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!rendered) return null;

  const added = (widget: WidgetDefinition) =>
    Boolean(widget.singleton && draft?.items.some((item) => item.widget === widget.id));
  const instance: WidgetInstance | null = selected
    ? {
        instanceId: `preview:${selected.id}`,
        widget: selected.id,
        x: 0,
        y: 0,
        ...selected.defaultSize,
        ...(selected.config?.defaults ? { config: { ...selected.config.defaults } } : {}),
        ...(selected.config?.version ? { configVersion: selected.config.version } : {}),
      }
    : null;
  const Renderer = selected ? renderers[selected.id] : null;
  const preview = Renderer && instance ? <Renderer instance={instance} /> : null;
  const closeLabel = labels.close ?? "Close";
  const previewLabel = labels.preview ?? "Preview";
  const totalCount = widgets.length;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-stretch justify-center overscroll-contain bg-m3-bg/75 backdrop-blur-sm transition-opacity duration-200 [transition-timing-function:cubic-bezier(.2,.8,.2,1)] sm:items-center sm:p-5 ${
        shown ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col overflow-hidden border-0 bg-m3-card shadow-lg outline-none transition-all duration-200 [transition-timing-function:cubic-bezier(.2,.8,.2,1)] sm:h-auto sm:max-h-[min(90vh,800px)] sm:max-w-6xl sm:rounded-2xl sm:border sm:border-m3-border ${
          shown ? "scale-100 opacity-100" : "scale-[0.98] opacity-0"
        }`}
      >
        <header className="shrink-0 border-b border-m3-border/60">
          <div className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
            <div className="flex min-w-0 items-start gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-m3-primary-light text-m3-primary"
                aria-hidden="true"
              >
                <LayoutGrid className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id={titleId} className="text-title text-m3-text">
                    {title}
                  </h2>
                  <span
                    className="inline-flex min-w-5 items-center justify-center rounded-full bg-m3-sidebar px-2 py-0.5 text-caption tabular-nums text-m3-secondary"
                    aria-live="polite"
                  >
                    {filtered.length === totalCount
                      ? totalCount
                      : `${filtered.length} / ${totalCount}`}
                  </span>
                </div>
                {labels.description ? (
                  <p className="mt-0.5 text-caption">{labels.description}</p>
                ) : null}
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={closeLabel}
              title={closeLabel}
              onClick={onClose}
              className="shrink-0 rounded-full"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>

          <div className="flex flex-col gap-2.5 px-4 py-3 sm:px-6 sm:py-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative sm:max-w-xs sm:flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-m3-secondary"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={labels.search}
                  aria-label={labels.search}
                  className="h-9 w-full rounded-lg border border-m3-border bg-m3-bg/50 pl-9 pr-3 text-sm text-m3-text placeholder:text-m3-secondary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary"
                />
              </div>
              <nav
                className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:ml-auto"
                aria-label={labels.all}
              >
                {[
                  ["all", labels.all, totalCount] as const,
                  ...sections.map(
                    (key) => [key, translate(key), sectionCounts.get(key) ?? 0] as const,
                  ),
                ].map(([key, label, count]) => {
                  const active = section === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSection(key)}
                      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary ${
                        active
                          ? "border-m3-primary bg-m3-primary text-m3-on-primary"
                          : "border-m3-border bg-m3-card text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
                      }`}
                    >
                      {label}
                      <span
                        className={`text-[0.625rem] tabular-nums ${
                          active ? "text-m3-on-primary/70" : "text-m3-secondary"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain md:flex-row md:overflow-hidden">
          <div className="min-w-0 flex-1 md:min-h-0 md:overflow-y-auto md:overscroll-contain">
            <div className="px-4 py-4 sm:px-6 sm:py-5">
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-m3-border bg-m3-sidebar/30 px-6 py-12 text-center">
                  <span
                    className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-m3-hover text-m3-secondary"
                    aria-hidden="true"
                  >
                    <Search className="h-4 w-4" />
                  </span>
                  <p className="text-sm font-medium text-m3-text">{labels.noResults}</p>
                </div>
              ) : (
                grouped.map(([group, items], index) => (
                  <section
                    key={group}
                    className="mb-5 last:mb-0"
                    aria-labelledby={`${groupIdPrefix}-group-${index}`}
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <h3
                        id={`${groupIdPrefix}-group-${index}`}
                        className="text-label uppercase tracking-[0.08em] text-m3-secondary"
                      >
                        {translate(group)}
                      </h3>
                      <span className="text-caption tabular-nums text-m3-secondary">
                        {items.length}
                      </span>
                      <span className="h-px flex-1 bg-m3-border/60" aria-hidden="true" />
                    </div>
                    <ul className="grid gap-2.5 sm:grid-cols-2">
                      {items.map((widget) => {
                        const isSelected = selected?.id === widget.id;
                        const isAdded = added(widget);
                        return (
                          <li key={widget.id}>
                            <div
                              className={`group relative rounded-xl border transition-colors ${
                                isSelected
                                  ? "border-m3-primary/50 bg-m3-primary-light/40 ring-1 ring-m3-primary/20"
                                  : "border-m3-border/70 bg-m3-card hover:border-m3-border hover:bg-m3-hover/40"
                              }`}
                            >
                              <button
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => setSelectedId(widget.id)}
                                className="flex w-full items-start gap-3 rounded-xl p-3 pr-12 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
                              >
                                <span
                                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                                    isSelected
                                      ? "border-m3-primary/30 bg-m3-card text-m3-primary"
                                      : "border-m3-border/70 bg-m3-card text-m3-secondary group-hover:text-m3-primary"
                                  }`}
                                >
                                  <WidgetIcon name={widget.icon} className="h-4 w-4" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-center gap-2">
                                    <span className="truncate text-sm font-semibold text-m3-text">
                                      {translate(widget.title)}
                                    </span>
                                    {isAdded ? (
                                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-m3-success/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-m3-success">
                                        <Check className="h-3 w-3" aria-hidden="true" />
                                        {labels.added}
                                      </span>
                                    ) : null}
                                  </span>
                                  <span className="mt-1 line-clamp-2 block text-caption leading-snug">
                                    {translate(widget.description)}
                                  </span>
                                  <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.6875rem] font-medium text-m3-secondary">
                                    <span className="truncate">{translate(group)}</span>
                                    <span
                                      className="h-1 w-1 shrink-0 rounded-full bg-m3-border"
                                      aria-hidden="true"
                                    />
                                    <span className="tabular-nums">
                                      {widget.defaultSize.w} × {widget.defaultSize.h}
                                    </span>
                                  </span>
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={isAdded}
                                aria-label={
                                  isAdded
                                    ? `${translate(widget.title)}: ${labels.added}`
                                    : `${labels.add}: ${translate(widget.title)}`
                                }
                                title={isAdded ? labels.added : labels.add}
                                onClick={() => onAddWidget(widget.id)}
                                className={`absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-default ${
                                  isAdded
                                    ? "border-transparent bg-m3-success/10 text-m3-success"
                                    : "border-m3-border bg-m3-card text-m3-secondary hover:border-m3-primary/50 hover:bg-m3-primary-light hover:text-m3-primary"
                                }`}
                              >
                                {isAdded ? (
                                  <Check className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <Plus className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))
              )}
            </div>
          </div>

          {selected ? (
            <aside className="flex shrink-0 flex-col border-t border-m3-border/60 bg-m3-bg/40 md:min-h-0 md:w-[22rem] md:border-l md:border-t-0">
              <div className="flex items-start gap-3 border-b border-m3-border/60 px-5 py-4">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-m3-border/70 bg-m3-card text-m3-primary"
                  aria-hidden="true"
                >
                  <WidgetIcon name={selected.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-semibold text-m3-text">
                    {translate(selected.title)}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption">
                    <span className="truncate">
                      {translate(widgetGroup(selected))}
                    </span>
                    <span
                      className="h-1 w-1 shrink-0 rounded-full bg-m3-border"
                      aria-hidden="true"
                    />
                    <span className="tabular-nums">
                      {selected.defaultSize.w} × {selected.defaultSize.h}
                    </span>
                  </div>
                </div>
              </div>

              <div className="min-h-0 flex-1 px-5 py-4 md:overflow-y-auto">
                <p className="text-sm leading-relaxed text-m3-secondary">
                  {translate(selected.description)}
                </p>
                {preview ? (
                  <>
                    <h4 className="mt-4 text-label uppercase tracking-[0.08em] text-m3-secondary">
                      {previewLabel}
                    </h4>
                    <div className="surface mt-2 min-h-48 overflow-auto p-4">
                      {renderPreview ? renderPreview(preview, apps) : preview}
                    </div>
                  </>
                ) : null}
              </div>

              <div className="space-y-3 border-t border-m3-border/60 bg-m3-card/60 p-4">
                <p className="text-caption leading-snug">{labels.previewHint}</p>
                <Button
                  className="w-full"
                  disabled={added(selected)}
                  icon={
                    added(selected) ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    )
                  }
                  onClick={() => onAddWidget(selected.id)}
                >
                  {added(selected) ? labels.added : labels.add}
                </Button>
              </div>
            </aside>
          ) : null}
        </div>
      </section>
    </div>
  );
}
