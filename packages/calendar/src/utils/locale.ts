import { sharedUiT, type Language } from "@hosanna/ui";
import { addDays, format, startOfWeek } from "date-fns";
import { enUS, es, pt } from "date-fns/locale";
import type { Locale } from "date-fns";

export function calendarT(localeTag?: string) {
  const language = localeTag?.toLowerCase().split(/[-_]/)[0];
  const supportedLanguage: Language | undefined =
    language === "pt" || language === "en" || language === "es" ? language : undefined;
  return sharedUiT(supportedLanguage);
}

export function calendarDateLocale(localeTag?: string): Locale {
  const language = localeTag?.toLowerCase().split(/[-_]/)[0];
  if (language === "pt") return pt;
  if (language === "es") return es;
  return enUS;
}

export function calendarWeekStartsOn(localeTag?: string): number {
  return calendarDateLocale(localeTag).options?.weekStartsOn ?? 0;
}

const WEEKDAY_SAMPLE = new Date(2026, 0, 4);

export function calendarWeekdayNames(
  localeTag?: string,
  width: "short" | "narrow" = "short",
): string[] {
  const locale = calendarDateLocale(localeTag);
  const weekStart = startOfWeek(WEEKDAY_SAMPLE, { locale });
  const pattern = width === "short" ? "EEE" : "EEEEEE";
  return Array.from({ length: 7 }, (_, index) => {
    const label = format(addDays(weekStart, index), pattern, { locale });
    return label.charAt(0).toUpperCase() + label.slice(1);
  });
}

export function calendarWeekDays(date: Date, localeTag?: string): Date[] {
  const locale = calendarDateLocale(localeTag);
  const weekStart = startOfWeek(date, { locale });
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}
