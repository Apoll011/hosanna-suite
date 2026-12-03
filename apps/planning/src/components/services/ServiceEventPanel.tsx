/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Badge, Button, Input } from "@hosanna/ui";
import type { AgendaEvent, Service, TEventColor } from "@hosanna/workspace-data/types";
import { CalendarDays, ExternalLink, Loader2, MapPin, Save, Sparkles, Users } from "lucide-react";
import React, { useState } from "react";
import {
  addMinutesToClock,
  formatClockDuration,
  type PlannerTiming,
} from "../../utils/servicePlannerModel";
import { toDateKey } from "../../utils/serviceListModel";

const EVENT_COLOR_CLASSES: Record<TEventColor, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  yellow: "bg-amber-400",
  purple: "bg-purple-500",
  orange: "bg-orange-500",
  gray: "bg-neutral-500",
};

export interface EventDraft {
  title: string;
  type: string;
  date: string;
  time: string;
  durationMinutes: string;
  location: string;
  notes: string;
  color: TEventColor;
}

function eventToDraft(event: AgendaEvent): EventDraft {
  return {
    title: event.title,
    type: event.type,
    date: toDateKey(event.date),
    time: event.time,
    durationMinutes: String(event.durationMinutes),
    location: event.location ?? "",
    notes: event.notes ?? "",
    color: event.color ?? "blue",
  };
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-label mb-3">{children}</p>;
}

interface ServiceEventPanelProps {
  service: Service;
  event: AgendaEvent | null;
  timing: PlannerTiming;
  defaultStartTime: string;
  canEditEvent: boolean;
  canCreateEvent: boolean;
  isCreating: boolean;
  onClose?: () => void;
  onCreate: () => Promise<void>;
  onSave: (draft: EventDraft) => Promise<void>;
  onOpenInEvents: () => void;
  onOpenResponsibilities: () => void;
}

