// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  blockoutOccursInRange,
  blockoutOccursOn,
  weekdayOf,
} from "../../src/lib/availability.js";

const oneOff = {
  startDate: "2026-12-20",
  endDate: "2026-12-22",
  recurrence: "none",
  recurrenceConfig: {},
};

const weekly = {
  startDate: "2026-12-01",
  endDate: "2026-12-01",
  recurrence: "weekly",
  recurrenceConfig: { weekdays: [0], until: "2026-12-31" },
};

const firstSunday = {
  startDate: "2026-12-01",
  endDate: "2026-12-01",
  recurrence: "monthlyNthWeekday",
  recurrenceConfig: { nth: 1, weekday: 0 },
};

const lastSunday = {
  startDate: "2026-12-01",
  endDate: "2026-12-01",
  recurrence: "monthlyNthWeekday",
  recurrenceConfig: { nth: -1, weekday: 0 },
};

describe("blockoutOccursOn", () => {
  it("covers every day of a one-off range", () => {
    assert.equal(blockoutOccursOn(oneOff, "2026-12-19"), false);
    assert.equal(blockoutOccursOn(oneOff, "2026-12-20"), true);
    assert.equal(blockoutOccursOn(oneOff, "2026-12-21"), true);
    assert.equal(blockoutOccursOn(oneOff, "2026-12-22"), true);
    assert.equal(blockoutOccursOn(oneOff, "2026-12-23"), false);
  });

  it("matches weekly weekdays from the start date and stops at until", () => {
    assert.equal(blockoutOccursOn(weekly, "2026-11-29"), false);
    assert.equal(blockoutOccursOn(weekly, "2026-12-06"), true);
    assert.equal(blockoutOccursOn(weekly, "2026-12-07"), false);
    assert.equal(blockoutOccursOn(weekly, "2026-12-27"), true);
    assert.equal(blockoutOccursOn(weekly, "2027-01-03"), false);
  });

  it("matches the nth weekday of a month", () => {
    assert.equal(blockoutOccursOn(firstSunday, "2026-12-06"), true);
    assert.equal(blockoutOccursOn(firstSunday, "2026-12-13"), false);
    assert.equal(blockoutOccursOn(firstSunday, "2026-12-27"), false);
  });

  it("matches the last weekday of a month", () => {
    assert.equal(blockoutOccursOn(lastSunday, "2026-12-27"), true);
    assert.equal(blockoutOccursOn(lastSunday, "2026-12-20"), false);
  });

  it("ignores malformed dates", () => {
    assert.equal(blockoutOccursOn(oneOff, "not-a-date"), false);
    assert.equal(weekdayOf("not-a-date"), null);
  });
});

describe("blockoutOccursInRange", () => {
  it("detects overlap with a one-off range", () => {
    assert.equal(blockoutOccursInRange(oneOff, "2026-12-01", "2026-12-19"), false);
    assert.equal(blockoutOccursInRange(oneOff, "2026-12-15", "2026-12-20"), true);
  });

  it("detects recurring occurrences without a recurrence inside the range", () => {
    assert.equal(blockoutOccursInRange(weekly, "2026-12-07", "2026-12-12"), false);
    assert.equal(blockoutOccursInRange(weekly, "2026-12-07", "2026-12-13"), true);
  });

  it("detects recurring occurrences that start later in the range", () => {
    assert.equal(blockoutOccursInRange(firstSunday, "2026-12-01", "2026-12-05"), false);
    assert.equal(blockoutOccursInRange(firstSunday, "2026-12-01", "2026-12-06"), true);
  });
});
