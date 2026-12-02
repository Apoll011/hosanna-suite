import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calendarWeekDays,
  calendarWeekdayNames,
  calendarWeekStartsOn,
} from "../src/utils/locale.js";
import { getCalendarCells } from "../src/helpers.js";

describe("calendar locale", () => {
  it("localizes weekday labels and respects locale week starts", () => {
    assert.deepEqual(calendarWeekdayNames("pt-PT"), [
      "Seg",
      "Ter",
      "Qua",
      "Qui",
      "Sex",
      "Sáb",
      "Dom",
    ]);
    assert.deepEqual(calendarWeekdayNames("es", "narrow"), [
      "Lu",
      "Ma",
      "Mi",
      "Ju",
      "Vi",
      "Sá",
      "Do",
    ]);
    assert.deepEqual(calendarWeekdayNames("en-US"), [
      "Sun",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
    ]);
    assert.equal(calendarWeekStartsOn("pt-PT"), 1);
    assert.equal(calendarWeekStartsOn("es"), 1);
    assert.equal(calendarWeekStartsOn("en-US"), 0);
  });

  it("aligns week ranges and month grids to the active locale", () => {
    const date = new Date(2026, 10, 4);
    assert.deepEqual(
      calendarWeekDays(date, "pt-PT").map((day) => day.getDay()),
      [1, 2, 3, 4, 5, 6, 0],
    );
    assert.deepEqual(
      calendarWeekDays(date, "en-US").map((day) => day.getDay()),
      [0, 1, 2, 3, 4, 5, 6],
    );

    const portugueseCells = getCalendarCells(new Date(2026, 10, 1), calendarWeekStartsOn("pt-PT"));
    const englishCells = getCalendarCells(new Date(2026, 10, 1), calendarWeekStartsOn("en-US"));
    assert.equal(portugueseCells[0]?.date.getDay(), 1);
    assert.equal(portugueseCells[6]?.date.getDate(), 1);
    assert.equal(englishCells[0]?.date.getDay(), 0);
    assert.equal(englishCells[0]?.date.getDate(), 1);
  });
});
