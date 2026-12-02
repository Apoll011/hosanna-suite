import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calendarTc,
  calendarWeekDays,
  calendarWeekdayNames,
  calendarWeekStartsOn,
  resolveWeekStartsOn,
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

  it("ranks an explicit week start above the locale default", () => {
    assert.deepEqual(calendarWeekdayNames("pt-PT", "short", 0), [
      "Dom",
      "Seg",
      "Ter",
      "Qua",
      "Qui",
      "Sex",
      "Sáb",
    ]);
    assert.deepEqual(calendarWeekdayNames("en-US", "short", 1), [
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
    assert.deepEqual(calendarWeekdayNames("pt-PT", "narrow", 6), [
      "Sáb",
      "Dom",
      "Seg",
      "Ter",
      "Qua",
      "Qui",
      "Sex",
    ]);
    assert.equal(resolveWeekStartsOn("pt-PT", 0), 0);
    assert.equal(resolveWeekStartsOn("en-US", 1), 1);
    assert.equal(resolveWeekStartsOn("pt-PT", 7), 1);
    assert.equal(resolveWeekStartsOn("en-US", 1.5), 0);
    assert.equal(resolveWeekStartsOn("en-US"), 0);
  });

  it("pluralizes responsibility notification counts for the active locale", () => {
    assert.equal(calendarTc("en-US")("agenda.notify.pending", 1), "1 user to notify");
    assert.equal(calendarTc("en-US")("agenda.notify.pending", 4), "4 users to notify");
    assert.equal(calendarTc("pt-PT")("agenda.notify.pending", 1), "1 utilizador por notificar");
    assert.equal(calendarTc("pt-PT")("agenda.notify.pending", 4), "4 utilizadores por notificar");
  });

  it("aligns week ranges and month grids to the explicit week start", () => {
    const date = new Date(2026, 10, 4);
    assert.deepEqual(
      calendarWeekDays(date, "pt-PT", 0).map((day) => day.getDay()),
      [0, 1, 2, 3, 4, 5, 6],
    );
    assert.deepEqual(
      calendarWeekDays(date, "en-US", 1).map((day) => day.getDay()),
      [1, 2, 3, 4, 5, 6, 0],
    );
    assert.deepEqual(
      calendarWeekDays(date, "pt-PT", 6).map((day) => day.getDay()),
      [6, 0, 1, 2, 3, 4, 5],
    );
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

  it("starts every month grid on the configured weekday", () => {
    for (let month = 0; month < 12; month++) {
      const monthStart = new Date(2026, month, 1);
      for (const weekStartsOn of [0, 1, 2, 3, 4, 5, 6]) {
        const cells = getCalendarCells(monthStart, weekStartsOn);
        assert.equal(cells[0]?.date.getDay(), weekStartsOn, `${monthStart.toDateString()}`);
        assert.equal(cells.length % 7, 0);
        assert.equal(
          cells.filter((cell) => cell.currentMonth)[0]?.date.getDate(),
          1,
          `${monthStart.toDateString()}`,
        );
      }
    }

    const startsCovered = new Set(
      Array.from({ length: 12 }, (_, month) => new Date(2026, month, 1).getDay()),
    );
    assert.equal(startsCovered.size, 7);
  });
});
