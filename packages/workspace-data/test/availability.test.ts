// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  blockoutOccursInRange,
  blockoutOccursOn,
  blockoutsForDate,
  unavailableMemberIdsForDate,
} from "../src/availability";

const base = {
  id: "blockout-1",
  memberId: "member-1",
  createdAt: null,
  updatedAt: null,
} as const;

const oneOff = {
  ...base,
  startDate: "2026-12-20",
  endDate: "2026-12-22",
  recurrence: "none" as const,
  recurrenceConfig: {},
};

const weekly = {
  ...base,
  id: "blockout-2",
  memberId: "member-2",
  startDate: "2026-12-01",
  endDate: "2026-12-01",
  recurrence: "weekly" as const,
  recurrenceConfig: { weekdays: [0], until: "2026-12-31" },
};

describe("availability recurrence", () => {
  it("covers one-off ranges inclusively", () => {
    assert.equal(blockoutOccursOn(oneOff, "2026-12-19"), false);
    assert.equal(blockoutOccursOn(oneOff, "2026-12-20"), true);
    assert.equal(blockoutOccursOn(oneOff, "2026-12-22"), true);
    assert.equal(blockoutOccursOn(oneOff, "2026-12-23"), false);
  });

  it("matches weekly weekdays and honours until", () => {
    assert.equal(blockoutOccursOn(weekly, "2026-12-06"), true);
    assert.equal(blockoutOccursOn(weekly, "2026-12-07"), false);
    assert.equal(blockoutOccursOn(weekly, "2027-01-03"), false);
  });

  it("finds blockouts and members for a date", () => {
    const blockouts = [oneOff, weekly];
    assert.deepEqual(
      blockoutsForDate(blockouts, "2026-12-21").map((blockout) => blockout.id),
      ["blockout-1"],
    );
    assert.deepEqual(unavailableMemberIdsForDate(blockouts, "2026-12-21"), ["member-1"]);
    assert.deepEqual(unavailableMemberIdsForDate(blockouts, "2026-12-06"), ["member-2"]);
  });

  it("detects recurrence overlap inside a month grid range", () => {
    assert.equal(blockoutOccursInRange(weekly, "2026-12-07", "2026-12-12"), false);
    assert.equal(blockoutOccursInRange(weekly, "2026-12-07", "2026-12-13"), true);
  });
});
