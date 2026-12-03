import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgendaEvent, Service } from "@hosanna/workspace-data/types";
import {
  buildServiceListEntries,
  filterServiceEntries,
  getServiceTypes,
  groupServiceEntries,
  summarizeServiceEntries,
  toDateKey,
} from "../src/utils/serviceListModel";

const now = new Date("2026-06-15T12:00:00");

function service(overrides: Partial<Service> & Pick<Service, "id" | "name" | "date">): Service {
  return {
    archived: false,
    draft: false,
    elements: [],
    notes: null,
    ...overrides,
  };
}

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

function element(type: "song" | "message" = "song") {
  return {
    id: `element-${Math.random()}`,
    type,
    title: type === "song" ? "Song" : "Message",
    duration: 300,
  };
}

test("normalizes plain dates and local date-times", () => {
  assert.equal(toDateKey("2026-06-20"), "2026-06-20");
  assert.equal(toDateKey("not a date"), "not a date");
});

test("keeps ISO service dates on the same calendar day across timezones", () => {
  const previous = process.env.TZ;
  try {
    for (const timezone of ["Europe/Lisbon", "America/New_York", "Pacific/Auckland"]) {
      process.env.TZ = timezone;
      assert.equal(toDateKey("2026-11-29T12:00:00.000Z"), "2026-11-29");
      assert.equal(toDateKey("2026-11-29T00:00:00.000Z"), "2026-11-29");
      assert.equal(toDateKey("2026-03-29T00:00:00.000Z"), "2026-03-29");
      assert.equal(toDateKey("2026-10-25T00:00:00.000Z"), "2026-10-25");
    }
  } finally {
    process.env.TZ = previous;
  }
});

test("derives draft and published status from real records", () => {
  const entries = buildServiceListEntries(
    [
      service({ id: "draft", name: "Draft", date: "2026-06-20", draft: true, elements: [] }),
      service({
        id: "published",
        name: "Published",
        date: "2026-06-21",
        elements: [element("song")],
      }),
      service({
        id: "draft-with-elements",
        name: "Draft with elements",
        date: "2026-06-22",
        draft: true,
        elements: [element("song")],
      }),
      service({ id: "archived", name: "Archived", date: "2026-06-01", archived: true }),
      service({
        id: "archived-draft",
        name: "Archived draft",
        date: "2026-06-02",
        archived: true,
        draft: true,
      }),
    ],
    [
      event({
        id: "event-published",
        date: "2026-06-21",
        linkedServiceId: "published",
        responsibilities: [
          { id: "r1", categoryId: "sound", assignees: [{ id: "a1", name: "Ana" }] },
          { id: "r2", categoryId: "lyrics", assignees: [] },
        ],
      }),
    ],
  );

  const byId = Object.fromEntries(entries.map((entry) => [entry.service.id, entry]));
  assert.equal(byId.draft.status, "draft");
  assert.equal(byId["draft-with-elements"].status, "draft");
  assert.equal(byId.published.status, "published");
  assert.equal(byId.published.responsibilityCount, 2);
  assert.equal(byId.published.assignedResponsibilityCount, 1);
  assert.equal(byId.archived.status, "archived");
  assert.equal(byId["archived-draft"].status, "archived");
});

