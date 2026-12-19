/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type {
  AgendaEvent,
  Service,
  ServiceElement,
  TEventColor,
} from "@hosanna/workspace-data/types";
import { toDateKey } from "./serviceListModel";
import { serviceElementAssigneesMatch } from "./serviceElementAssignees";

export type PlannerTab = "service" | "responsibilities" | "event";

export interface PlannerTiming {
  totalSeconds: number;
  timedCount: number;
  untimedCount: number;
  startTime: string | null;
  endTime: string | null;
  plannedMinutes: number;
  overrunMinutes: number;
}

export interface ServiceEventDefaults {
  title: string;
  type: string;
  date: string;
  time: string;
  durationMinutes: number;
  location: string;
  notes: string;
  color: TEventColor;
  linkedServiceId: string;
}

export const DEFAULT_EVENT_MINUTES = 90;

export function sortServiceElements(elements: readonly ServiceElement[]): ServiceElement[] {
  return [...elements].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

export function patchServiceElement(
  elements: readonly ServiceElement[],
  id: string,
  patch: Partial<ServiceElement>,
): ServiceElement[] {
  return elements.map((element) => (element.id === id ? { ...element, ...patch } : element));
}

export function removeServiceElement(
  elements: readonly ServiceElement[],
  id: string,
): ServiceElement[] {
  return elements.filter((element) => element.id !== id);
}

export function insertServiceElement(
  elements: readonly ServiceElement[],
  element: ServiceElement,
  beforeId?: string | null,
): ServiceElement[] {
  const next = [...elements];
  if (beforeId) {
    const index = next.findIndex((item) => item.id === beforeId);
    if (index !== -1) {
      next.splice(index, 0, element);
      return next;
    }
  }
  next.push(element);
  return next;
}

export function moveServiceElement(
  elements: readonly ServiceElement[],
  id: string,
  direction: -1 | 1,
): ServiceElement[] | null {
  const index = elements.findIndex((element) => element.id === id);
  if (index === -1) return null;
  const target = index + direction;
  if (target < 0 || target >= elements.length) return null;
  const next = [...elements];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

/** Returns null when the drop would not change the order. */
export function reorderServiceElements(
  elements: readonly ServiceElement[],
  draggedId: string,
  targetId: string,
  edge: "top" | "bottom",
): ServiceElement[] | null {
  if (draggedId === targetId) return null;
  const fromIndex = elements.findIndex((element) => element.id === draggedId);
  const targetIndex = elements.findIndex((element) => element.id === targetId);
  if (fromIndex === -1 || targetIndex === -1) return null;

  let insertIndex = targetIndex;
  if (edge === "bottom" && fromIndex > targetIndex) insertIndex = targetIndex + 1;
  if (edge === "top" && fromIndex < targetIndex) insertIndex = targetIndex - 1;

  const next = [...elements];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(Math.max(0, Math.min(insertIndex, next.length)), 0, moved);
  return next;
}

export function withPositions(elements: readonly ServiceElement[]): ServiceElement[] {
  return elements.map((element, index) => ({ ...element, position: index }));
}

export function formatClockDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export function formatMinutesAsDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes || 0));
  const hours = Math.floor(safe / 60);
  const rest = safe % 60;
  if (hours && rest) return `${hours}h ${String(rest).padStart(2, "0")}m`;
  if (hours) return `${hours}h`;
  return `${rest}m`;
}

export function parseDurationInput(value: string): number {
  const normalized = value.trim();
  if (!normalized) return 0;
  if (!normalized.includes(":")) {
    const minutes = parseInt(normalized.replace(/\D/g, ""), 10);
    return Number.isFinite(minutes) && minutes > 0 ? minutes * 60 : 0;
  }
  const [rawMinutes, rawSeconds = "0"] = normalized.split(":");
  const minutes = Number(rawMinutes.replace(/\D/g, "") || "0");
  const seconds = Number(rawSeconds.replace(/\D/g, "") || "0");
  if (!Number.isFinite(minutes) || !Number.isFinite(seconds)) return 0;
  return Math.max(0, minutes * 60 + Math.min(59, seconds));
}

