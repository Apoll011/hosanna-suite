// SPDX-License-Identifier: AGPL-3.0-only
import type {
  AvailabilityBlockout,
  AvailabilityRecurrenceConfig,
} from "@/lib/services/availability-api";

export function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateKey(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function todayKey(): string {
  return dateKey(new Date());
}

function dateToUtcDay(value: string): number | null {
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed) ? null : Math.floor(parsed / 86_400_000);
}

function weekdayOf(value: string): number | null {
  const day = dateToUtcDay(value);
  if (day === null) return null;
  return new Date(day * 86_400_000).getUTCDay();
}

function nthWeekdayOfMonth(value: string): number | null {
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed)) return null;
  return Math.ceil(new Date(parsed).getUTCDate() / 7);
}

function isLastWeekdayOfMonth(value: string): boolean {
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed)) return false;
  const current = new Date(parsed);
  const daysInMonth = new Date(
    Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return current.getUTCDate() + 7 > daysInMonth;
}

function readConfig(blockout: AvailabilityBlockout): AvailabilityRecurrenceConfig {
  const raw = blockout.recurrenceConfig;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return raw;
}

export function blockoutOccursOn(blockout: AvailabilityBlockout, value: string): boolean {
  if (value < blockout.startDate) return false;

  const config = readConfig(blockout);
  if (blockout.recurrence === "weekly") {
    if (config.until && value > config.until) return false;
    const weekday = weekdayOf(value);
    return weekday !== null && (config.weekdays ?? []).includes(weekday);
  }

  if (blockout.recurrence === "monthlyNthWeekday") {
    if (config.until && value > config.until) return false;
    const weekday = weekdayOf(value);
    if (weekday === null || weekday !== config.weekday) return false;
    const nth = config.nth ?? 1;
    if (nth === -1) return isLastWeekdayOfMonth(value);
    return nthWeekdayOfMonth(value) === nth;
  }

  return value <= blockout.endDate;
}

export function blockoutOccursBetween(
  blockout: AvailabilityBlockout,
  from: string,
  to: string,
): boolean {
  const start = from > blockout.startDate ? from : blockout.startDate;
  if (start > to) return false;
  if (blockout.recurrence === "none") return start <= blockout.endDate;

  const config = readConfig(blockout);
  const end = config.until && config.until < to ? config.until : to;
  if (start > end) return false;

  const startDay = dateToUtcDay(start);
  const endDay = dateToUtcDay(end);
  if (startDay === null || endDay === null) return false;
  for (let day = startDay; day <= endDay; day += 1) {
    const value = new Date(day * 86_400_000).toISOString().slice(0, 10);
    if (blockoutOccursOn(blockout, value)) return true;
  }
  return false;
}

export function unavailableDatesForRange(
  blockouts: AvailabilityBlockout[],
  from: string,
  to: string,
): Set<string> {
  const dates = new Set<string>();
  const startDay = dateToUtcDay(from);
  const endDay = dateToUtcDay(to);
  if (startDay === null || endDay === null) return dates;

  for (let day = startDay; day <= endDay; day += 1) {
    const value = new Date(day * 86_400_000).toISOString().slice(0, 10);
    if (blockouts.some((blockout) => blockoutOccursOn(blockout, value))) dates.add(value);
  }
  return dates;
}

export function weekdayLabel(
  weekday: number,
  locale: string,
  width: "long" | "short" = "long",
): string {
  const formatter = new Intl.DateTimeFormat(locale, { weekday: width });
  const label = formatter.format(new Date(2024, 0, 7 + weekday));
  return label.charAt(0).toUpperCase() + label.slice(1);
}
