// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateMonthEventPositions,
  getCalendarCells,
  getCurrentEvents,
  getEventBlockStyle,
  getEventsCount,
  getMonthCellEvents,
  getVisibleHours,
  groupEvents,
  isWorkingHour,
  navigateDate,
  rangeText,
} from "../src/helpers.js";
import type { AgendaEvent } from "../src/interfaces.js";

function event(
  id: string,
  startDate: string,
  endDate: string,
  extra: Partial<AgendaEvent> = {},
): AgendaEvent {
  return {
    id,
    startDate,
    endDate,
    date: startDate.slice(0, 10),
    time: "09:00",
    durationMinutes: 60,
    title: id,
    type: "service",
    color: "blue",
    responsibilities: [],
    ...extra,
  };
}

describe("calendar date helpers", () => {
  it("navigates month ends and leap days without mutating the input", () => {
    const source = new Date(2024, 0, 31, 15, 30);
    const next = navigateDate(source, "month", "next");
    assert.deepEqual(source, new Date(2024, 0, 31, 15, 30));
    assert.equal(next.getMonth(), 1);
    assert.equal(next.getDate(), 29);
    const previous = navigateDate(next, "day", "previous");
    assert.equal(previous.getDate(), 28);
    assert.equal(previous.getMonth(), 1);
  });

  it("formats all supported view ranges at year and month boundaries", () => {
    const date = new Date(2024, 1, 29);
    assert.match(rangeText("month", date), /Feb 1, 2024 - Feb 29, 2024/);
    assert.match(rangeText("year", date), /Jan 1, 2024 - Dec 31, 2024/);
    assert.match(rangeText("agenda", date), /Feb 1, 2024 - Feb 29, 2024/);
    assert.match(rangeText("week", date), /Feb 25, 2024 - Mar 2, 2024/);
  });

  it("uses the configured week start for week ranges and event counts", () => {
    const sunday = new Date(2026, 2, 1);
    assert.match(rangeText("week", sunday, undefined, 0), /Mar 1, 2026 - Mar 7, 2026/);
    assert.match(rangeText("week", sunday, undefined, 1), /Feb 23, 2026 - Mar 1, 2026/);
    assert.match(rangeText("week", sunday, undefined, 6), /Feb 28, 2026 - Mar 6, 2026/);

    const events = [
      event("sunday", "2026-03-01T10:00:00", "2026-03-01T11:00:00"),
      event("monday", "2026-03-02T10:00:00", "2026-03-02T11:00:00"),
      event("saturday", "2026-02-28T10:00:00", "2026-02-28T11:00:00"),
    ];
    assert.equal(getEventsCount(events, sunday, "week", undefined, 0), 2);
    assert.equal(getEventsCount(events, sunday, "week", undefined, 1), 2);
    assert.equal(getEventsCount(events, sunday, "week", undefined, 6), 3);
  });

  it("makes complete calendar grids for months starting on Sunday and Saturday", () => {
    const sunday = getCalendarCells(new Date(2026, 1, 1));
    const saturday = getCalendarCells(new Date(2026, 7, 1));
    assert.equal(sunday.length, 28);
    assert.equal(saturday.length, 42);
    assert.equal(sunday.filter((cell) => cell.currentMonth).length, 28);
    assert.equal(saturday.filter((cell) => cell.currentMonth).length, 31);
    assert.equal(saturday[0]?.date.getDay(), 0);
  });
});

