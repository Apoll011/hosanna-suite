/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_LOCALE,
  resolveLanguage,
  resolveString,
  type Interpolation,
  type Language,
  type MessageDict,
  type PersonalLanguage,
  type TranslationKeyOf,
  type TranslationPluralKeyOf,
} from "./index";

export interface I18nHostState {
  personalLanguage: PersonalLanguage;
  orgLocale?: string | null;
  setPersonalLanguage: (language: PersonalLanguage) => void;
  onLanguageResolved?: (language: Language) => void;
}

export interface I18nContextValue<Dict extends MessageDict> {
  language: Language;
  personalLanguage: PersonalLanguage;
  locale: string;
  setPersonalLanguage: (language: PersonalLanguage) => void;
  t: (key: TranslationKeyOf<Dict>, vars?: Interpolation) => string;
  tc: (key: TranslationPluralKeyOf<Dict>, count: number, vars?: Interpolation) => string;
}

export function createI18n<Dict extends MessageDict>(
  messages: Record<Language, Dict>,
  useHost: () => I18nHostState,
) {
  type TranslationKey = TranslationKeyOf<Dict>;
  type TranslationPluralKey = TranslationPluralKeyOf<Dict>;
  type ContextValue = I18nContextValue<Dict>;

  const I18nContext = createContext<ContextValue | null>(null);

  function I18nProvider({ children }: { children: ReactNode }) {
    const { personalLanguage, orgLocale, setPersonalLanguage, onLanguageResolved } = useHost();

    const language = useMemo<Language>(() => {
      const browser =
        typeof navigator !== "undefined" ? (navigator.languages ?? navigator.language) : undefined;
      return resolveLanguage(personalLanguage, orgLocale, browser);
    }, [personalLanguage, orgLocale]);

    const t = useCallback(
      (key: TranslationKey, vars?: Interpolation): string => {
        const direct = resolveString(messages[language], key, vars);
        if (direct !== undefined) return direct;

        if (language !== DEFAULT_LANGUAGE) {
          const fallback = resolveString(messages[DEFAULT_LANGUAGE], key, vars);
          if (fallback !== undefined) return fallback;
        }

        return key;
      },
      [language],
    );

    const tc = useCallback(
      (key: TranslationPluralKey, count: number, vars?: Interpolation): string => {
        const form = count === 1 ? "one" : "other";
        return t(`${key}.${form}` as TranslationKey, { ...vars, count });
      },
      [t],
    );

    useEffect(() => {
      document.documentElement.lang = language;
      onLanguageResolved?.(language);
    }, [language, onLanguageResolved]);

    const value = useMemo<ContextValue>(
      () => ({
        language,
        personalLanguage,
        locale: LANGUAGE_LOCALE[language],
        setPersonalLanguage,
        t,
        tc,
      }),
      [language, personalLanguage, setPersonalLanguage, t, tc],
    );

    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
  }

  function useI18n(): ContextValue {
    const context = useContext(I18nContext);
    if (!context) {
      throw new Error("useI18n must be used within an I18nProvider");
    }
    return context;
  }

  return {
    I18nProvider,
    useI18n,
  };
}
