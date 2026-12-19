import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgendaEvent, Service, ServiceElement } from "@hosanna/workspace-data/types";
import {
  addMinutesToClock,
  elementsMatch,
  eventDefaultsForService,
  findLinkedEvent,
  formatClockDuration,
  insertServiceElement,
  moveServiceElement,
  parseDurationInput,
  patchServiceElement,
  removeServiceElement,
  reorderServiceElements,
  resolveLeaderStageState,
  sortServiceElements,
  summarizeTiming,
  withPositions,
} from "../src/utils/servicePlannerModel";

function element(overrides: Partial<ServiceElement> & Pick<ServiceElement, "id">): ServiceElement {
  return { type: "custom", title: overrides.id, ...overrides };
}

function event(overrides: Partial<AgendaEvent> & Pick<AgendaEvent, "id" | "date">): AgendaEvent {
  return {
    title: "Sunday Service",
    type: "Sunday Service",
    time: "10:00",
    durationMinutes: 90,
    location: null,
    notes: null,
    reminder: { enabled: false, label: "" },
    linkedServiceId: null,
    responsibilities: [],
    ...overrides,
  };
}

function service(overrides: Partial<Service> & Pick<Service, "id" | "name" | "date">): Service {
  return { archived: false, draft: false, elements: [], notes: null, ...overrides };
}

test("sorts elements by their stored position without mutating the input", () => {
  const input = [
    element({ id: "c", position: 2 }),
    element({ id: "a", position: 0 }),
    element({ id: "b", position: 1 }),
  ];
  assert.deepEqual(
    sortServiceElements(input).map((item) => item.id),
    ["a", "b", "c"],
  );
  assert.equal(input[0].id, "c");
});

test("moves an element one position and refuses moves past the ends", () => {
  const input = [element({ id: "a" }), element({ id: "b" }), element({ id: "c" })];
  assert.deepEqual(
    moveServiceElement(input, "b", -1)?.map((item) => item.id),
    ["b", "a", "c"],
  );
  assert.deepEqual(
    moveServiceElement(input, "b", 1)?.map((item) => item.id),
    ["a", "c", "b"],
  );
  assert.equal(moveServiceElement(input, "a", -1), null);
  assert.equal(moveServiceElement(input, "c", 1), null);
  assert.equal(moveServiceElement(input, "missing", 1), null);
});

test("reorders across a drop edge and keeps a no-op drop null", () => {
  const input = ["a", "b", "c", "d"].map((id) => element({ id }));
  assert.deepEqual(
    reorderServiceElements(input, "a", "c", "bottom")?.map((item) => item.id),
    ["b", "c", "a", "d"],
  );
  assert.deepEqual(
    reorderServiceElements(input, "d", "b", "top")?.map((item) => item.id),
    ["a", "d", "b", "c"],
  );
  assert.equal(reorderServiceElements(input, "a", "a", "top"), null);
});

test("inserts before a reference element or at the end", () => {
  const input = [element({ id: "a" }), element({ id: "b" })];
  assert.deepEqual(
    insertServiceElement(input, element({ id: "x" }), "b").map((item) => item.id),
    ["a", "x", "b"],
  );
  assert.deepEqual(
    insertServiceElement(input, element({ id: "y" }), "missing").map((item) => item.id),
    ["a", "b", "y"],
  );
});

test("patches, removes and reindexes elements", () => {
  const input = [element({ id: "a" }), element({ id: "b" })];
  assert.equal(patchServiceElement(input, "a", { title: "Welcome" })[0].title, "Welcome");
  assert.deepEqual(
    removeServiceElement(input, "a").map((item) => item.id),
    ["b"],
  );
  assert.deepEqual(
    withPositions([element({ id: "a" }), element({ id: "b" })]).map((item) => item.position),
    [0, 1],
  );
});

test("formats and parses durations", () => {
  assert.equal(formatClockDuration(0), "00:00");
  assert.equal(formatClockDuration(95), "01:35");
  assert.equal(formatClockDuration(-10), "00:00");
  assert.equal(parseDurationInput("3:30"), 210);
  assert.equal(parseDurationInput("4"), 240);
  assert.equal(parseDurationInput(""), 0);
  assert.equal(parseDurationInput("1:75"), 119);
  assert.equal(parseDurationInput("oops"), 0);
});

test("adds minutes to a clock time and wraps nothing past midnight", () => {
  assert.equal(addMinutesToClock("10:00", 95), "11:35");
  assert.equal(addMinutesToClock("09:45", 15), "10:00");
  assert.equal(addMinutesToClock("23:50", 30), "23:59");
  assert.equal(addMinutesToClock("noon", 30), null);
});

