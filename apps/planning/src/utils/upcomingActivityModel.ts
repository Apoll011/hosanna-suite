/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { AgendaEvent, Service } from "@hosanna/workspace-data/types";
import { buildEventListEntries } from "./eventListModel";
import { buildServiceListEntries, daysUntil, todayKey } from "./serviceListModel";

export type UpcomingActivityKind = "event" | "service";
export type UpcomingActivityStatus = "draft" | "published";

export interface UpcomingActivity {
  id: string;
  targetId: string;
  kind: UpcomingActivityKind;
  title: string;
  dateKey: string;
  startTime: string | null;
  daysFromToday: number;
  location: string | null;
  status: UpcomingActivityStatus | null;
  itemCount: number;
  openRoles: number;
}

function sortKey(activity: UpcomingActivity): string {
  return `${activity.dateKey}T${activity.startTime ?? "00:00"}`;
}

export function buildUpcomingActivities(
  events: readonly AgendaEvent[],
  services: readonly Service[],
  now: Date = new Date(),
): UpcomingActivity[] {
  const nowMs = now.getTime();
  const today = todayKey(now);
  const eventEntries = buildEventListEntries(events, services, now).filter(
    (entry) => entry.startsAt >= nowMs,
  );
  const linkedServiceIds = new Set(
    eventEntries
      .map((entry) => entry.event.linkedServiceId)
      .filter((id): id is string => Boolean(id)),
  );
  const serviceEntries = buildServiceListEntries(services, events).filter(
    (entry) =>
      !entry.service.archived &&
      entry.dateKey >= today &&
      !linkedServiceIds.has(entry.service.id),
  );

  return [
    ...eventEntries.map<UpcomingActivity>((entry) => ({
      id: `event:${entry.event.id}`,
      targetId: entry.event.id,
      kind: "event",
      title: entry.event.title,
      dateKey: entry.dateKey,
      startTime: entry.event.time.trim() || null,
      daysFromToday: entry.daysFromToday,
      location: entry.event.location?.trim() || null,
      status: null,
      itemCount: 0,
      openRoles: entry.openResponsibilityCount,
    })),
    ...serviceEntries.map<UpcomingActivity>((entry) => ({
      id: `service:${entry.service.id}`,
      targetId: entry.service.id,
      kind: "service",
      title: entry.service.name,
      dateKey: entry.dateKey,
      startTime: entry.startTime,
      daysFromToday: daysUntil(entry.dateKey, now),
      location: entry.location,
      status: entry.status === "draft" ? "draft" : "published",
      itemCount: entry.elementCount,
      openRoles: entry.responsibilityCount - entry.assignedResponsibilityCount,
    })),
  ].sort((a, b) => sortKey(a).localeCompare(sortKey(b)) || a.title.localeCompare(b.title));
}
