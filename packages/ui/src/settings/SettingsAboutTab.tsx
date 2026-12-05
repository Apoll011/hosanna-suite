/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

"use client";

import { sharedUiT, type Interpolation, type Language } from "../utils/i18n";
import {
  ChevronDown,
  ChevronUp,
  Compass,
  FileText,
  FileUp,
  Github,
  Heart,
  Info,
} from "lucide-react";
import React, { useCallback, useState } from "react";

export interface SettingsAboutProvider {
  id: string;
  name: string;
  description?: string | null;
}

export interface SettingsAboutDependency {
  name: string;
  license: string;
  type: string;
}

export interface SettingsAboutTabProps {
  active: boolean;
  appName: string;
  appVersion: string;
  organizationName?: string | null;
  repoUrl: string;
  language?: Language;
  providers?: SettingsAboutProvider[];
  dependencies?: SettingsAboutDependency[];
  onStartProductTour?: () => void;
  onStartInteractiveTour?: () => void;
}

export const SettingsAboutTab: React.FC<SettingsAboutTabProps> = ({
  active,
  appName,
  appVersion,
  organizationName,
  repoUrl,
  language,
  providers = [],
  dependencies = [],
  onStartProductTour,
  onStartInteractiveTour,
}) => {
  const t = useCallback(
    (key: string, vars?: Interpolation) => sharedUiT(language)(key, vars),
    [language],
  );
  const [showLicenses, setShowLicenses] = useState(false);

  if (!active) return null;

  const hasTours = Boolean(onStartProductTour || onStartInteractiveTour);

  return (
    <div className="space-y-6">
      <div className="bg-m3-card border border-m3-border rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-sky-50 dark:bg-sky-950/50 rounded-xl shrink-0">
              <Info className="w-6 h-6 text-m3-primary" />
            </div>
            <div>
              <h3 className="text-base font-bold text-m3-text">
                {t("settings.app.about.title", { app: appName })}
              </h3>
              <p className="text-xs text-m3-secondary mt-0.5">
                {t("settings.app.about.controlPanel")}
                {organizationName ? ` • ${organizationName}` : ""}
              </p>
              <p className="text-[11px] text-m3-secondary mt-2">
                {t("settings.app.about.copyright", { year: new Date().getFullYear() })}
              </p>
            </div>
          </div>
          <div className="sm:text-right shrink-0 px-4 py-2 bg-m3-sidebar/50 border border-m3-border rounded-xl self-start sm:self-center">
            <span className="text-[10px] uppercase font-bold tracking-wider text-m3-secondary block">
              {t("settings.app.about.version", { app: appName })}
            </span>
            <span className="text-sm font-mono font-bold text-m3-text">{appVersion}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 rounded-xl gap-3">
          <div className="flex items-center gap-2.5">
            <Heart className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 fill-emerald-500/20" />
            <p
              className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed"
              dangerouslySetInnerHTML={{
                __html: t("settings.app.about.openSourceBanner"),
              }}
            />
          </div>
          <a
            href={repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-m3-card border border-emerald-200 dark:border-slate-700 rounded-lg hover:bg-emerald-50 dark:hover:bg-m3-hover transition-colors shrink-0"
          >
            <Github className="w-3.5 h-3.5" />
            {t("settings.app.about.viewRepo")}
          </a>
        </div>

        {hasTours && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-sky-50/50 dark:bg-sky-950/20 border border-sky-200/60 dark:border-sky-900/40 rounded-xl gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Compass className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-sky-900 dark:text-sky-200">
                  {t("settings.app.about.productTourTitle")}
                </p>
                <p className="text-[11px] text-sky-800/80 dark:text-sky-300/80 mt-0.5 leading-relaxed">
                  {t("settings.app.about.productTourDesc")}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onStartProductTour && (
                <button
                  type="button"
                  onClick={onStartProductTour}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 bg-m3-card border border-sky-200 dark:border-slate-700 rounded-lg hover:bg-sky-50 dark:hover:bg-m3-hover transition-colors cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  {t("settings.app.about.productTourRelaunch")}
                </button>
              )}
              {onStartInteractiveTour && (
                <button
                  type="button"
                  onClick={onStartInteractiveTour}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-violet-700 dark:text-violet-300 bg-m3-card border border-violet-200 dark:border-slate-700 rounded-lg hover:bg-violet-50 dark:hover:bg-m3-hover transition-colors cursor-pointer"
                >
                  {t("settings.app.about.interactiveTourRelaunch")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {providers.length > 0 && (
        <div className="bg-m3-card border border-m3-border rounded-xl p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-m3-text border-b border-m3-border pb-3 flex items-center gap-2">
            <FileUp className="w-4 h-4 text-m3-primary" />
            {t("settings.app.about.supportedFormats")}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {providers.map((provider) => (
              <div
                key={provider.id}
                className="flex flex-col justify-between p-3.5 border border-m3-border rounded-xl bg-m3-sidebar/50 space-y-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-m3-primary" />
                    <span className="text-xs font-semibold text-m3-text">{provider.name}</span>
                  </div>
                  {provider.description && (
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      {provider.description}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {dependencies.length > 0 && (
        <div className="bg-m3-card border border-m3-border rounded-xl p-6 shadow-xs">
          <button
            type="button"
            onClick={() => setShowLicenses(!showLicenses)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <span className="text-xs font-bold text-m3-text uppercase tracking-wider">
              {t("settings.app.about.thirdPartyLicenses", {
                count: dependencies.length,
              })}
            </span>
            {showLicenses ? (
              <ChevronUp className="w-4 h-4 text-m3-secondary" />
            ) : (
              <ChevronDown className="w-4 h-4 text-m3-secondary" />
            )}
          </button>

          {showLicenses && (
            <div className="mt-4 pt-3 border-t border-m3-border space-y-2">
              {dependencies.map((dep) => (
                <div
                  key={dep.name}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-slate-50 dark:border-slate-800/40 last:border-none"
                >
                  <span className="font-semibold text-m3-text">{dep.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-m3-secondary">{dep.type}</span>
                    <span className="px-2 py-0.5 text-[10px] font-mono bg-m3-sidebar text-m3-secondary rounded-md">
                      {dep.license}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
