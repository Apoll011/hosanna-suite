import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgendaEvent, Service } from "@hosanna/workspace-data/types";
import { buildUpcomingActivities } from "../src/utils/upcomingActivityModel";

const reminder = { enabled: false, label: "" };

function event(overrides: Partial<AgendaEvent> & Pick<AgendaEvent, "id" | "date" | "title">) {
  return {
    type: "service",
    time: "10:00",
    durationMinutes: 60,
    reminder,
    responsibilities: [],
    ...overrides,
  } satisfies AgendaEvent;
}

function service(
  overrides: Partial<Service> & Pick<Service, "id" | "date" | "name">,
): Service {
  return { archived: false, elements: [], ...overrides };
}

const now = new Date("2026-12-10T09:00:00");

test("upcoming activity merges events and unlinked services in chronological order", () => {
  const activities = buildUpcomingActivities(
    [
      event({ id: "past", date: "2026-12-10", title: "Morning service", time: "08:00" }),
      event({
        id: "evening",
        date: "2026-12-10",
        title: "Evening service",
        time: "19:00",
        location: "  Main hall  ",
        linkedServiceId: "linked",
        responsibilities: [
          { id: "r1", definitionId: "sound", assignees: [], source: "manual", status: "pending" },
          {
            id: "r2",
            definitionId: "projection",
            assignees: [{ type: "member", memberId: "m1" }],
            source: "manual",
            status: "accepted",
          },
        ],
      }),
      event({ id: "rehearsal", date: "2026-12-12", title: "Rehearsal", time: "10:00" }),
    ],
    [
      service({ id: "linked", date: "2026-12-10", name: "Linked service" }),
      service({ id: "same-day", date: "2026-12-12", name: "Untimed service" }),
      service({
        id: "draft",
        date: "2026-12-13",
        name: "Draft service",
        draft: true,
        elements: [
          { id: "e1", type: "song", title: "Song one", duration: 240 },
          { id: "e2", type: "song", title: "Song two", duration: 180 },
          { id: "e3", type: "scripture", title: "Reading" },
        ],
      }),
      service({ id: "archived", date: "2026-12-14", name: "Archived service", archived: true }),
    ],
    now,
  );

  assert.deepEqual(
    activities.map((activity) => activity.id),
    ["event:evening", "service:same-day", "event:rehearsal", "service:draft"],
  );

  const evening = activities[0];
  assert.equal(evening.kind, "event");
  assert.equal(evening.startTime, "19:00");
  assert.equal(evening.location, "Main hall");
  assert.equal(evening.daysFromToday, 0);
  assert.equal(evening.openRoles, 1);

  const draft = activities[3];
  assert.equal(draft.kind, "service");
  assert.equal(draft.status, "draft");
  assert.equal(draft.itemCount, 3);
  assert.equal(draft.daysFromToday, 3);
});

test("upcoming activity ignores events that already started today", () => {
  const activities = buildUpcomingActivities(
    [event({ id: "early", date: "2026-12-10", title: "Early service", time: "08:30" })],
    [],
    now,
  );
  assert.deepEqual(activities, []);
});
