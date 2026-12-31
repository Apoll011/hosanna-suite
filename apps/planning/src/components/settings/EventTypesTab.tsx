/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import { getDefaultEventTypes, resolveEventTypes } from "@/src/lib/eventTypes";
import { Button, Input, Spinner, Surface, useCan } from "@hosanna/ui";
import { useOrgSettings } from "@hosanna/workspace-data/react";
import { CalendarDays, Loader2, Lock, Plus, Save, Trash2 } from "lucide-react";
import React, { useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useSync } from "../../contexts/SyncContext";

export interface EventTypesTabProps {
  active: boolean;
}

export const EventTypesTab: React.FC<EventTypesTabProps> = ({ active }) => {
  const { organization } = useAuth();
  const { t } = useI18n();
  const { showToast } = useSync();
  const { granted: canManage, loading: canLoading } = useCan("settings.manage");
  const { settings, isSaving, update, reset, save } = useOrgSettings();
  const [newType, setNewType] = useState("");

  if (!active) return null;

  if (canLoading || !organization) {
    return (
      <div className="flex items-center justify-center p-12 text-m3-secondary">
        <Spinner size="lg" label={t("settings.loading")} />
      </div>
    );
  }

  const eventTypes = resolveEventTypes(settings.agenda.eventTypes, getDefaultEventTypes(t));
  const disabled = !canManage || isSaving;

  const addEventType = () => {
    const value = newType.trim();
    if (!value || disabled) return;
    if (
      eventTypes.some((eventType) => eventType.toLocaleLowerCase() === value.toLocaleLowerCase())
    ) {
      showToast({ type: "error", title: t("settings.eventTypes.duplicate") });
      return;
    }
    update("agenda", "eventTypes", [...eventTypes, value]);
    track("event_type_added");
    setNewType("");
  };

  const removeEventType = (value: string) => {
    if (disabled || eventTypes.length <= 1) return;
    update(
      "agenda",
      "eventTypes",
      eventTypes.filter((eventType) => eventType !== value),
    );
    track("event_type_removed");
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled) return;
    try {
      await save();
      track("event_types_saved", { count: eventTypes.length });
      showToast({ type: "success", title: t("settings.toast.orgSaved") });
    } catch {
      showToast({
        type: "error",
        title: t("settings.toast.orgSaveError"),
        description: t("settings.saveErrorDescription"),
      });
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300"
    >
      {!canManage && (
        <div className="flex justify-end">
          <span className="flex items-center gap-1.5 rounded-md bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
            <Lock className="h-3.5 w-3.5" />
            {t("settings.readOnly")}
          </span>
        </div>
      )}

      <Surface>
        <header className="mb-5">
          <h2 className="flex items-center gap-2 text-title text-m3-text">
            <CalendarDays className="h-5 w-5 text-m3-primary" aria-hidden="true" />
            {t("settings.eventTypes.title")}
          </h2>
          <p className="mt-1 text-muted">{t("settings.eventTypes.description")}</p>
        </header>

        <div className="space-y-2">
          {eventTypes.map((eventType) => (
            <div
              key={eventType}
              className="flex min-h-11 items-center justify-between gap-3 border-b border-m3-border py-2 last:border-b-0"
            >
              <span className="min-w-0 break-words text-sm text-m3-text">{eventType}</span>
              <button
                type="button"
                aria-label={t("settings.eventTypes.remove", { name: eventType })}
                disabled={disabled || eventTypes.length <= 1}
                onClick={() => removeEventType(eventType)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Input
              label={t("settings.eventTypes.newType")}
              value={newType}
              onChange={(event) => setNewType(event.target.value)}
              disabled={disabled}
              maxLength={80}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addEventType();
                }
              }}
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            icon={<Plus className="h-4 w-4" />}
            onClick={addEventType}
            disabled={disabled || !newType.trim()}
          >
            {t("settings.eventTypes.add")}
          </Button>
        </div>
      </Surface>

      {canManage && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              reset();
              setNewType("");
            }}
            disabled={isSaving}
            className="flex cursor-pointer items-center gap-1 text-xs font-medium text-m3-secondary transition-colors hover:text-m3-text disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("settings.reset")}
          </button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSaving || eventTypes.length === 0}
            icon={
              isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />
            }
          >
            {isSaving ? t("settings.saving") : t("settings.save")}
          </Button>
        </div>
      )}
    </form>
  );
};
