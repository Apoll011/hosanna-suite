// SPDX-License-Identifier: AGPL-3.0-only
import { can } from "@hosanna/auth";
import { createHash } from "node:crypto";
import ical, { ICalCalendarMethod, ICalEventStatus } from "ical-generator";
import { DateTime } from "luxon";
import { prisma } from "../database/prisma.js";
import { scopeResponsibilitiesForMember } from "../lib/agenda.js";
import { hashCalendarToken } from "../lib/calendarToken.js";

const MAX_EVENTS = 5_000;
const HISTORY_DAYS = 365;
const TOMBSTONE_DAYS = 30;
const DEFAULT_TIMEZONE = "Europe/Lisbon";
const UID_DOMAIN = "calendar.hosanna.live";

type MembershipRow = {
  id: string;
  organizationId: string;
  role: string;
  organization: { id: string; name: string; metadata: string | null };
};

type AgendaEventRow = {
  id: string;
  orgId: string;
  date: string;
  time: string;
  durationMinutes: number;
  title: string;
  type: string;
  location: string | null;
  notes: string | null;
  responsibilities: unknown;
  createdAt: Date;
  updatedAt: Date;
  deleted: boolean;
};

export type GeneratedCalendar = {
  body: string;
  etag: string;
  lastModified: Date;
};

type CalendarFeedDb = Pick<
  typeof prisma,
  "calendarSubscription" | "member" | "agendaEvent" | "responsibilityDefinition"
>;

function readTimezone(metadata: string | null): string {
  try {
    const parsed = JSON.parse(metadata ?? "{}") as {
      settings?: { general?: { timezone?: unknown } };
    };
    const zone = parsed.settings?.general?.timezone;
    if (typeof zone === "string" && zone) {
      new Intl.DateTimeFormat("en-US", { timeZone: zone });
      return zone;
    }
  } catch {
    /* fall through */
  }
  return DEFAULT_TIMEZONE;
}

function earliestDateFor(now: Date): string {
  return new Date(now.getTime() - HISTORY_DAYS * 86_400_000).toISOString().slice(0, 10);
}

function localDateTime(date: string, time: string, timezone: string): DateTime | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const value = DateTime.fromISO(`${date}T${time}`, { zone: timezone });
  return value.isValid ? value : null;
}

function sequenceFor(updatedAt: Date): number {
  return Math.floor(updatedAt.getTime() / 1_000) % 2_000_000_000;
}

function descriptionFor(input: {
  notes: string | null;
  labels: string[];
  eventType: string;
  organizationName: string;
}): string | undefined {
  const parts: string[] = [];
  const header = [input.organizationName, input.eventType.trim()]
    .filter((value) => value.length > 0)
    .join(" · ");
  if (header) parts.push(header);
  if (input.labels.length > 0) parts.push(`Your responsibilities: ${input.labels.join(", ")}`);
  if (input.notes?.trim()) parts.push(input.notes.trim());
  return parts.length > 0 ? parts.join("\n\n") : undefined;
}

function scopedLabels(
  responsibilities: unknown,
  memberId: string,
  orgId: string,
  definitions: Map<string, string>,
): string[] | null {
  const scoped = scopeResponsibilitiesForMember(responsibilities, memberId);
  if (scoped.length === 0) return null;

  const labels = new Set<string>();
  for (const responsibility of scoped) {
    const definitionId = responsibility.definitionId;
    if (typeof definitionId !== "string") continue;
    const label = definitions.get(`${orgId}:${definitionId}`);
    if (label) labels.add(label);
  }
  return [...labels];
}

export class CalendarFeedService {
  constructor(private readonly db: CalendarFeedDb = prisma) {}

