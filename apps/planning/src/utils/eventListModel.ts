/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { AgendaEvent, Service } from "@hosanna/workspace-data/types";
import { daysUntil, toDateKey } from "./serviceListModel";

export type EventPeriod = "upcoming" | "past" | "all";
export type EventRange = "any" | "7" | "30" | "90";
export type EventScope = "all" | "linked" | "standalone";
export type EventTypeFilter = string;

export interface EventListEntry {
  event: AgendaEvent;
  dateKey: string;
  startsAt: number;
  endTime: string | null;
  linkedService: Service | null;
  isLinked: boolean;
  isPast: boolean;
  daysFromToday: number;
  responsibilityCount: number;
  assignedResponsibilityCount: number;
  openResponsibilityCount: number;
}

export interface EventListQuery {
  period: EventPeriod;
  range: EventRange;
  type: EventTypeFilter;
  scope: EventScope;
  search: string;
  now?: Date;
}

export interface EventGroup {
  key: string;
  entries: EventListEntry[];
}

export interface EventSummary {
  next: EventListEntry | null;
  upcomingCount: number;
  pastCount: number;
  nextSevenDaysCount: number;
  standaloneCount: number;
  linkedCount: number;
  openRolesCount: number;
}

function addMinutesToClock(time: string, minutes: number): string | null {
  const [hours, mins] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(mins) || minutes <= 0) return null;
  const total = Math.min(24 * 60 - 1, Math.max(0, hours * 60 + mins + minutes));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function eventStartTime(dateKey: string, time: string): number {
  const parsed = new Date(`${dateKey}T${time || "00:00"}`).getTime();
  if (!Number.isNaN(parsed)) return parsed;
  const fallback = new Date(`${dateKey}T00:00`).getTime();
  return Number.isNaN(fallback) ? 0 : fallback;
}

export function buildEventListEntries(
  events: readonly AgendaEvent[],
  services: readonly Service[],
  now: Date = new Date(),
): EventListEntry[] {
  const servicesById = new Map(services.map((service) => [service.id, service]));

  return events.map((event) => {
    const dateKey = toDateKey(event.date);
    const startsAt = eventStartTime(dateKey, event.time);
    const responsibilityCount = event.responsibilities.length;
    const assignedResponsibilityCount = event.responsibilities.filter(
      (responsibility) => responsibility.assignees.length > 0,
    ).length;

    return {
      event,
      dateKey,
      startsAt,
      endTime: addMinutesToClock(event.time, Number(event.durationMinutes || 0)),
      linkedService: event.linkedServiceId
        ? (servicesById.get(event.linkedServiceId) ?? null)
        : null,
      isLinked: Boolean(event.linkedServiceId),
      isPast: startsAt < now.getTime(),
      daysFromToday: daysUntil(dateKey, now),
      responsibilityCount,
      assignedResponsibilityCount,
      openResponsibilityCount: responsibilityCount - assignedResponsibilityCount,
    };
  });
}

function matchesPeriod(entry: EventListEntry, period: EventPeriod): boolean {
  if (period === "upcoming") return !entry.isPast;
  if (period === "past") return entry.isPast;
  return true;
}

function matchesRange(entry: EventListEntry, range: EventRange, now: Date): boolean {
  if (range === "any") return true;
  const windowMs = Number(range) * 86_400_000;
  const nowMs = now.getTime();
  return Math.abs(entry.startsAt - nowMs) <= windowMs;
}

function matchesType(entry: EventListEntry, type: EventTypeFilter): boolean {
  if (type === "all") return true;
  return entry.event.type === type;
}

function matchesScope(entry: EventListEntry, scope: EventScope): boolean {
  if (scope === "linked") return entry.isLinked;
  if (scope === "standalone") return !entry.isLinked;
  return true;
}

function matchesSearch(entry: EventListEntry, search: string): boolean {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  const haystack = [
    entry.event.title,
    entry.event.type,
    entry.event.location ?? "",
    entry.event.notes ?? "",
    entry.linkedService?.name ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

export function filterEventEntries(
  entries: readonly EventListEntry[],
  query: EventListQuery,
): EventListEntry[] {
  const now = query.now ?? new Date();

  return entries
    .filter(
      (entry) =>
        matchesPeriod(entry, query.period) &&
        matchesRange(entry, query.range, now) &&
        matchesType(entry, query.type) &&
        matchesScope(entry, query.scope) &&
        matchesSearch(entry, query.search),
    )
    .sort((a, b) => {
      if (query.period === "all" && a.isPast !== b.isPast) {
        return a.isPast ? 1 : -1;
      }
      const compareTime = a.startsAt - b.startsAt;
      if (compareTime !== 0) {
        const descending = query.period === "past" || (query.period === "all" && a.isPast);
        return descending ? -compareTime : compareTime;
      }
      return a.event.title.localeCompare(b.event.title);
    });
}

export function groupEventEntries(entries: readonly EventListEntry[]): EventGroup[] {
  const groups: EventGroup[] = [];
  const byKey = new Map<string, EventGroup>();
  for (const entry of entries) {
    const key = entry.dateKey.slice(0, 7);
    let group = byKey.get(key);
    if (!group) {
      group = { key, entries: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    group.entries.push(entry);
  }
  return groups;
}

export function summarizeEventEntries(
  entries: readonly EventListEntry[],
  now: Date = new Date(),
): EventSummary {
  const upcoming = entries
    .filter((entry) => !entry.isPast)
    .sort((a, b) => a.startsAt - b.startsAt);
  const sevenDaysEnd = now.getTime() + 7 * 86_400_000;

  return {
    next: upcoming[0] ?? null,
    upcomingCount: upcoming.length,
    pastCount: entries.length - upcoming.length,
    nextSevenDaysCount: upcoming.filter((entry) => entry.startsAt <= sevenDaysEnd).length,
    standaloneCount: upcoming.filter((entry) => !entry.isLinked).length,
    linkedCount: upcoming.filter((entry) => entry.isLinked).length,
    openRolesCount: upcoming.filter((entry) => entry.openResponsibilityCount > 0).length,
  };
}

export function getEventTypes(entries: readonly EventListEntry[]): string[] {
  return Array.from(
    new Set(entries.map((entry) => entry.event.type).filter((type): type is string => !!type)),
  ).sort((a, b) => a.localeCompare(b));
}
