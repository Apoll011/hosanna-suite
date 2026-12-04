// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Calendar-day recurrence math for availability blockouts.
 *
 * Dates are local "yyyy-mm-dd" strings and are never timezone-shifted. The
 * same rules are mirrored in `@hosanna/workspace-data` so the planning client
 * can evaluate availability offline while the API resolves conflicts.
 */

export type AvailabilityRecurrence = "none" | "weekly" | "monthlyNthWeekday";

export interface AvailabilityRecurrenceConfig {
  weekdays?: number[];
  nth?: number;
  weekday?: number;
  until?: string;
}

export interface BlockoutLike {
  startDate: string;
  endDate: string;
  recurrence: string;
  recurrenceConfig: unknown;
}

export function parseRecurrenceConfig(raw: unknown): AvailabilityRecurrenceConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const value = raw as Record<string, unknown>;
  return {
    weekdays: Array.isArray(value.weekdays)
      ? [...new Set(value.weekdays.filter((day): day is number => Number.isInteger(day)))]
      : undefined,
    nth: typeof value.nth === "number" && Number.isInteger(value.nth) ? value.nth : undefined,
    weekday: typeof value.weekday === "number" ? value.weekday : undefined,
    until: typeof value.until === "string" ? value.until : undefined,
  };
}

export function dateToUtcDay(date: string): number | null {
  const parsed = Date.parse(`${date}T00:00:00.000Z`);
  return Number.isNaN(parsed) ? null : Math.floor(parsed / 86_400_000);
}

export function weekdayOf(date: string): number | null {
  const day = dateToUtcDay(date);
  if (day === null) return null;
  return new Date(day * 86_400_000).getUTCDay();
}

/** 1-based occurrence of `weekday` in the month, or -1 when it is the last one. */
export function nthWeekdayOfMonth(date: string): number | null {
  const parsed = Date.parse(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed)) return null;
  const current = new Date(parsed);
  const day = current.getUTCDate();
  const occurrence = Math.ceil(day / 7);
  const daysInMonth = new Date(
    Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + 1, 0),
  ).getUTCDate();
  if (day + 7 > daysInMonth) {
    return occurrence;
  }
  return occurrence;
}

export function isLastWeekdayOfMonth(date: string): boolean {
  const parsed = Date.parse(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed)) return false;
  const current = new Date(parsed);
  return current.getUTCDate() + 7 > new Date(
    Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + 1, 0),
  ).getUTCDate();
}

export function blockoutOccursOn(blockout: BlockoutLike, date: string): boolean {
  if (date < blockout.startDate) return false;

  const config = parseRecurrenceConfig(blockout.recurrenceConfig);
  if (blockout.recurrence === "weekly") {
    if (config.until && date > config.until) return false;
    const weekday = weekdayOf(date);
    return weekday !== null && (config.weekdays ?? []).includes(weekday);
  }

  if (blockout.recurrence === "monthlyNthWeekday") {
    if (config.until && date > config.until) return false;
    const weekday = weekdayOf(date);
    if (weekday === null || weekday !== config.weekday) return false;
    const nth = config.nth ?? 1;
    if (nth === -1) return isLastWeekdayOfMonth(date);
    return nthWeekdayOfMonth(date) === nth;
  }

  return date <= blockout.endDate;
}

export function blockoutOccursInRange(blockout: BlockoutLike, from: string, to: string): boolean {
  const start = from > blockout.startDate ? from : blockout.startDate;
  if (start > to) return false;

  if (blockout.recurrence === "none") {
    return start <= blockout.endDate && blockout.endDate >= from;
  }

  const config = parseRecurrenceConfig(blockout.recurrenceConfig);
  const end = config.until && config.until < to ? config.until : to;
  if (start > end) return false;

  const startDay = dateToUtcDay(start);
  const endDay = dateToUtcDay(end);
  if (startDay === null || endDay === null) return false;

  for (let day = startDay; day <= endDay; day += 1) {
    const date = new Date(day * 86_400_000).toISOString().slice(0, 10);
    if (blockoutOccursOn(blockout, date)) return true;
  }
  return false;
}
