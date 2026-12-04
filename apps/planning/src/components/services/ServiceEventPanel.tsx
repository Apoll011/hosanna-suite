/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Badge, Button, Input, SpringDropdown } from "@hosanna/ui";
import { formatLongDate } from "@hosanna/workspace-data";
import type { AgendaEvent, Assignee, Service, TEventColor } from "@hosanna/workspace-data/types";
import { CalendarDays, ExternalLink, MapPin, Users } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { toDateKey } from "../../utils/serviceListModel";
import { getDefaultEventTypes, resolveEventTypes } from "../../lib/eventTypes";
import { useOrgSettings } from "@hosanna/workspace-data/react";
import { AvatarStack } from "../agenda/AvatarStack";
import {
  addMinutesToClock,
  formatClockDuration,
  type PlannerTiming,
} from "../../utils/servicePlannerModel";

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

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-label mb-3">{children}</p>;
}

interface ServiceEventPanelProps {
  service?: Service | null;
  linkedService?: Service | null;
  event: AgendaEvent | null;
  timing?: PlannerTiming | null;
  defaultStartTime?: string;
  canEditEvent: boolean;
  canCreateEvent?: boolean;
  isCreating?: boolean;
  onCreate?: () => Promise<void>;
  onSave: (draft: EventDraft) => Promise<void>;
  onOpenInEvents?: () => void;
  onOpenService?: () => void;
  onOpenResponsibilities: () => void;
}

