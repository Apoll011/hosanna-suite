/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgendaEvent, Service } from "@hosanna/workspace-data/types";
import {
  buildEventListEntries,
  filterEventEntries,
  getEventTypes,
  groupEventEntries,
  summarizeEventEntries,
  type EventListQuery,
} from "../src/utils/eventListModel";

const now = new Date("2026-06-15T12:00:00");

function event(overrides: Partial<AgendaEvent> & Pick<AgendaEvent, "id" | "date">): AgendaEvent {
  return {
    title: "Sunday Service",
    type: "Sunday Service",
    time: "10:00",
    durationMinutes: 90,
    location: "Main Sanctuary",
    reminder: { enabled: false, label: "" },
    linkedServiceId: null,
    responsibilities: [],
    ...overrides,
  };
}

function service(overrides: Partial<Service> & Pick<Service, "id" | "name" | "date">): Service {
  return {
    archived: false,
    draft: false,
    elements: [],
    notes: null,
    ...overrides,
  };
}

function query(overrides: Partial<EventListQuery> = {}): EventListQuery {
  return {
    period: "all",
    range: "any",
    type: "all",
    scope: "all",
    search: "",
    now,
    ...overrides,
  };
}

test("builds entries with linked services, end time and assignment coverage", () => {
  const entries = buildEventListEntries(
    [
      event({
        id: "linked",
        date: "2026-06-21",
        time: "09:30",
        durationMinutes: 75,
        linkedServiceId: "svc-1",
        responsibilities: [
          { id: "r1", categoryId: "sound", assignees: [{ id: "a1", name: "Ana" }] },
          { id: "r2", categoryId: "lyrics", assignees: [] },
        ],
      }),
      event({ id: "standalone", date: "2026-06-22", linkedServiceId: null }),
    ],
    [service({ id: "svc-1", name: "Sunday Morning", date: "2026-06-21" })],
    now,
  );

  const linked = entries.find((entry) => entry.event.id === "linked");
  const standalone = entries.find((entry) => entry.event.id === "standalone");
  assert.ok(linked);
  assert.ok(standalone);

  assert.equal(linked.isLinked, true);
  assert.equal(linked.linkedService?.name, "Sunday Morning");
  assert.equal(linked.endTime, "10:45");
  assert.equal(linked.responsibilityCount, 2);
  assert.equal(linked.assignedResponsibilityCount, 1);
  assert.equal(linked.openResponsibilityCount, 1);
  assert.equal(linked.daysFromToday, 6);

  assert.equal(standalone.isLinked, false);
  assert.equal(standalone.linkedService, null);
  assert.equal(standalone.openResponsibilityCount, 0);
});

test("filters upcoming and past events in the right direction", () => {
  const entries = buildEventListEntries(
    [
      event({ id: "today-later", date: "2026-06-15", time: "18:00" }),
      event({ id: "today-earlier", date: "2026-06-15", time: "09:00" }),
      event({ id: "future", date: "2026-06-20", time: "10:00" }),
      event({ id: "past", date: "2026-06-10", time: "10:00" }),
    ],
    [],
    now,
  );

  const upcoming = filterEventEntries(entries, query({ period: "upcoming" }));
  assert.deepEqual(
    upcoming.map((entry) => entry.event.id),
    ["today-later", "future"],
  );

  const past = filterEventEntries(entries, query({ period: "past" }));
  assert.deepEqual(
    past.map((entry) => entry.event.id),
    ["today-earlier", "past"],
  );

  const all = filterEventEntries(entries, query({ period: "all" }));
  assert.deepEqual(
    all.map((entry) => entry.event.id),
    ["today-later", "future", "today-earlier", "past"],
  );
});

test("filters by range, type, scope and search", () => {
  const entries = buildEventListEntries(
    [
      event({
        id: "linked-rehearsal",
        date: "2026-06-18",
        title: "Band Rehearsal",
        type: "Rehearsal",
        linkedServiceId: "svc-1",
        notes: "Bring charts",
      }),
      event({ id: "far", date: "2026-12-24", title: "Christmas Eve", type: "Special" }),
      event({ id: "near", date: "2026-06-16", title: "Prayer Meeting", type: "Prayer" }),
    ],
    [service({ id: "svc-1", name: "Sunday Morning", date: "2026-06-18" })],
    now,
  );

  assert.deepEqual(
    filterEventEntries(entries, query({ range: "7" })).map((entry) => entry.event.id),
    ["near", "linked-rehearsal"],
  );

  assert.deepEqual(
    filterEventEntries(entries, query({ type: "Prayer" })).map((entry) => entry.event.id),
    ["near"],
  );

  assert.deepEqual(
    filterEventEntries(entries, query({ scope: "linked" })).map((entry) => entry.event.id),
    ["linked-rehearsal"],
  );

  assert.deepEqual(
    filterEventEntries(entries, query({ scope: "standalone" })).map((entry) => entry.event.id),
    ["near", "far"],
  );

  assert.deepEqual(
    filterEventEntries(entries, query({ search: "charts" })).map((entry) => entry.event.id),
    ["linked-rehearsal"],
  );

  assert.deepEqual(
    filterEventEntries(entries, query({ search: "sunday morning" })).map((entry) => entry.event.id),
    ["linked-rehearsal"],
  );
});

test("groups filtered entries by calendar month", () => {
  const entries = buildEventListEntries(
    [
      event({ id: "june-a", date: "2026-06-18" }),
      event({ id: "june-b", date: "2026-06-20" }),
      event({ id: "july", date: "2026-07-04" }),
    ],
    [],
    now,
  );

  const groups = groupEventEntries(filterEventEntries(entries, query({ period: "all" })));
  assert.deepEqual(
    groups.map((group) => group.key),
    ["2026-06", "2026-07"],
  );
  assert.deepEqual(
    groups[0]?.entries.map((entry) => entry.event.id),
    ["june-a", "june-b"],
  );
  assert.deepEqual(
    groups[1]?.entries.map((entry) => entry.event.id),
    ["july"],
  );
});

test("summarizes next event, window and open responsibilities", () => {
  const entries = buildEventListEntries(
    [
      event({ id: "next", date: "2026-06-17", time: "10:00", linkedServiceId: "svc-1" }),
      event({
        id: "needs-people",
        date: "2026-06-19",
        responsibilities: [{ id: "r1", categoryId: "sound", assignees: [] }],
      }),
      event({ id: "later", date: "2026-07-30" }),
      event({ id: "past", date: "2026-06-01" }),
    ],
    [service({ id: "svc-1", name: "Sunday Morning", date: "2026-06-17" })],
    now,
  );

  const summary = summarizeEventEntries(entries, now);
  assert.equal(summary.next?.event.id, "next");
  assert.equal(summary.upcomingCount, 3);
  assert.equal(summary.pastCount, 1);
  assert.equal(summary.nextSevenDaysCount, 2);
  assert.equal(summary.standaloneCount, 2);
  assert.equal(summary.linkedCount, 1);
  assert.equal(summary.openRolesCount, 1);
});

test("collects distinct event types in sorted order", () => {
  const entries = buildEventListEntries(
    [
      event({ id: "a", date: "2026-06-18", type: "Rehearsal" }),
      event({ id: "b", date: "2026-06-19", type: "Sunday Service" }),
      event({ id: "c", date: "2026-06-20", type: "Rehearsal" }),
    ],
    [],
    now,
  );

  assert.deepEqual(getEventTypes(entries), ["Rehearsal", "Sunday Service"]);
});