export const ServiceEventPanel: React.FC<ServiceEventPanelProps> = ({
  service,
  event,
  timing,
  defaultStartTime,
  canEditEvent,
  canCreateEvent,
  isCreating,
  onCreate,
  onSave,
  onOpenInEvents,
  onOpenResponsibilities,
}) => {
  const { t } = useI18n();
  const eventKey = event ? `${event.id}:${event.updatedAt ?? ""}` : null;
  const [syncedKey, setSyncedKey] = useState(eventKey);
  const [draft, setDraft] = useState<EventDraft | null>(() => (event ? eventToDraft(event) : null));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (eventKey !== syncedKey) {
    setSyncedKey(eventKey);
    setDraft(event ? eventToDraft(event) : null);
    setError(null);
  }

  if (!event || !draft) {
    return (
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid w-full max-w-6xl items-start gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10 lg:p-8">
          <div className="max-w-xl">
            <Badge variant="neutral">{t("serviceDetailV2.noLinkedEvent")}</Badge>
            <h2 className="mt-2 text-display text-m3-text">
              {t("serviceDetailV2.eventMissingTitle")}
            </h2>
            <p className="mt-2 text-muted">{t("serviceDetailV2.eventMissingDesc")}</p>
            <Button
              variant="primary"
              className="mt-5"
              disabled={!canCreateEvent || isCreating}
              isLoading={isCreating}
              onClick={() => void onCreate()}
            >
              {isCreating ? t("serviceDetailV2.eventCreating") : t("serviceDetailV2.eventCreate")}
            </Button>
            <p className="mt-3 text-caption">{t("serviceDetailV2.eventCreateHint")}</p>
            {!canCreateEvent && (
              <p className="mt-2 text-xs font-medium text-m3-warning">
                {t("serviceDetailV2.eventCreateBlocked")}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-m3-border bg-m3-card">
            <div className="border-b border-m3-border px-4 py-3">
              <p className="text-label">{t("serviceDetailV2.eventCreatePreview")}</p>
            </div>
            <dl className="divide-y divide-m3-border/60 px-4 text-sm">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-m3-secondary">{t("serviceDetailV2.eventTitleLabel")}</dt>
                <dd className="truncate font-medium text-m3-text">{service.name}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-m3-secondary">{t("serviceDetailV2.eventDateLabel")}</dt>
                <dd className="font-medium tabular-nums text-m3-text">{toDateKey(service.date)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-m3-secondary">{t("serviceDetailV2.eventTimeLabel")}</dt>
                <dd className="font-medium tabular-nums text-m3-text">{defaultStartTime}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-m3-secondary">{t("serviceDetailV2.eventDurationLabel")}</dt>
                <dd className="font-medium tabular-nums text-m3-text">
                  {timing.plannedMinutes > 0
                    ? t("agenda.minutes", { minutes: timing.plannedMinutes })
                    : t("agenda.minutes", { minutes: 90 })}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-m3-secondary">{t("agenda.responsibilities")}</dt>
                <dd className="font-medium text-m3-text">
                  {t("serviceDetailV2.eventCreatePreviewEmpty")}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    );
  }

  const endTime = addMinutesToClock(draft.time, Number(draft.durationMinutes) || 0);
  const overrun = Math.max(0, timing.plannedMinutes - (Number(draft.durationMinutes) || 0));
  const responsibilities = event.responsibilities;
  const assigned = responsibilities.filter((item) => item.assignees.length > 0).length;

  const update = (patch: Partial<EventDraft>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));

  const handleSave = async () => {
    if (!draft) return;
    if (!draft.title.trim()) {
      setError(t("serviceDetailV2.eventTitleRequired"));
      return;
    }
    const minutes = Number(draft.durationMinutes);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      setError(t("serviceDetailV2.eventDurationInvalid"));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave({ ...draft, title: draft.title.trim() });
    } catch {
      setError(t("serviceDetailV2.eventSaveError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-m3-border bg-m3-card px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-caption">{t("serviceDetailV2.tabs.event")}</span>
            <Badge variant={service.draft ? "warning" : "success"}>
              {service.draft
                ? t("serviceDetailPage.statusDraft")
                : t("serviceDetailPage.statusPublished")}
            </Badge>
            <span className="text-caption">{t("serviceDetailV2.eventLinked")}</span>
          </div>
          <h2 className="mt-0.5 truncate text-title text-m3-text">{event.title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onOpenInEvents}
            icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {t("serviceDetailV2.eventOpenInEvents")}
          </Button>
          {canEditEvent && (
            <Button
              variant="primary"
              size="sm"
              disabled={saving}
              onClick={() => void handleSave()}
              icon={
                saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )
              }
            >
              {saving ? t("serviceDetailV2.eventSaving") : t("common.save")}
            </Button>
          )}
        </div>
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="min-w-0 px-4 py-5 sm:px-6 lg:px-8">
            {!canEditEvent && (
              <p className="mb-4 rounded-md border border-m3-warning/30 bg-m3-warning/10 px-3 py-2 text-xs font-medium text-m3-warning">
                {t("serviceDetailV2.eventReadOnly")}
              </p>
            )}

            <section>
              <SectionLabel>{t("serviceDetailV2.eventSectionIdentity")}</SectionLabel>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Input
                    label={t("serviceDetailV2.eventTitleLabel")}
                    value={draft.title}
                    onChange={(changeEvent) => update({ title: changeEvent.target.value })}
                    disabled={!canEditEvent}
                  />
                </div>
                <Input
                  label={t("serviceDetailV2.eventTypeLabel")}
                  value={draft.type}
                  onChange={(changeEvent) => update({ type: changeEvent.target.value })}
                  disabled={!canEditEvent}
                />
              </div>
            </section>

            <section className="mt-6 border-t border-m3-border pt-5">
              <SectionLabel>{t("serviceDetailV2.eventSectionSchedule")}</SectionLabel>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label={t("serviceDetailV2.eventDateLabel")}
                  type="date"
                  value={draft.date}
                  onChange={(changeEvent) => update({ date: changeEvent.target.value })}
                  disabled={!canEditEvent}
                />
                <Input
                  label={t("serviceDetailV2.eventTimeLabel")}
                  type="time"
                  value={draft.time}
                  onChange={(changeEvent) => update({ time: changeEvent.target.value })}
                  disabled={!canEditEvent}
                />
                <Input
                  label={t("serviceDetailV2.eventDurationLabel")}
                  type="number"
                  min={5}
                  step={5}
                  value={draft.durationMinutes}
                  onChange={(changeEvent) => update({ durationMinutes: changeEvent.target.value })}
                  disabled={!canEditEvent}
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  {draft.time && endTime
                    ? t("serviceDetailV2.eventWindow", { start: draft.time, end: endTime })
                    : t("serviceDetailV2.notScheduled")}
                </span>
                <span className="tabular-nums">
                  {t("serviceDetailV2.eventPlanDuration", {
                    duration: formatClockDuration(timing.totalSeconds),
                  })}
                </span>
                {overrun > 0 && (
                  <Badge variant="warning">
                    {t("serviceDetailV2.overrun", { minutes: overrun })}
                  </Badge>
                )}
              </div>
            </section>

            <section className="mt-6 border-t border-m3-border pt-5">
              <SectionLabel>{t("serviceDetailV2.eventSectionPlace")}</SectionLabel>
              <div className="grid gap-3">
                <Input
                  label={t("serviceDetailV2.eventLocationLabel")}
                  value={draft.location}
                  onChange={(changeEvent) => update({ location: changeEvent.target.value })}
                  disabled={!canEditEvent}
                  icon={<MapPin className="h-4 w-4 text-m3-secondary" />}
                />
                <div className="flex flex-col gap-1.5">
                  <label className="text-label ml-0.5" htmlFor="service-event-notes">
                    {t("serviceDetailV2.eventNotesLabel")}
                  </label>
                  <textarea
                    id="service-event-notes"
                    rows={4}
                    value={draft.notes}
                    onChange={(changeEvent) => update({ notes: changeEvent.target.value })}
                    disabled={!canEditEvent}
                    className="min-h-24 w-full resize-y rounded-md border border-m3-border bg-m3-card px-3 py-2 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60"
                  />
                </div>
              </div>
            </section>

            <p className="mt-5 border-t border-m3-border pt-3 text-caption">
              {t("serviceDetailV2.eventDateSyncHint")}
            </p>

            {error && (
              <p role="alert" className="mt-3 text-xs font-semibold text-m3-danger">
                {error}
              </p>
            )}
          </div>

          <aside className="border-t border-m3-border bg-m3-sidebar/20 px-4 py-5 sm:px-6 lg:border-l lg:border-t-0">
            <div>
              <SectionLabel>{t("serviceDetailV2.eventSectionLinked")}</SectionLabel>
              <p className="truncate text-sm font-medium text-m3-text">{service.name}</p>
              <p className="mt-0.5 text-caption tabular-nums">
                {t("serviceDetailV2.planSummary", {
                  count: service.elements?.length ?? 0,
                  duration: formatClockDuration(timing.totalSeconds),
                })}
              </p>
            </div>

            <div className="mt-5 border-t border-m3-border pt-4">
              <div className="flex items-center justify-between gap-2">
                <SectionLabel>{t("agenda.responsibilities")}</SectionLabel>
                <Users className="mb-3 h-3.5 w-3.5 text-m3-secondary" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-m3-text">
                {responsibilities.length === 0
                  ? t("serviceDetailV2.noResponsibilitiesYet")
                  : t("serviceDetailV2.responsibilitiesCoverage", {
                      assigned,
                      total: responsibilities.length,
                    })}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-2 w-full"
                onClick={onOpenResponsibilities}
                icon={<Users className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {t("serviceDetailV2.tabs.responsibilities")}
              </Button>
            </div>

            <div className="mt-5 border-t border-m3-border pt-4">
              <SectionLabel>{t("serviceDetailV2.eventColorLabel")}</SectionLabel>
              <div className="flex flex-wrap items-center gap-2">
                {(Object.keys(EVENT_COLOR_CLASSES) as TEventColor[]).map((color) => (
                  <button
                    key={color}
                    type="button"
                    disabled={!canEditEvent}
                    aria-label={t("serviceDetailV2.eventColorOption", { color })}
                    aria-pressed={draft.color === color}
                    onClick={() => update({ color })}
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      draft.color === color ? "border-m3-text" : "border-transparent"
                    }`}
                  >
                    <span className={`h-5 w-5 rounded-full ${EVENT_COLOR_CLASSES[color]}`} />
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2 border-t border-m3-border pt-4 text-caption">
              <Sparkles
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-m3-secondary"
                aria-hidden="true"
              />
              <p>{t("serviceDetailV2.eventSidebarHint")}</p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