  async generate(token: string, now: Date = new Date()): Promise<GeneratedCalendar | null> {
    if (!token) return null;

    const subscription = await this.db.calendarSubscription.findUnique({
      where: { tokenHash: hashCalendarToken(token) },
      select: { userId: true, updatedAt: true, user: { select: { banned: true } } },
    });
    if (!subscription || subscription.user.banned) return null;

    const memberships = await this.db.member.findMany({
      where: { userId: subscription.userId },
      select: {
        id: true,
        organizationId: true,
        role: true,
        organization: { select: { id: true, name: true, metadata: true } },
      },
    });
    const allowed = memberships.filter((membership) => can(membership.role, "agenda.access"));
    if (allowed.length === 0) {
      return this.render({
        events: [],
        definitions: new Map(),
        memberships: [],
        fallbackLastModified: subscription.updatedAt,
      });
    }

    const orgIds = allowed.map((membership) => membership.organizationId);
    const earliestDate = earliestDateFor(now);
    const tombstonesSince = new Date(now.getTime() - TOMBSTONE_DAYS * 86_400_000);
    const events = await this.db.agendaEvent.findMany({
      where: {
        orgId: { in: orgIds },
        date: { gte: earliestDate },
        OR: [{ deleted: false }, { deleted: true, updatedAt: { gte: tombstonesSince } }],
      },
      orderBy: [{ date: "asc" }, { time: "asc" }],
      take: MAX_EVENTS,
      select: {
        id: true,
        orgId: true,
        date: true,
        time: true,
        durationMinutes: true,
        title: true,
        type: true,
        location: true,
        notes: true,
        responsibilities: true,
        createdAt: true,
        updatedAt: true,
        deleted: true,
      },
    });

    const definitions = await this.loadDefinitions(orgIds, events);
    return this.render({
      events,
      definitions,
      memberships: allowed,
      fallbackLastModified: subscription.updatedAt,
    });
  }

  private async loadDefinitions(
    orgIds: string[],
    events: AgendaEventRow[],
  ): Promise<Map<string, string>> {
    const ids = new Set<string>();
    for (const event of events) {
      if (!Array.isArray(event.responsibilities)) continue;
      for (const responsibility of event.responsibilities) {
        if (
          responsibility &&
          typeof responsibility === "object" &&
          typeof (responsibility as { definitionId?: unknown }).definitionId === "string"
        ) {
          ids.add((responsibility as { definitionId: string }).definitionId);
        }
      }
    }
    if (ids.size === 0) return new Map();

    const rows = await this.db.responsibilityDefinition.findMany({
      where: { orgId: { in: orgIds }, id: { in: [...ids] } },
      select: { id: true, orgId: true, label: true },
    });
    return new Map(rows.map((row) => [`${row.orgId}:${row.id}`, row.label]));
  }

  private render(input: {
    events: AgendaEventRow[];
    definitions: Map<string, string>;
    memberships: MembershipRow[];
    fallbackLastModified: Date;
  }): GeneratedCalendar {
    const { events, definitions, memberships, fallbackLastModified } = input;
    const byOrg = new Map(memberships.map((membership) => [membership.organizationId, membership]));
    const timezones = new Map(
      memberships.map((membership) => [
        membership.organizationId,
        readTimezone(membership.organization.metadata),
      ]),
    );

    const calendar = ical({
      name: "Hosanna",
      description: "Personal Hosanna schedule",
      prodId: "//Hosanna//Personal Calendar//EN",
      method: ICalCalendarMethod.PUBLISH,
      ttl: 3_600,
    });

    let lastModified = fallbackLastModified;

    for (const event of events) {
      const membership = byOrg.get(event.orgId);
      if (!membership) continue;

      const labels = scopedLabels(event.responsibilities, membership.id, event.orgId, definitions);
      if (!labels) continue;

      const timezone = timezones.get(event.orgId) ?? DEFAULT_TIMEZONE;
      const start = localDateTime(event.date, event.time, timezone);
      if (!start) continue;
      const end = start.plus({ minutes: Math.max(1, event.durationMinutes) });
      const categories = [...new Set([event.type, ...labels])]
        .map((name) => name.trim())
        .filter((name) => name.length > 0)
        .map((name) => ({ name }));

      if (event.updatedAt > lastModified) lastModified = event.updatedAt;

      calendar.createEvent({
        id: `${event.id}@${UID_DOMAIN}`,
        start: start.toJSDate(),
        end: end.toJSDate(),
        summary: event.title,
        description: descriptionFor({
          notes: event.notes,
          labels,
          eventType: event.type,
          organizationName: membership.organization.name,
        }),
        location: event.location || undefined,
        categories,
        status: event.deleted ? ICalEventStatus.CANCELLED : ICalEventStatus.CONFIRMED,
        stamp: event.updatedAt,
        created: event.createdAt,
        lastModified: event.updatedAt,
        sequence: sequenceFor(event.updatedAt),
      });
    }

    const body = calendar.toString();
    return {
      body,
      etag: `"${createHash("sha256").update(body).digest("hex")}"`,
      lastModified,
    };
  }
}
