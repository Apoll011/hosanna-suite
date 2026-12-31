/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import {
  Button,
  DurationField,
  SpringDropdown,
  Spinner,
  Surface,
  durationInputToSeconds,
  secondsToDurationInput,
  useCan,
} from "@hosanna/ui";
import { useOrgSettings } from "@hosanna/workspace-data/react";
import { Clock, Loader2, Lock, Mic2, Music, RotateCcw, Save, Shield, Timer } from "lucide-react";
import React from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useSync } from "../../contexts/SyncContext";
import {
  getDefaultEventTypes,
  resolveDefaultEventType,
  resolveEventTypes,
} from "../../lib/eventTypes";

export interface ServiceBehaviorTabProps {
  active: boolean;
}

const inputClass =
  "w-full rounded-md border border-m3-border bg-m3-card text-m3-text text-sm px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-m3-primary/25 focus:border-m3-primary disabled:opacity-60 disabled:bg-m3-sidebar transition-colors";

const SONG_PRESETS = [
  { label: "3:30", sec: 210 },
  { label: "4:00", sec: 240 },
  { label: "5:00", sec: 300 },
  { label: "6:30", sec: 390 },
];

const SERMON_PRESETS = [
  { label: "30:00", sec: 1800 },
  { label: "40:00", sec: 2400 },
  { label: "45:00", sec: 2700 },
  { label: "60:00", sec: 3600 },
];