test("summarizes elapsed duration separately from clock time", () => {
  const elements = [
    element({ id: "a", duration: 300 }),
    element({ id: "b", duration: 0 }),
    element({ id: "c", duration: 1500 }),
  ];

  const withoutStart = summarizeTiming(elements);
  assert.equal(withoutStart.totalSeconds, 1800);
  assert.equal(withoutStart.timedCount, 2);
  assert.equal(withoutStart.untimedCount, 1);
  assert.equal(withoutStart.startTime, null);
  assert.equal(withoutStart.endTime, null);
  assert.equal(withoutStart.plannedMinutes, 30);
  assert.equal(withoutStart.overrunMinutes, 0);

  const withStart = summarizeTiming(elements, { startTime: "10:00", eventMinutes: 25 });
  assert.equal(withStart.endTime, "10:30");
  assert.equal(withStart.overrunMinutes, 5);
});

test("picks the linked event for the service and prefers the service date", () => {
  const events = [
    event({ id: "later", date: "2026-06-28", linkedServiceId: "svc" }),
    event({ id: "matching", date: "2026-06-21", linkedServiceId: "svc" }),
    event({ id: "other", date: "2026-06-21", linkedServiceId: "other" }),
  ];

  assert.equal(findLinkedEvent("svc", events, "2026-06-21T10:00:00.000Z")?.id, "matching");
  assert.equal(findLinkedEvent("svc", events)?.id, "matching");
  assert.equal(findLinkedEvent("missing", events), null);
  assert.equal(findLinkedEvent("svc", []), null);
});

test("builds safe event defaults for a legacy service without linked events", () => {
  const defaults = eventDefaultsForService(
    service({
      id: "svc",
      name: "Sunday Celebration",
      date: "2026-06-21T10:00:00.000Z",
      notes: "Arrive early",
      elements: [element({ id: "a", duration: 600 }), element({ id: "b", duration: 900 })],
    }),
    { usualStartTime: "09:30", defaultType: "Sunday Service", location: "  Main Hall " },
  );

  assert.equal(defaults.linkedServiceId, "svc");
  assert.equal(defaults.title, "Sunday Celebration");
  assert.equal(defaults.date, "2026-06-21");
  assert.equal(defaults.time, "09:30");
  assert.equal(defaults.durationMinutes, 25);
  assert.equal(defaults.location, "Main Hall");
  assert.equal(defaults.notes, "Arrive early");
  assert.equal(defaults.type, "Sunday Service");
});

test("uses the default event length when the plan has no timed items", () => {
  const defaults = eventDefaultsForService(
    service({ id: "svc", name: "Empty", date: "2026-06-21", elements: [] }),
    { defaultType: "Service" },
  );
  assert.equal(defaults.durationMinutes, 90);
});

test("compares element lists for dirty state", () => {
  const base = [element({ id: "a", title: "Welcome", duration: 60 })];
  assert.equal(elementsMatch(base, [{ ...base[0] }]), true);
  assert.equal(elementsMatch(base, [{ ...base[0], title: "Welcome back" }]), false);
  assert.equal(elementsMatch(base, [{ ...base[0], duration: 90 }]), false);
  assert.equal(elementsMatch(base, []), false);
  assert.equal(elementsMatch(base, undefined), false);
  assert.equal(elementsMatch([element({ id: "a" })], [element({ id: "a", assignees: [] })]), true);
});

test("detects assignee changes when comparing element lists", () => {
  const base = [
    element({
      id: "a",
      assignees: [{ id: "a1", memberId: "member-1", name: "Ana", status: "pending" }],
    }),
  ];
  assert.equal(
    elementsMatch(base, [{ ...base[0], assignees: [{ ...base[0].assignees![0]! }] }]),
    true,
  );
  assert.equal(elementsMatch(base, [{ ...base[0], assignees: [] }]), false);
  assert.equal(
    elementsMatch(base, [
      {
        ...base[0],
        assignees: [{ id: "a2", memberId: "member-2", name: "Bruno", status: "pending" }],
      },
    ]),
    false,
  );
});

test("resolves leader stage state safely for empty, missing, and populated item lists", () => {
  assert.deepEqual(resolveLeaderStageState([], null), {
    current: null,
    previous: null,
    next: null,
    activeIndex: -1,
    total: 0,
  });
  assert.deepEqual(resolveLeaderStageState([], "deleted-id"), {
    current: null,
    previous: null,
    next: null,
    activeIndex: -1,
    total: 0,
  });

  const items = [element({ id: "a" }), element({ id: "b" }), element({ id: "c" })];
  const fallback = resolveLeaderStageState(items, "missing-id");
  assert.equal(fallback.current?.id, "a");
  assert.equal(fallback.previous, null);
  assert.equal(fallback.next?.id, "b");
  assert.equal(fallback.activeIndex, 0);
  assert.equal(fallback.total, 3);

  const middle = resolveLeaderStageState(items, "b");
  assert.equal(middle.current?.id, "b");
  assert.equal(middle.previous?.id, "a");
  assert.equal(middle.next?.id, "c");
  assert.equal(middle.activeIndex, 1);
  assert.equal(middle.total, 3);
});
