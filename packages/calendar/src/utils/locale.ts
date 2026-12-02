import { enUS, es, pt } from "date-fns/locale";
import type { Locale } from "date-fns";

export function calendarDateLocale(localeTag?: string): Locale {
  const language = localeTag?.toLowerCase().split(/[-_]/)[0];
  if (language === "pt") return pt;
  if (language === "es") return es;
  return enUS;
}
