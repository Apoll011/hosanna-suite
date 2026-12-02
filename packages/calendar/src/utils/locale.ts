import { sharedUiT, sharedUiTc, type Language } from "@hosanna/ui";
import { addDays, format, startOfWeek } from "date-fns";
import { enUS, es, pt } from "date-fns/locale";
import type { Day, Locale } from "date-fns";

function calendarLanguage(localeTag?: string): Language | undefined {
  const language = localeTag?.toLowerCase().split(/[-_]/)[0];
  return language === "pt" || language === "en" || language === "es" ? language : undefined;
}

export function calendarT(localeTag?: string) {
  return sharedUiT(calendarLanguage(localeTag));
}

export function calendarTc(localeTag?: string) {
  return sharedUiTc(calendarLanguage(localeTag));
}

export function calendarDateLocale(localeTag?: string): Locale {
  const language = localeTag?.toLowerCase().split(/[-_]/)[0];
  if (language === "pt") return pt;
  if (language === "es") return es;
  return enUS;
}

export function calendarWeekStartsOn(localeTag?: string): Day {
  return calendarDateLocale(localeTag).options?.weekStartsOn ?? 0;
}

export function resolveWeekStartsOn(localeTag?: string, weekStartsOn?: number): Day {
  return typeof weekStartsOn === "number" &&
    Number.isInteger(weekStartsOn) &&
    weekStartsOn >= 0 &&
    weekStartsOn <= 6
    ? (weekStartsOn as Day)
    : calendarWeekStartsOn(localeTag);
}

const WEEKDAY_SAMPLE = new Date(2026, 0, 4);

export function calendarWeekdayNames(
  localeTag?: string,
  width: "short" | "narrow" = "short",
  weekStartsOn?: number,
): string[] {
  const locale = calendarDateLocale(localeTag);
  const weekStart = startOfWeek(WEEKDAY_SAMPLE, {
    locale,
    weekStartsOn: resolveWeekStartsOn(localeTag, weekStartsOn),
  });
  const pattern = width === "short" ? "EEE" : "EEEEEE";
  return Array.from({ length: 7 }, (_, index) => {
    const label = format(addDays(weekStart, index), pattern, { locale });
    return label.charAt(0).toUpperCase() + label.slice(1);
  });
}

export function calendarWeekDays(date: Date, localeTag?: string, weekStartsOn?: number): Date[] {
  const locale = calendarDateLocale(localeTag);
  const weekStart = startOfWeek(date, {
    locale,
    weekStartsOn: resolveWeekStartsOn(localeTag, weekStartsOn),
  });
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}
