/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export interface PlanningNavCountEvent {
  date: string;
  time: string;
  linkedServiceId?: string | null;
  isDeleted?: boolean;
}

export interface PlanningNavCountService {
  archived?: boolean;
  isDeleted?: boolean;
}

export interface PlanningNavCounts {
  /** Events starting in the current calendar month. */
  calendar: number;
  /** Non-deleted standalone events. */
  events: number;
  /** Non-archived services. */
  services: number;
  /** Deleted services and events. */
  trash: number;
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function countCalendarEvents(events: readonly PlanningNavCountEvent[], now: Date): number {
  const prefix = monthKey(now);
  return events.filter((event) => !event.isDeleted && event.date.startsWith(prefix)).length;
}

export function countUpcomingEvents(events: readonly PlanningNavCountEvent[], now: Date): number {
  return events.filter((event) => {
    if (event.isDeleted) return false;
    const startsAt = new Date(`${event.date}T${event.time || "00:00"}`);
    return !Number.isNaN(startsAt.getTime()) && startsAt >= now;
  }).length;
}

export function countActiveEvents(events: readonly PlanningNavCountEvent[]): number {
  return events.filter((event) => !event.isDeleted && !event.linkedServiceId).length;
}

export function countActiveServices(services: readonly PlanningNavCountService[]): number {
  return services.filter((service) => !service.isDeleted && !service.archived).length;
}

export function countTrash(
  services: readonly PlanningNavCountService[],
  events: readonly PlanningNavCountEvent[],
): number {
  return (
    services.filter((service) => service.isDeleted).length +
    events.filter((event) => event.isDeleted).length
  );
}

export function getPlanningNavCounts(
  services: readonly PlanningNavCountService[],
  events: readonly PlanningNavCountEvent[],
  now: Date,
): PlanningNavCounts {
  return {
    calendar: countCalendarEvents(events, now),
    events: countActiveEvents(events),
    services: countActiveServices(services),
    trash: countTrash(services, events),
  };
}
