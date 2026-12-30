// SPDX-License-Identifier: AGPL-3.0-only
import { getPersonalSettings, updatePersonalSetting } from "@hosanna/auth";
import { DEFAULT_LANGUAGE, LANGUAGES, resolveLanguage, type Language } from "@hosanna/i18n";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie, getRequestHeader } from "@tanstack/react-start/server";

export type Locale = Language;
export const locales = ["pt", "en", "es"] as const satisfies readonly Locale[];
export const DEFAULT_LOCALE: Locale = DEFAULT_LANGUAGE;
export const LANG_STORAGE_KEY = "hosanna_lang";
export const LANG_COOKIE_NAME = "hosanna_lang";
export const LANG_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
export const LANG_BOOT_GLOBAL = "__HOSANNA_LOCALE__";

export const localeNames = Object.fromEntries(
  LANGUAGES.map((language) => [language.code, language.nativeLabel]),
) as Record<Locale, string>;

export const localeFlags = Object.fromEntries(
  LANGUAGES.map((language) => [language.code, language.flag]),
) as Record<Locale, string>;

export function isLocale(value: string | null | undefined): value is Locale {
  return typeof value === "string" && locales.some((locale) => locale === value);
}

export function detectLocale(stored: string | null, preferences: readonly string[]): Locale {
  if (isLocale(stored)) return stored;
  return resolveLanguage("auto", null, preferences);
}

export function parseAcceptLanguage(header: string | null | undefined): string[] {
  if (!header) return [];
  return header
    .split(",")
    .map((part, index) => {
      const [rawTag = "", ...params] = part.trim().split(";");
      let quality = 1;
      for (const param of params) {
        const match = /^\s*q=([0-9.]+)\s*$/i.exec(param);
        if (match) quality = Number(match[1]);
      }
      return { tag: rawTag.trim().toLowerCase(), quality, index };
    })
    .filter((entry) => entry.tag.length > 0 && Number.isFinite(entry.quality) && entry.quality > 0)
    .toSorted((a, b) => b.quality - a.quality || a.index - b.index)
    .map((entry) => entry.tag);
}

export function readLocaleCookie(): Locale | null {
  if (typeof document === "undefined") return null;
  try {
    const cookies = document.cookie ? document.cookie.split("; ") : [];
    for (const cookie of cookies) {
      const separator = cookie.indexOf("=");
      if (separator === -1) continue;
      const name = cookie.slice(0, separator).trim();
      if (name !== LANG_COOKIE_NAME) continue;
      const value = decodeURIComponent(cookie.slice(separator + 1));
      return isLocale(value) ? value : null;
    }
  } catch {
    return null;
  }
  return null;
}

function cookieDomain(): string {
  if (typeof location === "undefined") return "";
  const host = location.hostname;
  if (host === "hosanna.live" || host.endsWith(".hosanna.live")) return "; Domain=.hosanna.live";
  return "";
}

export function writeLocaleCookie(locale: Locale): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${LANG_COOKIE_NAME}=${locale}; Path=/; Max-Age=${LANG_COOKIE_MAX_AGE}; SameSite=Lax${cookieDomain()}`;
  } catch {
    /* cookie blocked */
  }
}

export function persistLocale(locale: Locale): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, locale);
  } catch {
    /* storage blocked */
  }
  writeLocaleCookie(locale);
  if (getPersonalSettings().language !== locale) {
    updatePersonalSetting("language", locale);
  }
}

export function readClientLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  try {
    const personal = getPersonalSettings().language;
    if (isLocale(personal)) return personal;
  } catch {
    /* storage blocked */
  }
  try {
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    /* storage blocked */
  }
  const cookie = readLocaleCookie();
  if (cookie) return cookie;
  try {
    const preferences = navigator.languages?.length ? navigator.languages : [navigator.language];
    return resolveLanguage("auto", null, preferences);
  } catch {
    return DEFAULT_LOCALE;
  }
}

const readServerLocale = createIsomorphicFn()
  .server((): Locale | undefined => {
    try {
      const cookie = getCookie(LANG_COOKIE_NAME);
      if (isLocale(cookie)) return cookie;
      return detectLocale(null, parseAcceptLanguage(getRequestHeader("accept-language")));
    } catch {
      return undefined;
    }
  })
  .client((): Locale | undefined => undefined);

export function getActiveLocale(): Locale {
  const serverLocale = readServerLocale();
  if (serverLocale) return serverLocale;
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  return readClientLocale();
}
