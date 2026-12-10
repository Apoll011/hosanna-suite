/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TEventColor } from "@hosanna/workspace-data/types";

export interface EventDraft {
  title: string;
  type: string;
  date: string;
  time: string;
  durationMinutes: number;
  location: string;
  notes: string;
  color: TEventColor;
}

export interface EventDraftDefaults {
  type: string;
  date: string;
  time: string;
  durationMinutes: number;
}

export const DURATION_PRESETS = [30, 45, 60, 90, 120];
export const NOTES_MAX = 500;
export const DURATION_MIN = 5;
export const DURATION_MAX = 720;

export const EVENT_COLOR_OPTIONS: TEventColor[] = [
  "blue",
  "green",
  "red",
  "yellow",
  "purple",
  "orange",
  "gray",
];

export const EVENT_COLOR_CLASSES: Record<TEventColor, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  yellow: "bg-amber-400",
  purple: "bg-purple-500",
  orange: "bg-orange-500",
  gray: "bg-neutral-500",
};

export function buildEventDraft(
  initial: Partial<EventDraft> | undefined,
  defaults: EventDraftDefaults,
): EventDraft {
  return {
    title: initial?.title ?? "",
    type: initial?.type ?? defaults.type,
    date: initial?.date ?? defaults.date,
    time: initial?.time ?? defaults.time,
    durationMinutes: initial?.durationMinutes ?? defaults.durationMinutes,
    location: initial?.location ?? "",
    notes: initial?.notes ?? "",
    color: initial?.color ?? "blue",
  };
}

export function eventToDraft(event: {
  title: string;
  type: string;
  date: string;
  time: string;
  durationMinutes: number;
  location?: string | null;
  notes?: string | null;
  color?: TEventColor | null;
}): EventDraft {
  return {
    title: event.title,
    type: event.type,
    date: event.date.slice(0, 10),
    time: event.time,
    durationMinutes: event.durationMinutes,
    location: event.location ?? "",
    notes: event.notes ?? "",
    color: event.color ?? "blue",
  };
}

function normalized(draft: EventDraft): EventDraft {
  return {
    ...draft,
    title: draft.title.trim(),
    location: draft.location.trim(),
    notes: draft.notes.trim(),
  };
}

export function isDraftDirty(draft: EventDraft, baseline: EventDraft): boolean {
  const a = normalized(draft);
  const b = normalized(baseline);
  return (
    a.title !== b.title ||
    a.type !== b.type ||
    a.date !== b.date ||
    a.time !== b.time ||
    a.durationMinutes !== b.durationMinutes ||
    a.location !== b.location ||
    a.notes !== b.notes ||
    a.color !== b.color
  );
}

export function clampDuration(minutes: number): number {
  if (!Number.isFinite(minutes)) return DURATION_MIN;
  return Math.min(DURATION_MAX, Math.max(DURATION_MIN, Math.round(minutes)));
}

export function addMinutesToClock(time: string, minutes: number): string | null {
  const [hours, mins] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(mins)) return null;
  const total = (hours * 60 + mins + Math.max(0, minutes)) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(
    2,
    "0",
  )}`;
}
