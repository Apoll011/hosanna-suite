/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { addDaysToKey, toDateKey } from "./serviceListModel";

export type PlanningAnalyticsRangeId =
  "last30" | "last90" | "last6m" | "last12m" | "next30" | "next90";

export const PLANNING_ANALYTICS_RANGE_IDS: readonly PlanningAnalyticsRangeId[] = [
  "last30",
  "last90",
  "last6m",
  "last12m",
  "next30",
  "next90",
];

export const DEFAULT_PLANNING_ANALYTICS_RANGE: PlanningAnalyticsRangeId = "last90";

export interface PlanningAnalyticsRange {
  id: PlanningAnalyticsRangeId;
  /** Inclusive local date key, yyyy-mm-dd. */
  start: string;
  /** Inclusive local date key, yyyy-mm-dd. */
  end: string;
}

export interface AnalyticsServiceInput {
  id: string;
  name: string;
  date: string;
  archived?: boolean | null;
  draft?: boolean | null;
  elements?: Array<{ type?: string | null; songId?: string | null }> | null;
  orgId?: string;
  isDeleted?: boolean;
}

export interface AnalyticsEventInput {
  id: string;
  title: string;
  date: string;
  time: string;
  type: string;
  linkedServiceId?: string | null;
  responsibilities?: Array<{
    definitionId: string;
    assignees: Array<{ memberId?: string; name?: string }>;
  }> | null;
  orgId?: string;
  isDeleted?: boolean;
}

export interface AnalyticsActivityBucket {
  key: string;
  services: number;
  events: number;
}

export type ServiceAnalyticsStatus = "draft" | "published" | "archived";

export interface PlanningAnalyticsRecord {
  kind: "service" | "event";
  id: string;
  date: string;
  title: string;
  status: ServiceAnalyticsStatus | "upcoming" | "past";
  type: string | null;
  bucket: string;
}

export interface CategoryParticipation {
  definitionId: string;
  slots: number;
  filled: number;
  open: number;
  assignments: number;
}

export interface PersonParticipation {
  key: string;
  memberId: string | null;
  name: string;
  assignments: number;
  events: number;
}

export interface PlanningAnalyticsSummary {
  range: PlanningAnalyticsRange;
  buckets: AnalyticsActivityBucket[];
  services: {
    total: number;
    draft: number;
    published: number;
    archived: number;
    upcoming: number;
    past: number;
    withEvent: number;
    withoutEvent: number;
    plannedItems: number;
    plannedSongs: number;
  };
  events: {
    total: number;
    upcoming: number;
    past: number;
    linked: number;
    unlinked: number;
    byType: Array<{ type: string; count: number }>;
  };
  participation: {
    eventsWithResponsibilities: number;
    eventsWithoutResponsibilities: number;
    slots: number;
    filledSlots: number;
    openSlots: number;
    assignments: number;
    uniquePeople: number;
    coverage: number | null;
    byCategory: CategoryParticipation[];
    byPerson: PersonParticipation[];
  };
  records: PlanningAnalyticsRecord[];
}

export interface BuildPlanningAnalyticsInput {
  services: readonly AnalyticsServiceInput[];
  events: readonly AnalyticsEventInput[];
  range: PlanningAnalyticsRange;
  now?: Date;
  organizationId?: string;
  memberNamesById?: ReadonlyMap<string, string> | Record<string, string>;
}

function resolveMemberName(
  memberNamesById: BuildPlanningAnalyticsInput["memberNamesById"],
  memberId: string,
): string {
  if (!memberNamesById || !memberId) return "";
  const raw =
    typeof (memberNamesById as ReadonlyMap<string, string>).get === "function"
      ? (memberNamesById as ReadonlyMap<string, string>).get(memberId)
      : (memberNamesById as Record<string, string | undefined>)[memberId];
  return typeof raw === "string" ? raw.trim() : "";
}

