// SPDX-License-Identifier: AGPL-3.0-only
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Services are scheduled by calendar date, not by instant. The wire format is
 * the same `yyyy-mm-dd` string used by agenda events so no timezone can shift
 * the day.
 */
export function toServiceDateKey(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

export function parseServiceDate(value: Date | string): Date {
  const key = toServiceDateKey(value);
  if (!DATE_KEY.test(key)) throw new Error(`Invalid service date: ${String(value)}`);

  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Invalid service date: ${String(value)}`);
  }
  return date;
}
