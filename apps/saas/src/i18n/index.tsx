// SPDX-License-Identifier: AGPL-3.0-only
import { getPersonalSettings, subscribePersonalSettings } from "@hosanna/auth";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import {
  DEFAULT_LOCALE,
  detectLocale,
  getActiveLocale,
  isLocale,
  LANG_STORAGE_KEY,
  localeFlags,
  localeNames,
  locales,
  persistLocale,
  readClientLocale,
  type Locale,
} from "@/lib/locale";
import { en, type Dict } from "./en";
import { es } from "./es";
import { pt } from "./pt";

export {
  DEFAULT_LOCALE,
  detectLocale,
  getActiveLocale,
  isLocale,
  LANG_STORAGE_KEY,
  localeFlags,
  localeNames,
  locales,
};
export type { Locale };

const dicts: Record<Locale, Dict> = { pt, en, es };

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function getDict(locale?: string): Dict {
  return isLocale(locale) ? dicts[locale] : dicts[getActiveLocale()];
}

export function LocaleProvider({
  children,
  initialLocale = DEFAULT_LOCALE,
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    const next = readClientLocale();
    setLocaleState(next);
    persistLocale(next);
  }, []);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === LANG_STORAGE_KEY && isLocale(event.newValue)) {
        setLocaleState(event.newValue);
      }
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  useEffect(
    () =>
      subscribePersonalSettings(() => {
        const personal = getPersonalSettings().language;
        if (isLocale(personal)) {
          setLocaleState(personal);
          return;
        }
        setLocaleState(readClientLocale());
      }),
    [],
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
    persistLocale(nextLocale);
  }, []);

  return <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>;
}

export function useLang(): Locale {
  const context = useContext(LocaleContext);
  if (!context) throw new Error("useLang must be used within LocaleProvider");
  return context.locale;
}

export function useSetLang(): (locale: Locale) => void {
  const context = useContext(LocaleContext);
  if (!context) throw new Error("useSetLang must be used within LocaleProvider");
  return context.setLocale;
}

export function useT(): Dict {
  return dicts[useLang()];
}

export type { Dict };