export const ServiceEventPanel: React.FC<ServiceEventPanelProps> = ({
  service,
  linkedService,
  event,
  timing,
  defaultStartTime = "10:00",
  canEditEvent,
  canCreateEvent = false,
  isCreating = false,
  onCreate,
  onSave,
  onOpenInEvents,
  onOpenService,
  onOpenResponsibilities,
}) => {
  const { t } = useI18n();
  const { settings } = useOrgSettings();
  const [draft, setDraft] = useState<EventDraft | null>(() => (event ? eventToDraft(event) : null));
  const [error, setError] = useState<string | null>(null);
  const lastEventIdRef = useRef<string | null>(event?.id ?? null);

  const saveRef = useRef(onSave);
  useEffect(() => {
    saveRef.current = onSave;
  }, [onSave]);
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
      setError(t("serviceDetail.eventSaveError"));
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

  useEffect(() => {
    if (lastEventIdRef.current === (event?.id ?? null)) return;
    lastEventIdRef.current = event?.id ?? null;
    setDraft(event ? eventToDraft(event) : null);
    setError(null);
  }, [event]);

  if (!event || !draft) {
    if (!service) {
      return (
        <div className="flex min-h-0 flex-1 items-center justify-center p-8 text-center">
          <p className="text-muted">{t("eventDetail.notFoundDesc")}</p>
        </div>
      );
    }

    return (
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid w-full max-w-6xl items-start gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10 lg:p-8">
          <div className="max-w-xl">
            <Badge variant="neutral">{t("serviceDetail.noLinkedEvent")}</Badge>
            <h2 className="mt-2 text-display text-m3-text">
              {t("serviceDetail.eventMissingTitle")}
            </h2>
            <p className="mt-2 text-muted">{t("serviceDetail.eventMissingDesc")}</p>
            <Button
              variant="primary"
              className="mt-5"
              disabled={!canCreateEvent || isCreating}
              isLoading={isCreating}
              onClick={() => void onCreate()}
            >
              {isCreating ? t("serviceDetail.eventCreating") : t("serviceDetail.eventCreate")}
            </Button>
            <p className="mt-3 text-caption">{t("serviceDetail.eventCreateHint")}</p>
            {!canCreateEvent && (
              <p className="mt-2 text-xs font-medium text-m3-warning">
                {t("serviceDetail.eventCreateBlocked")}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-m3-border bg-m3-card">
            <div className="border-b border-m3-border px-4 py-3">
              <p className="text-label">{t("serviceDetail.eventCreatePreview")}</p>
            </div>
            <dl className="divide-y divide-m3-border/60 px-4 text-sm">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-m3-secondary">{t("serviceDetail.eventTitleLabel")}</dt>
                <dd className="truncate font-medium text-m3-text">{service.name}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-m3-secondary">{t("serviceDetail.eventDateLabel")}</dt>
                <dd className="font-medium tabular-nums text-m3-text">{toDateKey(service.date)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-m3-secondary">{t("serviceDetail.eventTimeLabel")}</dt>
                <dd className="font-medium tabular-nums text-m3-text">{defaultStartTime}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-m3-secondary">{t("serviceDetail.eventDurationLabel")}</dt>
                <dd className="font-medium tabular-nums text-m3-text">
                  {timing && timing.plannedMinutes > 0
                    ? t("agenda.minutes", { minutes: timing.plannedMinutes })
                    : t("agenda.minutes", { minutes: 90 })}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-m3-secondary">{t("agenda.responsibilities")}</dt>
                <dd className="font-medium text-m3-text">
                  {t("serviceDetail.eventCreatePreviewEmpty")}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    );
  }

  const endTime = addMinutesToClock(draft.time, Number(draft.durationMinutes) || 0);
  const plannedMinutes = timing?.plannedMinutes ?? 0;
  const planSeconds = timing?.totalSeconds ?? 0;
  const overrun = Math.max(0, plannedMinutes - (Number(draft.durationMinutes) || 0));
  const responsibilities = event.responsibilities;
  const assigned = responsibilities.filter((item) => item.assignees.length > 0).length;
  const assigneeList: Assignee[] = [];
  const seenAssignees = new Set<string>();
  for (const responsibility of responsibilities) {
    for (const assignee of responsibility.assignees) {
      const key =
        assignee.type === "member"
          ? `member:${assignee.memberId}`
          : `external:${assignee.name.trim().toLowerCase()}`;
      if (seenAssignees.has(key)) continue;
      seenAssignees.add(key);
      assigneeList.push(assignee);
    }
  }
  const titleMissing = !draft.title.trim();
  const durationInvalid = !(Number(draft.durationMinutes) > 0);
  const eventTypes = resolveEventTypes(settings.agenda.eventTypes, getDefaultEventTypes(t), [
    draft.type,
  ]);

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
      <div className="grid lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 px-4 py-5 sm:px-6 lg:px-8">
          {!canEditEvent && (
            <p className="mb-4 rounded-md border border-m3-warning/30 bg-m3-warning/10 px-3 py-2 text-xs font-medium text-m3-warning">
              {t("serviceDetail.eventReadOnly")}
            </p>
          )}

          <section>
            <SectionLabel>{t("serviceDetail.eventSectionIdentity")}</SectionLabel>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input
                  label={t("serviceDetail.eventTitleLabel")}
                  value={draft.title}
                  onChange={(event_) => update({ title: event_.target.value })}
                  disabled={!canEditEvent}
                  error={titleMissing ? t("serviceDetail.eventTitleRequired") : undefined}
                />
              </div>
              <div className="space-y-1.5">
                <span className="text-label">{t("serviceDetail.eventTypeLabel")}</span>
                <SpringDropdown
                  ariaLabel={t("serviceDetail.eventTypeLabel")}
                  options={eventTypes.map((type) => ({ id: type, label: type }))}
                  mode="single"
                  selected={draft.type}
                  onChange={(type) => update({ type })}
                  disabled={!canEditEvent || eventTypes.length === 0}
                  className="w-full"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-label ml-0.5">{t("serviceDetail.eventColorLabel")}</span>
                <div className="flex min-h-10 items-center gap-1.5">
                  {(Object.keys(EVENT_COLOR_CLASSES) as TEventColor[]).map((color) => (
                    <button
                      key={color}
                      type="button"
                      disabled={!canEditEvent}
                      aria-label={t("serviceDetail.eventColorOption", { color })}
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
          </section>

          <section className="mt-6 border-t border-m3-border pt-5">
            <SectionLabel>{t("serviceDetail.eventSectionSchedule")}</SectionLabel>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <Input
                label={t("serviceDetail.eventDateLabel")}
                type="date"
                value={draft.date}
                onChange={(event_) => update({ date: event_.target.value })}
                disabled={!canEditEvent}
              />
              <Input
                label={t("serviceDetail.eventTimeLabel")}
                type="time"
                value={draft.time}
                onChange={(event_) => update({ time: event_.target.value })}
                disabled={!canEditEvent}
              />
              <Input
                label={t("serviceDetail.eventDurationLabel")}
                type="number"
                min={5}
                step={5}
                value={draft.durationMinutes}
                onChange={(event_) => update({ durationMinutes: event_.target.value })}
                disabled={!canEditEvent}
                error={durationInvalid ? t("serviceDetail.eventDurationInvalid") : undefined}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                {draft.time && endTime
                  ? t("serviceDetail.eventWindow", { start: draft.time, end: endTime })
                  : t("serviceDetail.notScheduled")}
              </span>
              {(service || linkedService || planSeconds > 0) && (
                <span className="tabular-nums">
                  {t("serviceDetail.eventPlanDuration", {
                    duration: formatClockDuration(planSeconds),
                  })}
                </span>
              )}
              {overrun > 0 && (
                <Badge variant="warning">{t("serviceDetail.overrun", { minutes: overrun })}</Badge>
              )}
            </div>
          </section>

          <section className="mt-6 border-t border-m3-border pt-5">
            <SectionLabel>{t("serviceDetail.eventSectionPlace")}</SectionLabel>
            <div className="grid gap-3">
              <Input
                label={t("serviceDetail.eventLocationLabel")}
                value={draft.location}
                onChange={(event_) => update({ location: event_.target.value })}
                disabled={!canEditEvent}
                icon={<MapPin className="h-4 w-4 text-m3-secondary" />}
              />
              <div className="flex flex-col gap-1.5">
                <label className="text-label ml-0.5" htmlFor="service-event-notes">
                  {t("serviceDetail.eventNotesLabel")}
                </label>
                <textarea
                  id="service-event-notes"
                  rows={4}
                  value={draft.notes}
                  onChange={(event_) => update({ notes: event_.target.value })}
                  disabled={!canEditEvent}
                  className="min-h-24 w-full resize-y rounded-md border border-m3-border bg-m3-card px-3 py-2 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60"
                />
              </div>
            </div>
          </section>

          <p className="mt-5 border-t border-m3-border pt-3 text-caption">
            {t("serviceDetail.eventAutosaveHint")}
          </p>

          {error && (
            <p role="alert" className="mt-3 text-xs font-semibold text-m3-danger">
              {error}
            </p>
          )}
        </div>

        <aside className="border-t border-m3-border bg-m3-sidebar/20 px-4 py-5 sm:px-6 lg:border-l lg:border-t-0">
          <div>
            <SectionLabel>{t("serviceDetail.eventSectionLinked")}</SectionLabel>
            {service ? (
              <>
                <p className="truncate text-sm font-medium text-m3-text">{service.name}</p>
                <p className="mt-0.5 text-caption tabular-nums">
                  {t("serviceDetail.planSummary", {
                    count: service.elements?.length ?? 0,
                    duration: formatClockDuration(planSeconds),
                  })}
                </p>
                {onOpenInEvents && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 w-full"
                    onClick={onOpenInEvents}
                    icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    {t("serviceDetail.eventOpenInEvents")}
                  </Button>
                )}
              </>
            ) : linkedService ? (
              <>
                <p className="truncate text-sm font-medium text-m3-text">{linkedService.name}</p>
                <p className="mt-0.5 text-caption tabular-nums">
                  {formatLongDate(linkedService.date, t)}
                </p>
                {onOpenService && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 w-full"
                    onClick={onOpenService}
                    icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    {t("agenda.openService")}
                  </Button>
                )}
              </>
            ) : (
              <p className="text-sm font-medium text-m3-secondary">
                {t("eventDetail.overview.standalone")}
              </p>
            )}
          </div>

          <div className="mt-5 border-t border-m3-border pt-4">
            <div className="flex items-center justify-between gap-2">
              <SectionLabel>{t("agenda.responsibilities")}</SectionLabel>
              <Users className="mb-3 h-3.5 w-3.5 text-m3-secondary" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-m3-text">
              {responsibilities.length === 0
                ? t("serviceDetail.noResponsibilitiesYet")
                : t("serviceDetail.responsibilitiesCoverage", {
                    assigned,
                    total: responsibilities.length,
                  })}
            </p>
            {assigneeList.length > 0 && (
              <div
                className="mt-2"
                role="group"
                aria-label={t("serviceDetail.responsibilityPeople")}
              >
                <AvatarStack assignees={assigneeList} max={5} />
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              className="mt-2 w-full"
              onClick={onOpenResponsibilities}
              icon={<Users className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {t("serviceDetail.tabs.responsibilities")}
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
};