test("filters by period, status, range, type and search", () => {
  const entries = buildServiceListEntries(
    [
      service({ id: "next", name: "Next Sunday", date: "2026-06-21", elements: [element()] }),
      service({ id: "far", name: "Far Away", date: "2026-12-24", elements: [element()] }),
      service({ id: "past", name: "Last Sunday", date: "2026-06-07", elements: [element()] }),
      service({
        id: "draft",
        name: "Draft Sunday",
        date: "2026-06-28",
        draft: true,
        elements: [element()],
      }),
      service({ id: "archived", name: "Old Plan", date: "2026-06-01", archived: true }),
    ],
    [
      event({ id: "e1", date: "2026-06-21", linkedServiceId: "next", type: "Sunday Service" }),
      event({ id: "e2", date: "2026-12-24", linkedServiceId: "far", type: "Special Event" }),
      event({ id: "e3", date: "2026-06-07", linkedServiceId: "past", type: "Prayer Service" }),
    ],
  );

  const upcoming = filterServiceEntries(entries, {
    period: "upcoming",
    range: "any",
    type: "all",
    status: "all",
    search: "",
    now,
  });
  assert.deepEqual(
    upcoming.map((entry) => entry.service.id),
    ["next", "draft", "far"],
  );

  const next30 = filterServiceEntries(entries, {
    period: "upcoming",
    range: "30",
    type: "all",
    status: "all",
    search: "",
    now,
  });
  assert.deepEqual(
    next30.map((entry) => entry.service.id),
    ["next", "draft"],
  );

  const past = filterServiceEntries(entries, {
    period: "past",
    range: "any",
    type: "all",
    status: "all",
    search: "",
    now,
  });
  assert.deepEqual(
    past.map((entry) => entry.service.id),
    ["past"],
  );

  const archived = filterServiceEntries(entries, {
    period: "all",
    range: "any",
    type: "all",
    status: "archived",
    search: "",
    now,
  });
  assert.deepEqual(
    archived.map((entry) => entry.service.id),
    ["archived"],
  );

  const drafts = filterServiceEntries(entries, {
    period: "all",
    range: "any",
    type: "all",
    status: "draft",
    search: "",
    now,
  });
  assert.deepEqual(
    drafts.map((entry) => entry.service.id),
    ["draft"],
  );

  const published = filterServiceEntries(entries, {
    period: "all",
    range: "any",
    type: "all",
    status: "published",
    search: "",
    now,
  });
  assert.deepEqual(
    published.map((entry) => entry.service.id),
    ["far", "next", "past"],
  );

  const byType = filterServiceEntries(entries, {
    period: "all",
    range: "any",
    type: "Prayer Service",
    status: "all",
    search: "",
    now,
  });
  assert.deepEqual(
    byType.map((entry) => entry.service.id),
    ["past"],
  );

  const bySearch = filterServiceEntries(entries, {
    period: "all",
    range: "any",
    type: "all",
    status: "all",
    search: "sanctuary",
    now,
  });
  assert.deepEqual(
    bySearch.map((entry) => entry.service.id),
    ["far", "next", "past"],
  );

  assert.deepEqual(getServiceTypes(entries), ["Prayer Service", "Special Event", "Sunday Service"]);
});

test("groups sorted entries by calendar month", () => {
  const entries = buildServiceListEntries(
    [
      service({ id: "june", name: "June", date: "2026-06-21" }),
      service({ id: "july", name: "July", date: "2026-07-05" }),
      service({ id: "june-2", name: "June 2", date: "2026-06-28" }),
    ],
    [],
  );
  const filtered = filterServiceEntries(entries, {
    period: "upcoming",
    range: "any",
    type: "all",
    status: "all",
    search: "",
    now,
  });
  const groups = groupServiceEntries(filtered);
  assert.deepEqual(
    groups.map((group) => group.key),
    ["2026-06", "2026-07"],
  );
  assert.deepEqual(
    groups[0].entries.map((entry) => entry.service.id),
    ["june", "june-2"],
  );
});

test("summarizes the next service, upcoming drafts, and pending assignments", () => {
  const entries = buildServiceListEntries(
    [
      service({ id: "draft", name: "Draft", date: "2026-06-20", draft: true }),
      service({ id: "next", name: "Next", date: "2026-06-18", elements: [element()] }),
      service({ id: "past", name: "Past", date: "2026-06-01", elements: [element()] }),
      service({
        id: "pending",
        name: "Pending assignments",
        date: "2026-06-28",
        elements: [element()],
      }),
    ],
    [
      event({
        id: "pending-event",
        date: "2026-06-28",
        linkedServiceId: "pending",
        responsibilities: [{ id: "r1", categoryId: "sound", assignees: [] }],
      }),
    ],
  );

  const summary = summarizeServiceEntries(entries, now);
  assert.equal(summary.next?.service.id, "next");
  assert.equal(summary.upcomingCount, 3);
  assert.equal(summary.windowCount, 3);
  assert.equal(summary.needsPreparation, 1);
  assert.equal(summary.assignmentsPending, 1);
});
