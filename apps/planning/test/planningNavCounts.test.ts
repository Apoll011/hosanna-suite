import assert from "node:assert/strict";
import { test } from "node:test";
import {
  countActiveEvents,
  countActiveServices,
  countCalendarEvents,
  countTrash,
  countUpcomingEvents,
  getPlanningNavCounts,
} from "../src/utils/planningNavCounts";

const now = new Date("2026-06-15T12:00:00");

test("Calendar counts events that start in the current month", () => {
  const events = [
    { date: "2026-06-01", time: "09:00" },
    { date: "2026-06-30", time: "23:00" },
    { date: "2026-05-31", time: "23:00" },
    { date: "2026-07-01", time: "09:00" },
    { date: "2026-06-20", time: "09:00", isDeleted: true },
  ];

  assert.equal(countCalendarEvents(events, now), 2);
});

test("Events counts non-deleted events that start now or later", () => {
  const events = [
    { date: "2026-06-15", time: "12:00" },
    { date: "2026-06-15", time: "18:00" },
    { date: "2026-06-15", time: "09:00" },
    { date: "2026-12-24", time: "22:00" },
    { date: "2026-06-20", time: "09:00", isDeleted: true },
  ];

  assert.equal(countUpcomingEvents(events, now), 3);
});

test("Events count includes past standalone events but excludes service-linked events", () => {
  const events = [
    { date: "2026-06-01", time: "09:00" },
    { date: "2026-06-20", time: "09:00", linkedServiceId: "service-1" },
    { date: "2026-06-20", time: "09:00", isDeleted: true },
  ];

  assert.equal(countActiveEvents(events), 1);
});

test("Services count excludes archived and deleted records", () => {
  const services = [
    { archived: false },
    { archived: true },
    { archived: false, isDeleted: true },
    {},
  ];

  assert.equal(countActiveServices(services), 2);
});

test("Trash counts deleted services and events together", () => {
  const services = [{ archived: false }, { archived: true, isDeleted: true }];
  const events = [
    { date: "2026-06-01", time: "09:00", isDeleted: true },
    { date: "2026-06-02", time: "09:00" },
  ];

  assert.equal(countTrash(services, events), 2);
});

test("Planning nav counts combine the section scopes", () => {
  const services = [{ archived: false }, { archived: true }, { archived: false, isDeleted: true }];
  const events = [
    { date: "2026-06-15", time: "12:00" },
    { date: "2026-06-20", time: "09:00", isDeleted: true },
    { date: "2026-07-02", time: "09:00" },
  ];

  assert.deepEqual(getPlanningNavCounts(services, events, now), {
    calendar: 1,
    events: 2,
    services: 1,
    trash: 2,
  });
});
