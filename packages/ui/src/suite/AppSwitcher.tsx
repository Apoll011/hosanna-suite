/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Google-style waffle App Switcher: grid button opens a popover with
 * greeting, suite catalog, and a link back to the auth home hub.
 */

"use client";

import type { Language } from "@hosanna/i18n";
import { Home, LayoutGrid } from "lucide-react";
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { cn } from "../utils/cn";
import { sharedUiT } from "../utils/i18n";
import { SuiteAppIcon } from "./SuiteAppIcon";
import { resolveSuiteAppHref } from "./suiteAppHref";
import { loadSuiteApps, peekSuiteAppsCache, type SuiteCatalogApp } from "./suiteAppsCache";
import { localizeSuiteApps } from "./suiteLabels";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { usePresence } from "../hooks/usePresence";

export type AppSwitcherApp = SuiteCatalogApp;

/** Optional overrides only — defaults come from `@hosanna/i18n` `suite.switcher.*`. */
export type AppSwitcherLabels = {
  openMenu?: string;
  greeting?: string;
  comingSoon?: string;
  loading?: string;
  empty?: string;
  error?: string;
  /** Link to auth `/home` hub. */
  goHome?: string;
};

export type AppSwitcherProps = {
  /** Shown in the popover greeting (“Hello {displayName}”). */
  displayName: string;
  /** Active UI language; defaults to `document.documentElement.lang`. */
  language?: Language;
  /** Preloaded apps — skips fetch when provided. */
  apps?: AppSwitcherApp[];
  /** Credentialed catalog URL (default `/api/suite/apps`). Ignored when `apps` is set. */
  appsUrl?: string;
  /** Absolute or same-origin URL for the suite home hub. */
  homeHubUrl?: string;
  /** Rare overrides for chrome copy — prefer shared i18n keys. */
  labels?: AppSwitcherLabels;
  /** Optional host translator override for catalog keys (`suite.apps.*`). */
  translate?: (key: string) => string;
  className?: string;
  /** Highlight the app the host is currently in (muted / non-navigating). */
  currentAppId?: string;
  /** Demo session: route through `demoUrl`, hide apps without one and the auth home hub. */
  demoMode?: boolean;
};

function firstName(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) return "";
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

export function isAppSwitcherOpenable(app: AppSwitcherApp, demoMode = false): boolean {
  if (app.status === "coming_soon") return false;
  if (app.accessible === false) return false;
  return Boolean(resolveAppSwitcherTarget(app, demoMode));
}

export function resolveAppSwitcherTarget(
  app: AppSwitcherApp,
  demoMode = false,
  currentHost?: string,
): string | null {
  const target = demoMode ? (app.demoUrl ?? null) : app.homeUrl;
  return target ? resolveSuiteAppHref(target, currentHost) : null;
}

