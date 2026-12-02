/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { updatePersonalSettingsSafe } from "@hosanna/auth";
import type {
  Interpolation,
  PersonalLanguage,
  TranslationKeyOf,
  TranslationPluralKeyOf,
} from "@hosanna/i18n";
import { createI18n } from "@hosanna/i18n/react";
import { useCallback, useMemo } from "react";

import { useAuth } from "@/src/contexts/AuthContext";
import { usePersonalSettings } from "@/src/hooks/usePersonalSettings";
import { authClient } from "@/src/lib/authClient";
import { track } from "@/src/lib/posthog";
import { en, es, pt } from "./locales";

const MESSAGES = { pt, en, es };

export type TranslationKey = TranslationKeyOf<typeof pt>;
export type TranslationPluralKey = TranslationPluralKeyOf<typeof pt>;
export type TranslateFn = (key: TranslationKey, vars?: Interpolation) => string;

function useI18nHost() {
  const { organization } = useAuth();
  const { settings } = usePersonalSettings();

  const setPersonalLanguage = useCallback((language: PersonalLanguage) => {
    track("language_changed", { language });
    void updatePersonalSettingsSafe(
      { language },
      {
        readRemoteMetadata: async () => {
          const session = await authClient.getSession();
          return (session.data?.user as { metadata?: unknown } | undefined)?.metadata;
        },
      },
    );
  }, []);

  return useMemo(
    () => ({
      personalLanguage: settings.language ?? "auto",
      orgLocale: organization?.metadata?.settings?.general?.locale,
      setPersonalLanguage,
    }),
    [organization, setPersonalLanguage, settings.language],
  );
}

export const { I18nProvider, useI18n } = createI18n(MESSAGES, useI18nHost);

export type { Interpolation as I18nInterpolation };
