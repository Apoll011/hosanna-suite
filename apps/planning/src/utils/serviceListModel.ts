/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { AgendaEvent, Service } from "@hosanna/workspace-data/types";

export type ServicePeriod = "upcoming" | "past" | "all";
export type ServiceRange = "any" | "7" | "30" | "90";
export type ServiceStatus = "draft" | "published" | "archived";
export type ServiceStatusFilter = "all" | ServiceStatus;
/** `all`, `none` (no linked event), or an exact linked event type. */
export type ServiceTypeFilter = string;

export interface ServiceListEntry {
  service: Service;
  event: AgendaEvent | null;
  dateKey: string;
  status: ServiceStatus;
  elementCount: number;
  songCount: number;
  totalDurationSeconds: number;
  responsibilityCount: number;
  assignedResponsibilityCount: number;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  eventType: string | null;
}

export interface ServiceListQuery {
  period: ServicePeriod;
  range: ServiceRange;
  type: ServiceTypeFilter;
  status: ServiceStatusFilter;
  search: string;
  now?: Date;
}

export interface ServiceGroup {
  key: string;
  entries: ServiceListEntry[];
}

export interface ServiceSummary {
  next: ServiceListEntry | null;
  upcomingCount: number;
  windowCount: number;
  needsPreparation: number;
  assignmentsPending: number;
}

const PLAIN_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function toDateKey(value: string | Date): string {
  if (typeof value === "string") {
    const key = value.slice(0, 10);
    if (PLAIN_DATE.test(key)) return key;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return typeof value === "string" ? value.slice(0, 10) : "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function addDaysToKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

export function daysUntil(key: string, now: Date = new Date()): number {
  const today = todayKey(now);
  const start = new Date(`${today}T00:00:00`);
  const target = new Date(`${key}T00:00:00`);
  return Math.round((target.getTime() - start.getTime()) / 86_400_000);
}

function pickLinkedEvent(
  service: Service,
  dateKey: string,
  events: AgendaEvent[],
): AgendaEvent | null {
  if (events.length === 0) return null;
  const sorted = [...events].sort((a, b) =>
    a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date),
  );
  return sorted.find((event) => toDateKey(event.date) === dateKey) ?? sorted[0];
}

function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(mins)) return "";
  const total = Math.min(24 * 60 - 1, Math.max(0, hours * 60 + mins + minutes));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function buildServiceListEntries(
  services: readonly Service[],
  events: readonly AgendaEvent[],
): ServiceListEntry[] {
  const eventsByService = new Map<string, AgendaEvent[]>();
  for (const event of events) {
    if (!event.linkedServiceId) continue;
    const list = eventsByService.get(event.linkedServiceId) ?? [];
    list.push(event);
    eventsByService.set(event.linkedServiceId, list);
  }

  return services.map((service) => {
    const dateKey = toDateKey(service.date);
    const event = pickLinkedEvent(service, dateKey, eventsByService.get(service.id) ?? []);
    const elements = service.elements ?? [];
    const elementCount = elements.length;
    const songCount = elements.filter((element) => element.type === "song").length;
    const totalDurationSeconds = elements.reduce(
      (total, element) => total + Math.max(0, Number(element.duration || 0)),
      0,
    );
    const responsibilities = event?.responsibilities ?? [];
    const responsibilityCount = responsibilities.length;
    const assignedResponsibilityCount = responsibilities.filter(
      (responsibility) => responsibility.assignees.length > 0,
    ).length;
    const startTime = event?.time || null;
    const durationMinutes = Number(event?.durationMinutes || 0);
    const endTime =
      startTime && durationMinutes > 0 ? addMinutes(startTime, durationMinutes) : null;

    let status: ServiceStatus;
    if (service.archived) status = "archived";
    else if (service.draft) status = "draft";
    else status = "published";

    return {
      service,
      event,
      dateKey,
      status,
      elementCount,
      songCount,
      totalDurationSeconds,
      responsibilityCount,
      assignedResponsibilityCount,
      startTime,
      endTime,
      location: event?.location?.trim() || null,
      eventType: event?.type?.trim() || null,
    };
  });
}