function monthStartKey(dateKey: string, offsetMonths: number): string {
  const [year, month] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + offsetMonths, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

export function resolvePlanningAnalyticsRange(
  id: PlanningAnalyticsRangeId,
  now: Date = new Date(),
): PlanningAnalyticsRange {
  const today = toDateKey(now);

  switch (id) {
    case "last30":
      return { id, start: addDaysToKey(today, -29), end: today };
    case "last90":
      return { id, start: addDaysToKey(today, -89), end: today };
    case "last6m":
      return { id, start: monthStartKey(today, -5), end: today };
    case "last12m":
      return { id, start: monthStartKey(today, -11), end: today };
    case "next30":
      return { id, start: today, end: addDaysToKey(today, 29) };
    case "next90":
      return { id, start: today, end: addDaysToKey(today, 89) };
  }
}

export function isDateInRange(dateKey: string, range: PlanningAnalyticsRange): boolean {
  return dateKey >= range.start && dateKey <= range.end;
}

export function analyticsMonthKeys(start: string, end: string): string[] {
  if (!/^\d{4}-\d{2}/.test(start) || !/^\d{4}-\d{2}/.test(end) || start > end) return [];
  const keys: string[] = [];
  let current = `${start.slice(0, 7)}-01`;
  const endMonth = end.slice(0, 7);
  while (current.slice(0, 7) <= endMonth && keys.length < 24) {
    keys.push(current.slice(0, 7));
    current = monthStartKey(current, 1);
  }
  return keys;
}

function belongsToOrganization(
  record: { orgId?: string },
  organizationId: string | undefined,
): boolean {
  if (!organizationId || !record.orgId) return true;
  return record.orgId === organizationId;
}

function serviceStatus(service: AnalyticsServiceInput): ServiceAnalyticsStatus {
  if (service.archived) return "archived";
  if (service.draft) return "draft";
  return "published";
}

function eventStartsAt(event: AnalyticsEventInput): number {
  const parsed = new Date(`${event.date}T${event.time || "00:00"}:00`);
  return parsed.getTime();
}

function compareRecords(a: PlanningAnalyticsRecord, b: PlanningAnalyticsRecord): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  if (a.kind !== b.kind) return a.kind === "service" ? -1 : 1;
  return a.title.localeCompare(b.title);
}

