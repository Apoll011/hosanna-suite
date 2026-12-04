import { Badge, Button, type SuiteCatalogApp } from "@hosanna/ui";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import type { DashboardLayout, WidgetDefinition, WidgetInstance } from "../core/index.js";
import type { WidgetRenderers } from "./Dashboard.js";

export type WidgetGalleryProps = {
  isOpen: boolean;
  title: string;
  labels: {
    all: string;
    search: string;
    noResults: string;
    previewHint: string;
    add: string;
    added: string;
  };
  widgets: readonly WidgetDefinition[];
  draft: DashboardLayout | null;
  apps: readonly SuiteCatalogApp[];
  renderers: WidgetRenderers;
  translate: (key: string) => string;
  onClose: () => void;
  onAddWidget: (widgetId: string) => void;
  renderPreview?: (content: ReactNode, apps: readonly SuiteCatalogApp[]) => ReactNode;
};

export function WidgetGallery({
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
}: WidgetGalleryProps) {
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const sections = useMemo(
    () => [...new Set(widgets.map((widget) => widget.group ?? `suite.apps.${widget.app}.name`))],
    [widgets],
  );
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return widgets.filter((widget) => {
      const group = widget.group ?? `suite.apps.${widget.app}.name`;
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
  const selected = filtered.find((widget) => widget.id === selectedId) ?? filtered[0] ?? null;

  useEffect(() => {
    if (!isOpen) return;
    if (!selected || !filtered.some((widget) => widget.id === selectedId)) {
      setSelectedId(filtered[0]?.id ?? null);
    }
  }, [filtered, isOpen, selected, selectedId]);

  if (!isOpen) return null;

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-m3-bg/75 p-3 backdrop-blur-sm sm:p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-m3-border bg-m3-card shadow-lg"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-m3-border/70 px-5 py-4">
          <div className="flex items-center gap-2">
            <h2 className="text-title text-m3-text">{title}</h2>
            <Badge variant="neutral" size="sm">{filtered.length}</Badge>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>×</Button>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={labels.search}
            className="h-9 w-full rounded-md border border-m3-border bg-m3-bg/50 px-3 text-sm sm:max-w-xs"
          />
          <nav className="flex flex-wrap gap-1.5" aria-label={labels.all}>
            {[["all", labels.all] as const, ...sections.map((key) => [key, translate(key)] as const)].map(
              ([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={section === key}
                  onClick={() => setSection(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${section === key ? "bg-m3-primary text-white" : "bg-m3-sidebar text-m3-secondary"}`}
                >
                  {label}
                </button>
              ),
            )}
          </nav>
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[300px_1fr]">
          <ul className="space-y-1 overflow-y-auto border-b border-m3-border/70 p-2.5 md:border-b-0 md:border-r">
            {filtered.length === 0 ? (
              <li className="px-3 py-8 text-center text-caption">{labels.noResults}</li>
            ) : filtered.map((widget) => (
              <li key={widget.id}>
                <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${selected?.id === widget.id ? "border-m3-primary/40 bg-m3-primary-light/50" : "border-transparent hover:bg-m3-hover/60"}`}>
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSelectedId(widget.id)}>
                    <span className="block truncate text-sm font-medium">{translate(widget.title)}</span>
                    <span className="line-clamp-1 text-caption">{translate(widget.description)}</span>
                  </button>
                  <Button size="sm" variant="outline" disabled={added(widget)} onClick={() => onAddWidget(widget.id)}>
                    {added(widget) ? labels.added : labels.add}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex min-h-64 flex-col justify-between gap-4 bg-m3-bg/55 p-5">
            {selected ? (
              <>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">{translate(selected.title)}</h3>
                    <Badge variant="neutral" size="sm">{translate(selected.group ?? `suite.apps.${selected.app}.name`)}</Badge>
                    <Badge variant="neutral" size="sm">{selected.defaultSize.w} × {selected.defaultSize.h}</Badge>
                  </div>
                  <p className="mt-1 text-caption">{translate(selected.description)}</p>
                </div>
                {preview ? (
                  <div className="surface min-h-40 overflow-auto p-4">
                    {renderPreview ? renderPreview(preview, apps) : preview}
                  </div>
                ) : <p className="text-caption">{labels.noResults}</p>}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-m3-border/70 pt-3">
                  <span className="text-caption">{labels.previewHint}</span>
                  <Button disabled={added(selected)} onClick={() => onAddWidget(selected.id)}>
                    {added(selected) ? labels.added : labels.add}
                  </Button>
                </div>
              </>
            ) : <p className="text-caption">{labels.noResults}</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
