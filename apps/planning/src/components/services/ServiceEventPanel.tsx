/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Badge, Button, Input } from "@hosanna/ui";
import type { AgendaEvent, Service, TEventColor } from "@hosanna/workspace-data/types";
import {
  CalendarDays,
  ExternalLink,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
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

const AUTOSAVE_DELAY = 700;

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

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-m3-border bg-m3-card">
      <div className="border-b border-m3-border px-4 py-2.5">
        <p className="text-label">{title}</p>
      </div>
      <div className="flex flex-col gap-3 p-4">{children}</div>
    </section>
  );
}

interface ServiceEventPanelProps {
  service: Service;
  event: AgendaEvent | null;
  timing: PlannerTiming;
  defaultStartTime: string;
  canEditEvent: boolean;
  canCreateEvent: boolean;
  isCreating: boolean;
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
  const [error, setError] = useState<string | null>(null);

  const saveRef = useRef(onSave);
  saveRef.current = onSave;
  const pendingRef = useRef<EventDraft | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (!pending) return;
    if (!pending.title.trim() || !(Number(pending.durationMinutes) > 0)) return;
    try {
      await saveRef.current({ ...pending, title: pending.title.trim() });
      setError(null);
    } catch {
      setError(t("serviceDetailV2.eventSaveError"));
    }
  }, [t]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending && pending.title.trim() && Number(pending.durationMinutes) > 0) {
        void saveRef.current({ ...pending, title: pending.title.trim() });
      }
    };
  }, []);

  if (eventKey !== syncedKey) {
    setSyncedKey(eventKey);
    if (!pendingRef.current && !timerRef.current) {
      setDraft(event ? eventToDraft(event) : null);
      setError(null);
    }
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
  const titleMissing = !draft.title.trim();
  const durationInvalid = !(Number(draft.durationMinutes) > 0);

  const update = (patch: Partial<EventDraft>) => {
    if (!draft) return;
    const next = { ...draft, ...patch };
    setDraft(next);
    if (!canEditEvent || !next.title.trim() || !(Number(next.durationMinutes) > 0)) return;
    pendingRef.current = next;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void flush(), AUTOSAVE_DELAY);
  };

  return (
    <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto grid w-full max-w-6xl gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          {!canEditEvent && (
            <p className="rounded-md border border-m3-warning/30 bg-m3-warning/10 px-3 py-2 text-xs font-medium text-m3-warning">
              {t("serviceDetailV2.eventReadOnly")}
            </p>
          )}

          <Panel title={t("serviceDetailV2.eventSectionIdentity")}>
            <Input
              label={t("serviceDetailV2.eventTitleLabel")}
              value={draft.title}
              onChange={(event_) => update({ title: event_.target.value })}
              disabled={!canEditEvent}
              error={titleMissing ? t("serviceDetailV2.eventTitleRequired") : undefined}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label={t("serviceDetailV2.eventTypeLabel")}
                value={draft.type}
                onChange={(event_) => update({ type: event_.target.value })}
                disabled={!canEditEvent}
              />
              <div className="flex flex-col gap-1.5">
                <span className="text-label ml-0.5">{t("serviceDetailV2.eventColorLabel")}</span>
                <div className="flex flex-wrap items-center gap-1.5">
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
                      <span className={`h-4 w-4 rounded-full ${EVENT_COLOR_CLASSES[color]}`} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Panel>

          <Panel title={t("serviceDetailV2.eventSectionSchedule")}>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label={t("serviceDetailV2.eventDateLabel")}
                type="date"
                value={draft.date}
                onChange={(event_) => update({ date: event_.target.value })}
                disabled={!canEditEvent}
              />
              <Input
                label={t("serviceDetailV2.eventTimeLabel")}
                type="time"
                value={draft.time}
                onChange={(event_) => update({ time: event_.target.value })}
                disabled={!canEditEvent}
              />
              <Input
                label={t("serviceDetailV2.eventDurationLabel")}
                type="number"
                min={5}
                step={5}
                value={draft.durationMinutes}
                onChange={(event_) => update({ durationMinutes: event_.target.value })}
                disabled={!canEditEvent}
                error={durationInvalid ? t("serviceDetailV2.eventDurationInvalid") : undefined}
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-m3-border/60 pt-3 text-caption">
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
                <Badge variant="warning">{t("serviceDetailV2.overrun", { minutes: overrun })}</Badge>
              )}
            </div>
          </Panel>

          <Panel title={t("serviceDetailV2.eventSectionPlace")}>
            <Input
              label={t("serviceDetailV2.eventLocationLabel")}
              value={draft.location}
              onChange={(event_) => update({ location: event_.target.value })}
              disabled={!canEditEvent}
              icon={<MapPin className="h-4 w-4 text-m3-secondary" />}
            />
            <div className="flex flex-col gap-1.5">
              <label className="text-label ml-0.5" htmlFor="service-event-notes">
                {t("serviceDetailV2.eventNotesLabel")}
              </label>
              <textarea
                id="service-event-notes"
                rows={5}
                value={draft.notes}
                onChange={(event_) => update({ notes: event_.target.value })}
                disabled={!canEditEvent}
                className="min-h-28 w-full resize-y rounded-md border border-m3-border bg-m3-card px-3 py-2 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60"
              />
            </div>
          </Panel>

          <p className="text-caption">{t("serviceDetailV2.eventAutosaveHint")}</p>

          {error && (
            <p role="alert" className="text-xs font-semibold text-m3-danger">
              {error}
            </p>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          <Panel title={t("serviceDetailV2.eventSectionLinked")}>
            <div>
              <p className="truncate text-sm font-medium text-m3-text">{service.name}</p>
              <p className="mt-0.5 text-caption tabular-nums">
                {t("serviceDetailV2.planSummary", {
                  count: service.elements?.length ?? 0,
                  duration: formatClockDuration(timing.totalSeconds),
                })}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={onOpenInEvents}
              icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {t("serviceDetailV2.eventOpenInEvents")}
            </Button>
          </Panel>

          <Panel title={t("agenda.responsibilities")}>
            <p className="flex items-center gap-2 text-sm font-medium text-m3-text">
              <Users className="h-4 w-4 shrink-0 text-m3-secondary" aria-hidden="true" />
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
              className="w-full"
              onClick={onOpenResponsibilities}
              icon={<Users className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {t("serviceDetailV2.tabs.responsibilities")}
            </Button>
          </Panel>

          <div className="flex items-start gap-2 rounded-lg border border-m3-border bg-m3-sidebar/20 p-3 text-caption">
            <Sparkles
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-m3-secondary"
              aria-hidden="true"
            />
            <p>{t("serviceDetailV2.eventSidebarHint")}</p>
          </div>
        </aside>
      </div>
    </div>
  );
};
