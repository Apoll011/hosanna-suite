// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import test from "node:test";

import { formatLongDate, formatShortDate } from "../src/agendaDate";

const t = (key: string, params?: Record<string, string | number>): string => {
  if (!params) return key;
  if (key === "agenda.dateLong") {
    return `${params.weekday}, ${params.day} de ${params.month} de ${params.year}`;
  }
  if (key === "agenda.dateShort") {
    return `${params.day}/${params.month}/${params.year}`;
  }
  return key;
};

test("formatLongDate localizes weekday, day, month, and year", () => {
  assert.equal(
    formatLongDate("2026-10-04", t),
    "agenda.weekdaysFull.sunday, 4 de agenda.months.october de 2026",
  );
});

test("formatLongDate accepts ISO datetime strings", () => {
  assert.equal(
    formatLongDate("2026-10-04T10:00:00.000Z", t),
    "agenda.weekdaysFull.sunday, 4 de agenda.months.october de 2026",
  );
});

test("formatLongDate returns empty or raw input when invalid", () => {
  assert.equal(formatLongDate("", t), "");
  assert.equal(formatLongDate("not-a-date", t), "not-a-date");
});

test("formatShortDate pads day and month", () => {
  assert.equal(formatShortDate("2026-10-04", t), "04/10/2026");
  assert.equal(formatShortDate("2026-01-09", t), "09/01/2026");
});

test("formatShortDate accepts ISO datetime strings", () => {
  assert.equal(formatShortDate("2026-10-04T10:00:00.000Z", t), "04/10/2026");
});

test("formatShortDate returns empty or raw input when invalid", () => {
  assert.equal(formatShortDate("", t), "");
  assert.equal(formatShortDate("not-a-date", t), "not-a-date");
  assert.equal(formatShortDate("2026", t), "2026");
});
