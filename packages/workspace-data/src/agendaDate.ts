// SPDX-License-Identifier: AGPL-3.0-only
import type { Interpolation } from "@hosanna/i18n";

export type AgendaTranslateFn = (key: string, vars?: Interpolation) => string;

const WEEKDAY_KEYS = [
  "agenda.weekdaysFull.sunday",
  "agenda.weekdaysFull.monday",
  "agenda.weekdaysFull.tuesday",
  "agenda.weekdaysFull.wednesday",
  "agenda.weekdaysFull.thursday",
  "agenda.weekdaysFull.friday",
  "agenda.weekdaysFull.saturday",
] as const;

const MONTH_KEYS = [
  "agenda.months.january",
  "agenda.months.february",
  "agenda.months.march",
  "agenda.months.april",
  "agenda.months.may",
  "agenda.months.june",
  "agenda.months.july",
  "agenda.months.august",
  "agenda.months.september",
  "agenda.months.october",
  "agenda.months.november",
  "agenda.months.december",
] as const;

export function formatLongDate(iso: string, t: AgendaTranslateFn): string {
  const [y, m, d] = (iso || "").split("T")[0].split("-").map(Number);
  if (!y || !m || !d) return iso || "";
  const date = new Date(y, m - 1, d);
  return t("agenda.dateLong", {
    weekday: t(WEEKDAY_KEYS[date.getDay()]),
    day: d,
    month: t(MONTH_KEYS[m - 1]),
    year: y,
  });
}

export function formatShortDate(iso: string, t: AgendaTranslateFn): string {
  const [y, m, d] = (iso || "").split("T")[0].split("-").map(Number);
  if (!y || !m || !d) return iso || "";
  return t("agenda.dateShort", {
    day: String(d).padStart(2, "0"),
    month: String(m).padStart(2, "0"),
    year: y,
  });
}