export function serviceStatus(entry: ServiceListEntry): ServiceStatus {
  return entry.status;
}

function matchesStatus(entry: ServiceListEntry, status: ServiceStatusFilter): boolean {
  if (status === "all") return !entry.service.archived;
  return entry.status === status;
}

function matchesPeriod(entry: ServiceListEntry, period: ServicePeriod, today: string): boolean {
  if (period === "upcoming") return entry.dateKey >= today;
  if (period === "past") return entry.dateKey < today;
  return true;
}

function matchesRange(
  entry: ServiceListEntry,
  period: ServicePeriod,
  range: ServiceRange,
  today: string,
): boolean {
  if (range === "any") return true;
  const days = Number(range);
  const start = addDaysToKey(today, -days);
  const end = addDaysToKey(today, days);
  if (period === "upcoming") return entry.dateKey >= today && entry.dateKey <= end;
  if (period === "past") return entry.dateKey >= start && entry.dateKey < today;
  return entry.dateKey >= start && entry.dateKey <= end;
}

function matchesType(entry: ServiceListEntry, type: ServiceTypeFilter): boolean {
  if (type === "all") return true;
  if (type === "none") return !entry.eventType;
  return entry.eventType === type;
}

function matchesSearch(entry: ServiceListEntry, search: string): boolean {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  const haystack = [
    entry.service.name,
    entry.service.notes ?? "",
    entry.event?.title ?? "",
    entry.eventType ?? "",
    entry.location ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

export function filterServiceEntries(
  entries: readonly ServiceListEntry[],
  query: ServiceListQuery,
): ServiceListEntry[] {
  const today = todayKey(query.now);
  const direction = query.period === "upcoming" ? 1 : -1;
  return entries
    .filter(
      (entry) =>
        matchesStatus(entry, query.status) &&
        matchesPeriod(entry, query.period, today) &&
        matchesRange(entry, query.period, query.range, today) &&
        matchesType(entry, query.type) &&
        matchesSearch(entry, query.search),
    )
    .sort((a, b) => {
      if (a.dateKey !== b.dateKey) return a.dateKey < b.dateKey ? -direction : direction;
      const timeA = a.startTime ?? "";
      const timeB = b.startTime ?? "";
      if (timeA !== timeB) return timeA < timeB ? -direction : direction;
      return a.service.name.localeCompare(b.service.name);
    });
}

export function groupServiceEntries(entries: readonly ServiceListEntry[]): ServiceGroup[] {
  const groups: ServiceGroup[] = [];
  const byKey = new Map<string, ServiceGroup>();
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

export function summarizeServiceEntries(
  entries: readonly ServiceListEntry[],
  now: Date = new Date(),
  windowDays = 30,
): ServiceSummary {
  const today = todayKey(now);
  const windowEnd = addDaysToKey(today, windowDays);
  const upcoming = entries
    .filter((entry) => !entry.service.archived && entry.dateKey >= today)
    .sort((a, b) => (a.dateKey === b.dateKey ? 0 : a.dateKey < b.dateKey ? -1 : 1));

  return {
    next: upcoming[0] ?? null,
    upcomingCount: upcoming.length,
    windowCount: upcoming.filter((entry) => entry.dateKey <= windowEnd).length,
    needsPreparation: upcoming.filter((entry) => entry.status === "draft").length,
    assignmentsPending: upcoming.filter(
      (entry) =>
        entry.responsibilityCount > 0 &&
        entry.assignedResponsibilityCount < entry.responsibilityCount,
    ).length,
  };
}

export function getServiceTypes(entries: readonly ServiceListEntry[]): string[] {
  return Array.from(
    new Set(entries.map((entry) => entry.eventType).filter((type): type is string => !!type)),
  ).sort((a, b) => a.localeCompare(b));
}
