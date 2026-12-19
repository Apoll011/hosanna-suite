// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateMemberAvailability } from "../../../src/mcp/lib/availabilityCheck.js";

type Blockout = {
  id: string;
  startDate: string;
  endDate: string;
  recurrence: string;
  recurrenceConfig: unknown;
};

function blockout(overrides: Partial<Blockout> = {}): Blockout {
  return {
    id: "blk-1",
    startDate: "2026-12-20",
    endDate: "2026-12-20",
    recurrence: "none",
    recurrenceConfig: {},
    ...overrides,
  };
}

describe("member availability evaluation", () => {
  it("reports unknown (never available) when no availability data exists", () => {
    const result = evaluateMemberAvailability([], "2026-12-20", "2026-12-20");
    assert.equal(result.status, "unknown");
    assert.equal(result.available, null);
    assert.equal(result.unavailable, false);
    assert.equal(result.availabilityKnown, false);
    assert.equal(result.matchedBlockoutCount, 0);
  });

  it("reports available when blockout data exists and none matches", () => {
    const result = evaluateMemberAvailability(
      [blockout({ startDate: "2026-12-24", endDate: "2026-12-26" })],
      "2026-12-20",
      "2026-12-20",
    );
    assert.equal(result.status, "available");
    assert.equal(result.available, true);
    assert.equal(result.unavailable, false);
    assert.equal(result.availabilityKnown, true);
    assert.equal(result.blockoutCount, 1);
  });

  it("reports unavailable for a single matching day and a matching range", () => {
    const single = evaluateMemberAvailability([blockout()], "2026-12-20", "2026-12-20");
    assert.equal(single.status, "unavailable");
    assert.equal(single.available, false);
    assert.equal(single.unavailable, true);
    assert.equal(single.matchedBlockouts.length, 1);

    const range = evaluateMemberAvailability(
      [blockout({ startDate: "2026-12-20", endDate: "2026-12-22" })],
      "2026-12-18",
      "2026-12-25",
    );
    assert.equal(range.status, "unavailable");

    const noOverlap = evaluateMemberAvailability(
      [blockout({ startDate: "2026-12-20", endDate: "2026-12-22" })],
      "2026-12-23",
      "2026-12-25",
    );
    assert.equal(noOverlap.status, "available");
  });

  it("evaluates weekly recurring blockouts without timezone shifting calendar dates", () => {
    const weekly = blockout({
      startDate: "2026-12-01",
      endDate: "2026-12-01",
      recurrence: "weekly",
      recurrenceConfig: { weekdays: [0], until: "2026-12-31" },
    });
    const sunday = evaluateMemberAvailability([weekly], "2026-12-20", "2026-12-20");
    assert.equal(sunday.status, "unavailable");
    const saturday = evaluateMemberAvailability([weekly], "2026-12-19", "2026-12-19");
    assert.equal(saturday.status, "available");
    const nextYear = evaluateMemberAvailability([weekly], "2027-01-03", "2027-01-03");
    assert.equal(nextYear.status, "available");
    const range = evaluateMemberAvailability([weekly], "2026-12-21", "2026-12-27");
    assert.equal(range.status, "unavailable");
  });

  it("evaluates monthly nth and last weekday blockouts in ranges", () => {
    const firstSunday = blockout({
      startDate: "2026-01-01",
      recurrence: "monthlyNthWeekday",
      recurrenceConfig: { nth: 1, weekday: 0 },
    });
    const lastSunday = blockout({
      startDate: "2026-01-01",
      recurrence: "monthlyNthWeekday",
      recurrenceConfig: { nth: -1, weekday: 0 },
    });
    assert.equal(
      evaluateMemberAvailability([firstSunday], "2026-12-06", "2026-12-06").status,
      "unavailable",
    );
    assert.equal(
      evaluateMemberAvailability([firstSunday], "2026-12-13", "2026-12-13").status,
      "available",
    );
    assert.equal(
      evaluateMemberAvailability([lastSunday], "2026-12-27", "2026-12-27").status,
      "unavailable",
    );
  });

  it("classifies multiple members independently for the same event range", () => {
    const availableMember = evaluateMemberAvailability(
      [blockout({ startDate: "2026-12-10", endDate: "2026-12-11" })],
      "2026-12-20",
      "2026-12-20",
    );
    const unavailableMember = evaluateMemberAvailability([blockout()], "2026-12-20", "2026-12-20");
    const unknownMember = evaluateMemberAvailability([], "2026-12-20", "2026-12-20");
    assert.deepEqual(
      [availableMember, unavailableMember, unknownMember].map((entry) => entry.status),
      ["available", "unavailable", "unknown"],
    );
  });
});
