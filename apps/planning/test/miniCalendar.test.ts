/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildMonthGrid,
  normalizeWeekStartsOn,
  rotateWeekdays,
} from "../src/utils/calendarWeek.js";

describe("planning mini calendar week start", () => {
  it("places the leading blanks according to the configured week start", () => {
    const november = new Date(2026, 10, 1);

    const mondayGrid = buildMonthGrid(november, 1);
    assert.equal(mondayGrid[0], null);
    assert.equal(mondayGrid[6]?.getDate(), 1);

    const sundayGrid = buildMonthGrid(november, 0);
    assert.equal(sundayGrid[0]?.getDate(), 1);

    const saturdayGrid = buildMonthGrid(november, 6);
    assert.equal(saturdayGrid[0], null);
    assert.equal(saturdayGrid[1]?.getDate(), 1);
  });

  it("starts grids for months beginning on every weekday", () => {
    for (let month = 0; month < 12; month++) {
      const monthStart = new Date(2026, month, 1);
      for (let weekStartsOn = 0; weekStartsOn < 7; weekStartsOn++) {
        const grid = buildMonthGrid(monthStart, weekStartsOn);
        const offset = (monthStart.getDay() - weekStartsOn + 7) % 7;
        assert.equal(
          grid.slice(0, offset).every((cell) => cell === null),
          true,
        );
        assert.equal(
          grid[offset]?.getDate(),
          1,
          `${monthStart.toDateString()} starting ${weekStartsOn}`,
        );
        assert.equal(grid.length % 7, 0);
      }
    }
  });

  it("rotates weekday labels and falls back to Monday for invalid settings", () => {
    const labels = ["S", "M", "T", "W", "T", "F", "S"];
    assert.deepEqual(rotateWeekdays(labels, 0), labels);
    assert.deepEqual(rotateWeekdays(labels, 1), ["M", "T", "W", "T", "F", "S", "S"]);
    assert.deepEqual(rotateWeekdays(labels, 6), ["S", "S", "M", "T", "W", "T", "F"]);
    assert.equal(normalizeWeekStartsOn(-1), 1);
    assert.equal(normalizeWeekStartsOn(7), 1);
    assert.equal(normalizeWeekStartsOn(1.5), 1);
    assert.equal(normalizeWeekStartsOn(0), 0);
  });
});