export function buildPlanningAnalytics({
  services,
  events,
  range,
  now = new Date(),
  organizationId,
  memberNamesById,
}: BuildPlanningAnalyticsInput): PlanningAnalyticsSummary {
  const today = toDateKey(now);
  const nowMs = now.getTime();
  const buckets = analyticsMonthKeys(range.start, range.end).map<AnalyticsActivityBucket>(
    (key) => ({ key, services: 0, events: 0 }),
  );
  const bucketByKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  const records: PlanningAnalyticsRecord[] = [];

  const liveServices = services.filter(
    (service) =>
      !service.isDeleted &&
      belongsToOrganization(service, organizationId) &&
      isDateInRange(service.date.slice(0, 10), range),
  );
  const liveEvents = events.filter(
    (event) =>
      !event.isDeleted &&
      belongsToOrganization(event, organizationId) &&
      isDateInRange(event.date.slice(0, 10), range),
  );
  const linkedServiceIds = new Set(
    events
      .filter((event) => !event.isDeleted && belongsToOrganization(event, organizationId))
      .map((event) => event.linkedServiceId)
      .filter((id): id is string => Boolean(id)),
  );

  let draft = 0;
  let published = 0;
  let archived = 0;
  let upcomingServices = 0;
  let pastServices = 0;
  let plannedItems = 0;
  let plannedSongs = 0;
  let servicesWithEvent = 0;

  for (const service of liveServices) {
    const date = service.date.slice(0, 10);
    const status = serviceStatus(service);
    const bucket = bucketByKey.get(date.slice(0, 7));
    if (bucket) bucket.services += 1;
    if (status === "draft") draft += 1;
    else if (status === "archived") archived += 1;
    else published += 1;
    if (date >= today) upcomingServices += 1;
    else pastServices += 1;
    if (linkedServiceIds.has(service.id)) servicesWithEvent += 1;
    for (const element of service.elements ?? []) {
      plannedItems += 1;
      if (element.type === "song") plannedSongs += 1;
    }
    records.push({
      kind: "service",
      id: service.id,
      date,
      title: service.name,
      status,
      type: null,
      bucket: date.slice(0, 7),
    });
  }

  let upcomingEvents = 0;
  let pastEvents = 0;
  let linkedEvents = 0;
  const eventTypes = new Map<string, number>();
  const categoryMap = new Map<string, CategoryParticipation>();
  const personMap = new Map<string, PersonParticipation & { eventIds: Set<string> }>();
  let slots = 0;
  let filledSlots = 0;
  let assignments = 0;
  let eventsWithResponsibilities = 0;

  for (const event of liveEvents) {
    const date = event.date.slice(0, 10);
    const startMs = eventStartsAt(event);
    const isUpcoming = Number.isNaN(startMs) ? date >= today : startMs >= nowMs;
    const status = isUpcoming ? "upcoming" : "past";
    const type = event.type.trim();
    const bucket = bucketByKey.get(date.slice(0, 7));
    if (bucket) bucket.events += 1;

    if (isUpcoming) upcomingEvents += 1;
    else pastEvents += 1;
    if (event.linkedServiceId) linkedEvents += 1;
    eventTypes.set(type, (eventTypes.get(type) ?? 0) + 1);

    const responsibilities = event.responsibilities ?? [];
    if (responsibilities.length > 0) eventsWithResponsibilities += 1;

    for (const responsibility of responsibilities) {
      slots += 1;
      const assignees = responsibility.assignees ?? [];
      if (assignees.length > 0) filledSlots += 1;
      assignments += assignees.length;

      const category = categoryMap.get(responsibility.definitionId) ?? {
        definitionId: responsibility.definitionId,
        slots: 0,
        filled: 0,
        open: 0,
        assignments: 0,
      };
      category.slots += 1;
      if (assignees.length > 0) category.filled += 1;
      else category.open += 1;
      category.assignments += assignees.length;
      categoryMap.set(responsibility.definitionId, category);

      for (const assignee of assignees) {
        const memberId = assignee.memberId?.trim() || "";
        const explicitName = assignee.name?.trim() || "";
        const resolvedName =
          (memberId ? resolveMemberName(memberNamesById, memberId) : "") || explicitName;
        const key = memberId || (explicitName ? `name:${explicitName.toLowerCase()}` : "");
        if (!key) continue;
        const person = personMap.get(key) ?? {
          key,
          memberId: memberId || null,
          name: resolvedName,
          assignments: 0,
          events: 0,
          eventIds: new Set<string>(),
        };
        if (!person.name && resolvedName) {
          person.name = resolvedName;
        }
        person.assignments += 1;
        person.eventIds.add(event.id);
        personMap.set(key, person);
      }
    }

    records.push({
      kind: "event",
      id: event.id,
      date,
      title: event.title,
      status,
      type: type || null,
      bucket: date.slice(0, 7),
    });
  }

  const byCategory = Array.from(categoryMap.values()).sort(
    (a, b) => b.open - a.open || b.slots - a.slots || a.definitionId.localeCompare(b.definitionId),
  );
  const byPerson = Array.from(personMap.values())
    .map<PersonParticipation>((person) => ({
      key: person.key,
      memberId: person.memberId,
      name: person.name,
      assignments: person.assignments,
      events: person.eventIds.size,
    }))
    .sort((a, b) => {
      if (b.assignments !== a.assignments) return b.assignments - a.assignments;
      if (Boolean(a.name) !== Boolean(b.name)) return a.name ? -1 : 1;
      return a.name.localeCompare(b.name) || a.key.localeCompare(b.key);
    });
  const byType = Array.from(eventTypes.entries())
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));

  return {
    range,
    buckets,
    services: {
      total: liveServices.length,
      draft,
      published,
      archived,
      upcoming: upcomingServices,
      past: pastServices,
      withEvent: servicesWithEvent,
      withoutEvent: liveServices.length - servicesWithEvent,
      plannedItems,
      plannedSongs,
    },
    events: {
      total: liveEvents.length,
      upcoming: upcomingEvents,
      past: pastEvents,
      linked: linkedEvents,
      unlinked: liveEvents.length - linkedEvents,
      byType,
    },
    participation: {
      eventsWithResponsibilities,
      eventsWithoutResponsibilities: liveEvents.length - eventsWithResponsibilities,
      slots,
      filledSlots,
      openSlots: slots - filledSlots,
      assignments,
      uniquePeople: personMap.size,
      coverage: slots > 0 ? Math.round((filledSlots / slots) * 100) : null,
      byCategory,
      byPerson,
    },
    records: records.sort(compareRecords),
  };
}

export function filterAnalyticsRecords(
  records: readonly PlanningAnalyticsRecord[],
  filter: {
    bucket?: string | null;
    kind?: "service" | "event" | null;
    status?: PlanningAnalyticsRecord["status"] | null;
  },
): PlanningAnalyticsRecord[] {
  return records.filter((record) => {
    if (filter.bucket && record.bucket !== filter.bucket) return false;
    if (filter.kind && record.kind !== filter.kind) return false;
    if (filter.status && record.status !== filter.status) return false;
    return true;
  });
}
