/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export function normalizeWeekStartsOn(weekStartsOn: number): number {
  return Number.isInteger(weekStartsOn) && weekStartsOn >= 0 && weekStartsOn <= 6
    ? weekStartsOn
    : 1;
}

export function rotateWeekdays<T>(weekdays: readonly T[], weekStartsOn: number): T[] {
  const start = normalizeWeekStartsOn(weekStartsOn);
  return [...weekdays.slice(start), ...weekdays.slice(0, start)];
}

export function buildMonthGrid(visibleMonth: Date, weekStartsOn = 1): (Date | null)[] {
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const offset = (firstOfMonth.getDay() - normalizeWeekStartsOn(weekStartsOn) + 7) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (Date | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
