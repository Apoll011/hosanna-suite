// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CalendarFeedService } from "../../src/services/calendarFeed.service.js";
import { hashCalendarToken } from "../../src/lib/calendarToken.js";

const TOKEN = "calendar-feed-test-token-0123456789";
const NOW = new Date("2026-12-09T12:00:00.000Z");
const LISBON = JSON.stringify({ settings: { general: { timezone: "Europe/Lisbon" } } });

type Membership = {
  id: string;
  organizationId: string;
  role: string;
  organization: { id: string; name: string; metadata: string | null };
};

type EventRow = {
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

function assignment(memberId: string, definitionId: string, extra: string[] = []): unknown {
  return {
    definitionId,
    assignees: [
      { type: "member", memberId },
      ...extra.map((id) => ({ type: "member", memberId: id })),
    ],
  };
}

function baseEvent(overrides: Partial<EventRow> = {}): EventRow {
  return {
    id: "event-1",
    orgId: "org-1",
    date: "2026-12-09",
    time: "09:00",
    durationMinutes: 90,
    title: "Sunday service",
    type: "service",
    location: "Main hall",
    notes: "Arrive early.",
    responsibilities: [assignment("member-1", "def-1")],
    createdAt: new Date("2026-10-01T09:00:00.000Z"),
    updatedAt: new Date("2026-11-01T09:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

function harness(options: {
  banned?: boolean;
  memberships?: Membership[];
  events?: EventRow[];
  definitions?: { id: string; orgId: string; label: string }[];
  tokenHash?: string;
}) {
  const membershipRows = options.memberships ?? [
    {
      id: "member-1",
      organizationId: "org-1",
      role: "org.member",
      organization: { id: "org-1", name: "Grace Church", metadata: LISBON },
    },
  ];

  const calls: { eventWhere?: unknown; definitionWhere?: unknown } = {};

  const db = {
    calendarSubscription: {
      findUnique: async () => {
        if (options.tokenHash && options.tokenHash !== hashCalendarToken(TOKEN)) return null;
        return {
          userId: "user-1",
          updatedAt: new Date("2026-11-15T09:00:00.000Z"),
          user: { banned: options.banned ?? false },
        };
      },
    },
    member: {
      findMany: async () => membershipRows,
    },
    agendaEvent: {
      findMany: async (args: { where: unknown }) => {
        calls.eventWhere = args.where;
        return options.events ?? [];
      },
    },
    responsibilityDefinition: {
      findMany: async (args: { where: unknown }) => {
        calls.definitionWhere = args.where;
        return options.definitions ?? [];
      },
    },
  };

  return { calls, service: new CalendarFeedService(db as never) };
}

function physicalLines(body: string): string[] {
  return body.split("\r\n");
}

function unfolded(body: string): string {
  return body.replace(/\r\n /g, "");
}

describe("CalendarFeedService", () => {
  it("rejects unknown, malformed, and banned subscriptions", async () => {
    const unknown = harness({ tokenHash: "does-not-match" });
    assert.equal(await unknown.service.generate(TOKEN, NOW), null);

    const banned = harness({ banned: true });
    assert.equal(await banned.service.generate(TOKEN, NOW), null);

    const empty = harness({});
    assert.equal(await empty.service.generate("", NOW), null);
  });

  it("renders a valid RFC 5545 calendar with a stable UID", async () => {
    const { service } = harness({ events: [baseEvent()] });
    const feed = await service.generate(TOKEN, NOW);

    assert.ok(feed);
    assert.match(feed.body, /^BEGIN:VCALENDAR\r\n/);
    assert.match(feed.body, /\r\nVERSION:2\.0\r\n/);
    assert.match(feed.body, /\r\nPRODID:/);
    assert.match(feed.body, /\r\nUID:event-1@calendar\.hosanna\.live\r\n/);
    assert.match(feed.body, /\r\nSUMMARY:Sunday service\r\n/);
    assert.match(feed.body, /\r\nLOCATION:Main hall\r\n/);
    assert.match(unfolded(feed.body), /DESCRIPTION:Grace Church · service\\n\\nArrive early\./);
    assert.match(feed.body, /\r\nCATEGORIES:service\r\n/);
    assert.doesNotMatch(feed.body, /\r\nCLASS:/);
    assert.match(feed.body, /\r\nSTATUS:CONFIRMED\r\n/);
    assert.match(feed.body, /\r\nDTSTART:20261209T090000Z\r\n/);
    assert.match(feed.body, /\r\nDTEND:20261209T103000Z\r\n/);
    assert.match(feed.body, /\r\nSEQUENCE:1793523600\r\n/);
    assert.match(feed.body, /\r\nEND:VEVENT\r\n/);
    assert.match(feed.body, /END:VCALENDAR$/);

    const again = await service.generate(TOKEN, new Date("2026-12-10T12:00:00.000Z"));
    assert.equal(again?.body, feed.body);
    assert.equal(again?.etag, feed.etag);
    assert.equal(again?.lastModified.toISOString(), feed.lastModified.toISOString());
  });

  it("converts org-local times to UTC across DST boundaries", async () => {
    const { service } = harness({
      events: [
        baseEvent({ id: "summer", date: "2026-06-15", time: "09:00" }),
        baseEvent({ id: "winter", date: "2026-12-09", time: "09:00" }),
      ],
    });
    const feed = await service.generate(TOKEN, NOW);
    assert.ok(feed);

    assert.match(feed.body, /\r\nUID:summer@calendar\.hosanna\.live/);
    assert.match(feed.body, /\r\nDTSTART:20260615T080000Z\r\n/);
    assert.match(feed.body, /\r\nUID:winter@calendar\.hosanna\.live/);
    assert.match(feed.body, /\r\nDTSTART:20261209T090000Z\r\n/);
  });

  it("keeps only responsibilities assigned to the member and hides co-assignees", async () => {
    const { service } = harness({
      events: [
        baseEvent({
          responsibilities: [
            assignment("member-1", "def-1", ["member-2"]),
            assignment("member-2", "def-2"),
          ],
        }),
      ],
      definitions: [
        { id: "def-1", orgId: "org-1", label: "Vocals" },
        { id: "def-2", orgId: "org-1", label: "Sound desk" },
      ],
    });
    const feed = await service.generate(TOKEN, NOW);
    assert.ok(feed);

    assert.match(feed.body, /Vocals/);
    assert.doesNotMatch(feed.body, /Sound desk/);
    assert.doesNotMatch(feed.body, /Arrive early\.[\s\S]*Sound desk/);
  });

  it("drops events with no responsibility for the member and orgs without agenda access", async () => {
    const { service } = harness({
      memberships: [
        {
          id: "member-1",
          organizationId: "org-1",
          role: "org.member",
          organization: { id: "org-1", name: "Grace Church", metadata: LISBON },
        },
        {
          id: "member-3",
          organizationId: "org-2",
          role: "org.member-viewer",
          organization: { id: "org-2", name: "Other Church", metadata: LISBON },
        },
      ],
      events: [
        baseEvent({ id: "mine" }),
        baseEvent({
          id: "someone-else",
          responsibilities: [assignment("member-2", "def-1")],
        }),
        baseEvent({ id: "viewer-org", orgId: "org-2" }),
      ],
      definitions: [{ id: "def-1", orgId: "org-1", label: "Vocals" }],
    });
    const feed = await service.generate(TOKEN, NOW);
    assert.ok(feed);

    assert.match(feed.body, /UID:mine@/);
    assert.doesNotMatch(feed.body, /UID:someone-else@/);
    assert.doesNotMatch(feed.body, /UID:viewer-org@/);
  });

  it("emits deleted events as cancelled tombstones", async () => {
    const { service } = harness({
      events: [baseEvent({ id: "cancelled", deleted: true })],
    });
    const feed = await service.generate(TOKEN, NOW);
    assert.ok(feed);

    assert.match(feed.body, /UID:cancelled@calendar\.hosanna\.live/);
    assert.match(feed.body, /\r\nSTATUS:CANCELLED\r\n/);
  });

  it("escapes special characters and folds long lines", async () => {
    const title = `Title, with; special\\chars ${"x".repeat(120)}`;
    const { service } = harness({
      events: [baseEvent({ title, notes: "Line one\nLine two" })],
    });
    const feed = await service.generate(TOKEN, NOW);
    assert.ok(feed);

    assert.match(feed.body, /SUMMARY:Title\\, with\\; special\\\\chars/);
    assert.match(feed.body, /DESCRIPTION:.*Line one\\nLine two/);
    for (const line of physicalLines(feed.body)) {
      assert.ok(Buffer.byteLength(line, "utf8") <= 75, `line too long: ${line}`);
    }
  });

  it("adds the organization name when the user belongs to several orgs", async () => {
    const { service } = harness({
      memberships: [
        {
          id: "member-1",
          organizationId: "org-1",
          role: "org.member",
          organization: { id: "org-1", name: "Grace Church", metadata: LISBON },
        },
        {
          id: "member-2",
          organizationId: "org-2",
          role: "org.member",
          organization: { id: "org-2", name: "Hope Chapel", metadata: LISBON },
        },
      ],
      events: [baseEvent({ id: "org-1-event" })],
      definitions: [{ id: "def-1", orgId: "org-1", label: "Vocals" }],
    });
    const feed = await service.generate(TOKEN, NOW);
    assert.ok(feed);

    assert.match(
      unfolded(feed.body),
      /DESCRIPTION:Grace Church · service\\n\\nYour responsibilities: Vocals\\n\\nArrive early\./,
    );
  });

  it("returns an empty calendar when the user has no calendar-access membership", async () => {
    const { service } = harness({
      memberships: [
        {
          id: "member-1",
          organizationId: "org-1",
          role: "org.member-viewer",
          organization: { id: "org-1", name: "Grace Church", metadata: LISBON },
        },
      ],
      events: [baseEvent()],
    });
    const feed = await service.generate(TOKEN, NOW);
    assert.ok(feed);
    assert.doesNotMatch(feed.body, /BEGIN:VEVENT/);
    assert.match(feed.body, /END:VCALENDAR/);
  });
});