describe("event grouping and bounds", () => {
  it("counts events by selected calendar period", () => {
    const events = [
      event("a", "2026-01-31T23:00:00", "2026-02-01T01:00:00"),
      event("b", "2026-02-02T09:00:00", "2026-02-02T10:00:00"),
      event("c", "2025-02-02T09:00:00", "2025-02-02T10:00:00"),
    ];
    const focus = new Date(2026, 1, 12);
    assert.equal(getEventsCount(events, focus, "month"), 1);
    assert.equal(getEventsCount(events, focus, "year"), 2);
    assert.equal(getEventsCount(events, focus, "day"), 0);
  });

  it("groups non-overlapping events together and keeps overlaps in separate columns", () => {
    const late = event("late", "2026-03-01T11:00:00", "2026-03-01T12:00:00");
    const early = event("early", "2026-03-01T09:00:00", "2026-03-01T10:00:00");
    const overlapping = event("overlap", "2026-03-01T09:30:00", "2026-03-01T11:30:00");
    const input = [late, overlapping, early];
    const groups = groupEvents(input);
    assert.deepEqual(
      groups.map((group) => group.map(({ id }) => id)),
      [["early", "late"], ["overlap"]],
    );
    assert.deepEqual(
      input.map(({ id }) => id),
      ["late", "overlap", "early"],
    );
  });

  it("clamps event block tops to the visible window and divides group widths", () => {
    const before = event("before", "2026-03-01T06:00:00", "2026-03-01T07:00:00");
    const after = event("after", "2026-03-01T23:00:00", "2026-03-02T00:00:00");
    assert.deepEqual(getEventBlockStyle(before, new Date(2026, 2, 1), 1, 2, { from: 8, to: 18 }), {
      top: "0%",
      width: "50%",
      left: "50%",
    });
    assert.deepEqual(getEventBlockStyle(after, new Date(2026, 2, 1), 0, 0, { from: 8, to: 18 }), {
      top: "150%",
      width: "100%",
      left: "0%",
    });
  });

  it("expands visible hours for early, late, and cross-midnight events", () => {
    const result = getVisibleHours({ from: 8, to: 17 }, [
      event("early", "2026-03-01T06:30:00", "2026-03-01T07:00:00"),
      event("late", "2026-03-01T22:15:00", "2026-03-01T23:30:00"),
    ]);
    assert.equal(result.earliestEventHour, 6);
    assert.equal(result.latestEventHour, 24);
    assert.deepEqual([result.hours[0], result.hours.at(-1), result.hours.length], [6, 23, 18]);
  });

  it("filters current events inclusively at start and end timestamps", () => {
    const now = new Date();
    const start = new Date(now.getTime() - 1_000).toISOString();
    const end = new Date(now.getTime() + 1_000).toISOString();
    const result = getCurrentEvents([
      event("active", start, end),
      event(
        "past",
        new Date(now.getTime() - 10_000).toISOString(),
        new Date(now.getTime() - 5_000).toISOString(),
      ),
    ]);
    assert.deepEqual(
      result.map(({ id }) => id),
      ["active"],
    );
  });

  it("uses configured weekday hours as a half-open interval", () => {
    const monday = new Date(2026, 2, 2);
    const work = { 1: { from: 9, to: 17 } };
    assert.equal(isWorkingHour(monday, 9, work), true);
    assert.equal(isWorkingHour(monday, 16, work), true);
    assert.equal(isWorkingHour(monday, 17, work), false);
    assert.equal(isWorkingHour(monday, 12, { 1: { from: 0, to: 0 } }), false);
    assert.equal(isWorkingHour(new Date(2026, 2, 3), 12, work), true);
  });
});

describe("month event placement", () => {
  it("places long events in earlier rows and leaves the input arrays unchanged", () => {
    const short = event("short", "2026-04-10T09:00:00", "2026-04-10T10:00:00");
    const long = event("long", "2026-04-03T09:00:00", "2026-04-12T10:00:00");
    const other = event("other", "2026-04-04T09:00:00", "2026-04-08T10:00:00");
    const multiDay = [short, long, other];
    const singleDay = [event("single", "2026-04-10T10:00:00", "2026-04-10T11:00:00")];
    const multiBefore = multiDay.map(({ id }) => id);
    const singleBefore = singleDay.map(({ id }) => id);

    const positions = calculateMonthEventPositions(multiDay, singleDay, new Date(2026, 3, 1));

    assert.equal(positions.long, 0);
    assert.equal(positions.other, 1);
    assert.deepEqual(
      multiDay.map(({ id }) => id),
      multiBefore,
    );
    assert.deepEqual(
      singleDay.map(({ id }) => id),
      singleBefore,
    );
  });

  it("returns events that overlap a day and sorts multi-day events before single-day events", () => {
    const focus = new Date(2026, 3, 10, 12);
    const multi = event("multi", "2026-04-09T22:00:00", "2026-04-10T02:00:00");
    const single = event("single", "2026-04-10T12:00:00", "2026-04-10T13:00:00");
    const outside = event("outside", "2026-04-11T12:00:00", "2026-04-11T13:00:00");
    const result = getMonthCellEvents(focus, [single, outside, multi], { multi: 2, single: 0 });
    assert.deepEqual(
      result.map(({ id, position, isMultiDay }) => [id, position, isMultiDay]),
      [
        ["multi", 2, true],
        ["single", 0, false],
      ],
    );
  });
});
