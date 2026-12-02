// SPDX-License-Identifier: AGPL-3.0-only
import {
  DEFAULT_LANGUAGE,
  localeToLanguage,
  resolveString,
  sharedMessages,
  type Interpolation,
  type Language,
} from "@hosanna/i18n";

export function detectUiLanguage(explicit?: Language): Language {
  if (explicit) return explicit;
  if (typeof document !== "undefined") {
    return localeToLanguage(document.documentElement.lang) ?? DEFAULT_LANGUAGE;
  }
  return DEFAULT_LANGUAGE;
}

export function sharedUiT(language?: Language) {
  const lang = detectUiLanguage(language);
  const dict = sharedMessages[lang] ?? sharedMessages[DEFAULT_LANGUAGE];
  const fallback = sharedMessages[DEFAULT_LANGUAGE];
  return (key: string, vars?: Interpolation): string =>
    resolveString(dict, key, vars) ?? resolveString(fallback, key, vars) ?? key;
}

export function sharedUiTc(language?: Language) {
  const t = sharedUiT(language);
  return (key: string, count: number, vars?: Interpolation): string => {
    const form = count === 1 ? "one" : "other";
    return t(`${key}.${form}`, { ...vars, count });
  };
}

export type { Language, Interpolation };