export const AppSwitcher: React.FC<AppSwitcherProps> = ({
  displayName,
  language,
  apps: appsProp,
  appsUrl = "/api/suite/apps",
  homeHubUrl,
  labels,
  translate,
  className,
  currentAppId,
  demoMode = false,
}) => {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const panelMounted = usePresence(open);
  useFocusTrap(open, panelRef);
  const t = useMemo(() => sharedUiT(language), [language]);
  const catalogT = translate ?? t;

  const applyLocale = useCallback(
    (list: AppSwitcherApp[]) => localizeSuiteApps(list, catalogT),
    [catalogT],
  );

  const [apps, setApps] = useState<AppSwitcherApp[]>(() => {
    if (appsProp) return applyLocale(appsProp);
    const cached = peekSuiteAppsCache(appsUrl);
    return cached ? applyLocale(cached) : [];
  });
  const [loading, setLoading] = useState(() => !appsProp && !peekSuiteAppsCache(appsUrl));
  const [error, setError] = useState<string | null>(null);

  const openLabel = labels?.openMenu ?? t("suite.switcher.open");
  const greetingTemplate = labels?.greeting ?? t("suite.switcher.greeting");
  const comingSoonLabel = labels?.comingSoon ?? t("suite.comingSoon");
  const loadingLabel = labels?.loading ?? t("suite.switcher.loading");
  const emptyLabel = labels?.empty ?? t("suite.switcher.empty");
  const errorLabel = labels?.error ?? t("suite.switcher.error");
  const goHomeLabel = labels?.goHome ?? t("suite.switcher.goHome");
  const currentLabel = t("suite.switcher.current");

  const greeting = greetingTemplate.replace(
    "{name}",
    firstName(displayName) || displayName || "there",
  );

  const refresh = useCallback(async () => {
    if (appsProp) {
      setApps(applyLocale(appsProp));
      setLoading(false);
      setError(null);
      return;
    }
    const cached = peekSuiteAppsCache(appsUrl);
    if (cached?.length) {
      setApps(applyLocale(cached));
      setLoading(false);
    } else {
      setLoading(true);
    }
    try {
      const list = await loadSuiteApps(appsUrl);
      setApps(applyLocale(list));
      setError(null);
    } catch {
      if (!peekSuiteAppsCache(appsUrl)?.length) {
        setError(errorLabel);
        setApps([]);
      }
    } finally {
      setLoading(false);
    }
  }, [appsProp, appsUrl, errorLabel, applyLocale]);

  useEffect(() => {
    if (appsProp) {
      setApps(applyLocale(appsProp));
      setLoading(false);
      setError(null);
      return;
    }
    void refresh();
  }, [appsProp, refresh, applyLocale]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onSelect = (app: AppSwitcherApp) => {
    const target = resolveAppSwitcherTarget(app, demoMode);
    if (!isAppSwitcherOpenable(app, demoMode) || !target) return;
    if (currentAppId && app.id === currentAppId) {
      setOpen(false);
      return;
    }
    setOpen(false);
    window.location.assign(target);
  };

  const goHome = () => {
    if (!homeHubUrl || demoMode) return;
    setOpen(false);
    const url = new URL(resolveSuiteAppHref(homeHubUrl), window.location.href);
    if (currentAppId && currentAppId !== "auth") {
      url.searchParams.set("returnUrl", window.location.href);
    }
    window.location.assign(url.toString());
  };

  const { liveApps, hasComingSoon } = useMemo(() => {
    const live: AppSwitcherApp[] = [];
    let comingSoon = false;
    for (const app of apps) {
      if (demoMode && !app.demoUrl) continue;
      if (app.status === "coming_soon") comingSoon = true;
      else live.push(app);
    }
    return { liveApps: live, hasComingSoon: comingSoon && !demoMode };
  }, [apps, demoMode]);

  const gridEmpty = liveApps.length === 0 && !hasComingSoon;
  const logoUrls = useMemo(
    () =>
      [
        ...new Set(
          apps
            .map((app) => app.logoUrl?.trim())
            .filter((url): url is string => Boolean(url)),
        ),
      ],
    [apps],
  );

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <div aria-hidden="true" className="pointer-events-none absolute h-0 w-0 overflow-hidden">
        {logoUrls.map((url) => (
          <img key={url} src={url} alt="" loading="eager" decoding="async" />
        ))}
      </div>
      <button
        type="button"
        data-testid="app-switcher-trigger"
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
        aria-label={openLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <LayoutGrid className="h-5 w-5" aria-hidden />
      </button>

      {panelMounted ? (
        <div
          ref={panelRef}
          id={panelId}
          data-testid="app-switcher-panel"
          role="dialog"
          aria-label={openLabel}
          aria-hidden={!open}
          inert={!open}
          tabIndex={-1}
          className={`absolute right-0 z-50 mt-2 w-[min(100vw-2rem,22rem)] overflow-hidden rounded-2xl border border-m3-border/70 bg-m3-card shadow-[0_16px_48px_-16px_rgb(0_0_0_/0.4)] [--hosanna-origin:top_right] ${open ? "hosanna-surface-enter" : "hosanna-surface-exit"}`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-m3-border/60 px-4 py-3">
            <p className="text-sm font-semibold tracking-tight text-m3-text">{greeting}</p>
            {homeHubUrl && !demoMode ? (
              <button
                type="button"
                onClick={goHome}
                className="inline-flex items-center gap-1.5 rounded-full bg-m3-sidebar/80 px-2.5 py-1 text-[11px] font-semibold text-m3-primary transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
              >
                <Home className="h-3.5 w-3.5" aria-hidden />
                {goHomeLabel}
              </button>
            ) : null}
          </div>

          <div className="max-h-[min(70vh,24rem)] overflow-y-auto p-3">
            {loading && apps.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-m3-secondary">{loadingLabel}</p>
            ) : error && apps.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-m3-danger">{error}</p>
            ) : gridEmpty ? (
              <p className="px-2 py-6 text-center text-sm text-m3-secondary">{emptyLabel}</p>
            ) : (
              <ul className="grid grid-cols-3 gap-1.5">
                {liveApps.map((app) => {
                  const openable = isAppSwitcherOpenable(app, demoMode);
                  const isCurrent = currentAppId === app.id;
                  return (
                    <li key={app.id}>
                      <button
                        type="button"
                        data-testid={`app-switcher-app-${app.id}`}
                        disabled={!openable}
                        title={app.name}
                        onClick={() => onSelect(app)}
                        className={cn(
                          "flex w-full flex-col items-center gap-2 rounded-2xl px-2 py-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary",
                          openable
                            ? "hover:bg-m3-hover cursor-pointer"
                            : "cursor-not-allowed opacity-55",
                          isCurrent && "bg-m3-hover/90 ring-1 ring-m3-primary/20",
                        )}
                      >
                        <SuiteAppIcon logoUrl={app.logoUrl} accent={app.accent} size="sm" />
                        <span className="line-clamp-2 w-full text-[11px] font-semibold leading-tight text-m3-text">
                          {app.shortName || app.name}
                          {isCurrent ? <span className="sr-only"> ({currentLabel})</span> : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
                {hasComingSoon ? (
                  <li>
                    <div
                      title={comingSoonLabel}
                      className="flex w-full flex-col items-center gap-2 rounded-2xl px-2 py-3 text-center opacity-55"
                    >
                      <SuiteAppIcon size="sm" />
                      <span className="line-clamp-2 w-full text-[11px] font-semibold leading-tight text-m3-text">
                        {comingSoonLabel}
                      </span>
                    </div>
                  </li>
                ) : null}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