export const ServiceBehaviorTab: React.FC<ServiceBehaviorTabProps> = ({ active }) => {
  const { organization } = useAuth();
  const { t } = useI18n();
  const { showToast } = useSync();
  const { granted: canManageOrg, loading: canLoading } = useCan("settings.manage");
  const { settings, isSaving, update, reset, save } = useOrgSettings();
  const defaultEventTypes = getDefaultEventTypes(t);
  const eventTypes = resolveEventTypes(
    settings.agenda.eventTypes,
    defaultEventTypes,
    settings.agenda.eventTypes === undefined ? [settings.services.defaultEventType] : [],
  );
  const defaultEventType = resolveDefaultEventType(settings.services.defaultEventType, eventTypes);

  const [songRaw, setSongRaw] = React.useState(
    secondsToDurationInput(settings.services.songDuration),
  );
  const [sermonRaw, setSermonRaw] = React.useState(
    secondsToDurationInput(settings.services.sermonDuration),
  );

  const [prevSongDuration, setPrevSongDuration] = React.useState(settings.services.songDuration);
  if (settings.services.songDuration !== prevSongDuration) {
    setPrevSongDuration(settings.services.songDuration);
    setSongRaw(secondsToDurationInput(settings.services.songDuration));
  }
  const [prevSermonDuration, setPrevSermonDuration] = React.useState(
    settings.services.sermonDuration,
  );
  if (settings.services.sermonDuration !== prevSermonDuration) {
    setPrevSermonDuration(settings.services.sermonDuration);
    setSermonRaw(secondsToDurationInput(settings.services.sermonDuration));
  }

  if (!active) return null;

  if (canLoading || !organization) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-m3-secondary">
        <Spinner size="lg" label={t("settings.loading")} />
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageOrg) return;
    try {
      await save();
      track("service_behavior_saved");
      showToast({ type: "success", title: t("settings.toast.orgSaved") });
    } catch {
      showToast({
        type: "error",
        title: t("settings.toast.orgSaveError"),
        description: t("settings.saveErrorDescription"),
      });
    }
  };

  const toggles = [
    {
      id: "showServiceDuration" as const,
      label: t("settings.services.showDuration"),
      description: t("settings.services.showDurationDesc"),
      checked: settings.services.showServiceDuration,
    },
    {
      id: "showNotes" as const,
      label: t("settings.services.showNotes"),
      description: t("settings.services.showNotesDesc"),
      checked: settings.services.showNotes,
    },
    {
      id: "autoSave" as const,
      label: t("settings.services.autoSave"),
      description: t("settings.services.autoSaveDesc"),
      checked: settings.services.autoSave,
    },
  ] as const;

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300"
    >
      {!canManageOrg && (
        <div className="flex justify-end">
          <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-3 py-1.5 rounded-md flex items-center gap-1.5 font-semibold">
            <Lock className="w-3.5 h-3.5" />
            {t("settings.readOnly")}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <Surface className="h-full">
          <div className="mb-6">
            <h2 className="text-title text-m3-text flex items-center gap-2">
              <Clock className="w-5 h-5 text-m3-primary" />
              {t("settings.services.timingTitle")}
            </h2>
            <p className="mt-1 text-muted">{t("settings.services.timingDesc")}</p>
          </div>

          <div className="space-y-5">
            <div>
              <label htmlFor="service-usual-start-time" className="block text-label mb-1.5">
                {t("settings.services.usualStartTime")}
              </label>
              <input
                id="service-usual-start-time"
                type="time"
                value={settings.services.usualStartTime}
                disabled={!canManageOrg || isSaving}
                onChange={(e) => update("services", "usualStartTime", e.target.value || "10:00")}
                className={`${inputClass} max-w-40`}
              />
              <p className="text-caption mt-1.5">{t("settings.services.usualStartTimeDesc")}</p>
            </div>

            <div className="border-t border-m3-border pt-5">
              <label className="mb-1.5 block text-label">
                {t("settings.services.defaultEventType")}
              </label>
              <SpringDropdown
                ariaLabel={t("settings.services.defaultEventType")}
                options={eventTypes.map((type) => ({ id: type, label: type }))}
                mode="single"
                selected={defaultEventType}
                onChange={(value) => update("services", "defaultEventType", value)}
                disabled={!canManageOrg || isSaving || eventTypes.length === 0}
                className="w-full"
              />
              <p className="mt-1.5 text-caption">{t("settings.services.defaultEventTypeDesc")}</p>
            </div>

            <div className="border-t border-m3-border pt-5">
              <h3 className="text-label flex items-center gap-1.5 mb-1">
                <Timer className="w-4 h-4 text-m3-secondary" />
                {t("settings.services.durationsTitle")}
              </h3>
              <p className="text-caption mb-4">{t("settings.services.durationsDesc")}</p>

              <div className="space-y-3">
                <DurationField
                  label={t("settings.services.songLabel")}
                  icon={<Music className="w-4 h-4 text-indigo-500" />}
                  value={songRaw}
                  onChange={(v) => {
                    setSongRaw(v);
                    update("services", "songDuration", durationInputToSeconds(v));
                  }}
                  accentRingClass="focus:ring-indigo-400/60"
                  badgeClass="text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/50 dark:border-indigo-800/50"
                  presets={SONG_PRESETS}
                  disabled={!canManageOrg || isSaving}
                  placeholder="05:00"
                />

                <DurationField
                  label={t("settings.services.sermonLabel")}
                  icon={<Mic2 className="w-4 h-4 text-rose-500" />}
                  value={sermonRaw}
                  onChange={(v) => {
                    setSermonRaw(v);
                    update("services", "sermonDuration", durationInputToSeconds(v));
                  }}
                  accentRingClass="focus:ring-rose-400/60"
                  badgeClass="text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border-rose-200/50 dark:border-rose-800/50"
                  presets={SERMON_PRESETS}
                  disabled={!canManageOrg || isSaving}
                  placeholder="40:00"
                />
              </div>
            </div>
          </div>
        </Surface>

        <Surface className="h-full">
          <div className="mb-6">
            <h2 className="text-title text-m3-text flex items-center gap-2">
              <Shield className="w-5 h-5 text-m3-primary" />
              {t("settings.services.behaviorTitle")}
            </h2>
            <p className="mt-1 text-muted">{t("settings.services.behaviorDesc")}</p>
          </div>

          <div className="space-y-3">
            {toggles.map((toggle) => (
              <label
                key={toggle.id}
                className={`flex items-start gap-4 p-4 border border-m3-border rounded-md transition-colors ${
                  canManageOrg && !isSaving
                    ? "cursor-pointer hover:bg-m3-sidebar/80"
                    : "opacity-75 cursor-not-allowed"
                }`}
              >
                <div className="flex items-center h-5 mt-0.5">
                  <input
                    type="checkbox"
                    disabled={!canManageOrg || isSaving}
                    checked={toggle.checked}
                    onChange={(e) => update("services", toggle.id, e.target.checked)}
                    className="w-4.5 h-4.5 text-m3-primary border-m3-border rounded focus:ring-m3-primary cursor-pointer"
                  />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-m3-text">{toggle.label}</span>
                  <p className="text-caption mt-0.5">{toggle.description}</p>
                </div>
              </label>
            ))}
          </div>
        </Surface>
      </div>

      {canManageOrg && (
        <div className="flex justify-between items-center">
          <button
            type="button"
            onClick={reset}
            disabled={isSaving}
            className="text-xs text-m3-secondary hover:text-m3-text flex items-center gap-1 font-medium transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t("settings.reset")}
          </button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSaving}
            icon={
              isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />
            }
          >
            {isSaving ? t("settings.saving") : t("settings.save")}
          </Button>
        </div>
      )}
    </form>
  );
};
