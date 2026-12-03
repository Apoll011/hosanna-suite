// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseServiceDate, toServiceDateKey } from "../../src/utils/serviceDate.js";

const TIMEZONES = ["Europe/Lisbon", "America/New_York", "Pacific/Auckland"];

function withTimezone(timezone: string, run: () => void) {
  const previous = process.env.TZ;
  process.env.TZ = timezone;
  try {
    run();
  } finally {
    process.env.TZ = previous;
  }
}

describe("service date normalization", () => {
  it("turns the legacy noon-UTC service instant into the intended calendar date", () => {
    for (const timezone of TIMEZONES) {
      withTimezone(timezone, () => {
        assert.equal(toServiceDateKey(new Date("2026-11-29T12:00:00.000Z")), "2026-11-29");
        assert.equal(
          toServiceDateKey(new Date("2026-11-29T00:00:00.000Z")),
          "2026-11-29",
        );
      });
    }
  });

  it("parses a calendar date as UTC midnight regardless of the local timezone", () => {
    for (const timezone of TIMEZONES) {
      withTimezone(timezone, () => {
        assert.equal(parseServiceDate("2026-11-29").toISOString(), "2026-11-29T00:00:00.000Z");
        assert.equal(
          parseServiceDate("2026-11-29T12:00:00.000Z").toISOString(),
          "2026-11-29T00:00:00.000Z",
        );
      });
    }
  });

  it("keeps calendar dates stable across DST boundaries", () => {
    const cases = [
      ["Europe/Lisbon", ["2026-03-29", "2026-10-25"]],
      ["America/New_York", ["2026-03-08", "2026-11-01"]],
      ["Pacific/Auckland", ["2026-04-05", "2026-09-27"]],
    ] as const;

    for (const [timezone, dates] of cases) {
      withTimezone(timezone, () => {
        for (const date of dates) {
          assert.equal(toServiceDateKey(parseServiceDate(date)), date);
        }
      });
    }
  });

  it("rejects invalid calendar dates", () => {
    assert.throws(() => parseServiceDate("not-a-date"));
    assert.throws(() => parseServiceDate("2026-02-31"));
  });
});