export function addMinutesToClock(time: string, minutes: number): string | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(mins)) return null;
  const total = Math.min(24 * 60 - 1, Math.max(0, hours * 60 + mins + Math.round(minutes)));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function summarizeTiming(
  elements: readonly ServiceElement[],
  options: { startTime?: string | null; eventMinutes?: number } = {},
): PlannerTiming {
  let totalSeconds = 0;
  let timedCount = 0;
  let untimedCount = 0;

  for (const element of elements) {
    const seconds = Math.max(0, Number(element.duration || 0));
    if (seconds > 0) {
      totalSeconds += seconds;
      timedCount += 1;
    } else {
      untimedCount += 1;
    }
  }

  const plannedMinutes = Math.round(totalSeconds / 60);
  const startTime = options.startTime ?? null;
  const eventMinutes = Math.max(0, Number(options.eventMinutes || 0));

  return {
    totalSeconds,
    timedCount,
    untimedCount,
    startTime,
    endTime: startTime ? addMinutesToClock(startTime, plannedMinutes) : null,
    plannedMinutes,
    overrunMinutes: eventMinutes > 0 ? Math.max(0, plannedMinutes - eventMinutes) : 0,
  };
}

export function findLinkedEvent(
  serviceId: string,
  events: readonly AgendaEvent[],
  serviceDate?: string,
): AgendaEvent | null {
  const linked = events.filter((event) => event.linkedServiceId === serviceId);
  if (linked.length === 0) return null;

  const sorted = [...linked].sort((a, b) =>
    a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date),
  );

  if (serviceDate) {
    const dateKey = toDateKey(serviceDate);
    const sameDay = sorted.find((event) => toDateKey(event.date) === dateKey);
    if (sameDay) return sameDay;
  }

  return sorted[0];
}

export function eventDefaultsForService(
  service: Service,
  options: {
    usualStartTime?: string;
    defaultType: string;
    location?: string | null;
  },
): ServiceEventDefaults {
  const timing = summarizeTiming(service.elements ?? []);
  const durationMinutes =
    timing.plannedMinutes > 0 ? Math.max(15, timing.plannedMinutes) : DEFAULT_EVENT_MINUTES;

  return {
    title: service.name,
    type: options.defaultType,
    date: toDateKey(service.date),
    time: options.usualStartTime || "10:00",
    durationMinutes,
    location: options.location?.trim() || "",
    notes: service.notes || "",
    color: "blue",
    linkedServiceId: service.id,
  };
}

export interface LeaderStageState {
  current: ServiceElement | null;
  previous: ServiceElement | null;
  next: ServiceElement | null;
  activeIndex: number;
  total: number;
}

export function resolveLeaderStageState(
  elements: readonly ServiceElement[],
  activeId: string | null,
): LeaderStageState {
  if (elements.length === 0) {
    return {
      current: null,
      previous: null,
      next: null,
      activeIndex: -1,
      total: 0,
    };
  }
  const matchedIndex = activeId ? elements.findIndex((element) => element.id === activeId) : -1;
  const activeIndex = matchedIndex >= 0 ? matchedIndex : 0;
  return {
    current: elements[activeIndex] ?? null,
    previous: elements[activeIndex - 1] ?? null,
    next: elements[activeIndex + 1] ?? null,
    activeIndex,
    total: elements.length,
  };
}

export function elementsMatch(
  a: readonly ServiceElement[] | undefined,
  b: readonly ServiceElement[] | undefined,
): boolean {
  if (!a || !b) return a === b;
  if (a.length !== b.length) return false;
  return a.every((element, index) => {
    const other = b[index];
    return (
      element.id === other.id &&
      element.title === other.title &&
      element.content === other.content &&
      element.passage === other.passage &&
      element.notes === other.notes &&
      element.songId === other.songId &&
      Number(element.duration || 0) === Number(other.duration || 0) &&
      serviceElementAssigneesMatch(element.assignees, other.assignees)
    );
  });
}
