// SPDX-License-Identifier: AGPL-3.0-only
import { DEFAULT_PERSONAL_SETTINGS, type PersonalLanguage } from "@hosanna/auth";
import { resolveLanguage, type Language } from "@hosanna/i18n";

export type UiLanguageInputs = {
  /** False for the server render and the client hydration render. */
  hydrated: boolean;
  personalLanguage: PersonalLanguage;
  orgLocale?: string | null;
  browserLocales?: readonly string[] | string | null;
};

/**
 * Keep the server render and the client hydration render on the same default
 * language; personal/org/browser preferences apply after hydration.
 */
export function resolveUiLanguage({
  hydrated,
  personalLanguage,
  orgLocale = null,
  browserLocales = null,
}: UiLanguageInputs): Language {
  if (!hydrated) return resolveLanguage(DEFAULT_PERSONAL_SETTINGS.language, null, null);
  return resolveLanguage(personalLanguage, orgLocale, browserLocales);
}
