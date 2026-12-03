// SPDX-License-Identifier: AGPL-3.0-only

import { useCallback, useEffect, useState } from "react";
import {
  FALLBACK_TRANSLATIONS,
  PRETTY_BOOK_NAMES,
  extractVerseText,
  fetchWithTimeout,
  parsePassageInput,
  sortTranslations,
  type BibleTranslation,
} from "./bibleLookup";

export interface ScripturePassage {
  label: string;
  text: string;
}

export type ScriptureLookupError = "invalid" | "notFound" | "network";

export interface ScriptureLookup {
  translations: BibleTranslation[];
  translation: string;
  setTranslation: (translation: string) => void;
  isLoadingTranslations: boolean;
  isSearching: boolean;
  error: ScriptureLookupError | null;
  result: ScripturePassage | null;
  search: (input: string) => Promise<ScripturePassage | null>;
  reset: () => void;
}

let cachedTranslations: BibleTranslation[] | null = null;

function parseTranslations(payload: unknown): BibleTranslation[] {
  if (!Array.isArray(payload)) return [];
  const translations: BibleTranslation[] = [];
  for (const entry of payload) {
    if (!entry || typeof entry !== "object") continue;
    const { short_name: shortName, full_name: fullName } = entry as Record<string, unknown>;
    if (typeof shortName !== "string" || typeof fullName !== "string") continue;
    translations.push({ short_name: shortName, full_name: fullName });
  }
  return sortTranslations(translations);
}

export function useScriptureLookup(defaultTranslation = "ARA"): ScriptureLookup {
  const [translations, setTranslations] = useState<BibleTranslation[]>(
    () => cachedTranslations ?? FALLBACK_TRANSLATIONS,
  );
  const [translation, setTranslation] = useState(defaultTranslation);
  const [isLoadingTranslations, setIsLoadingTranslations] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<ScriptureLookupError | null>(null);
  const [result, setResult] = useState<ScripturePassage | null>(null);

  useEffect(() => {
    if (cachedTranslations) return;
    let cancelled = false;

    (async () => {
      setIsLoadingTranslations(true);
      try {
        const response = await fetchWithTimeout(
          "https://bolls.life/static/bolls/app/views/languages.json",
        );
        if (response.ok) {
          const sorted = parseTranslations(await response.json());
          if (sorted.length > 0) {
            cachedTranslations = sorted;
            if (!cancelled) setTranslations(sorted);
          }
        }
      } catch {
        // Keep the fallback translation list when the catalogue is unreachable.
      } finally {
        if (!cancelled) setIsLoadingTranslations(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const search = useCallback(
    async (input: string): Promise<ScripturePassage | null> => {
      const parsed = parsePassageInput(input);
      if (!parsed) {
        setError("invalid");
        setResult(null);
        return null;
      }

      setIsSearching(true);
      setError(null);

      try {
        const response = await fetchWithTimeout(
          `https://bolls.life/get-text/${translation}/${parsed.bookId}/${parsed.chapter}/`,
        );
        if (!response.ok) {
          setError("notFound");
          setResult(null);
          return null;
        }

        const data = await response.json();
        if (!Array.isArray(data) || data.length === 0) {
          setError("notFound");
          setResult(null);
          return null;
        }

        const text = extractVerseText(data, parsed.startVerse, parsed.endVerse);
        if (!text.trim()) {
          setError("notFound");
          setResult(null);
          return null;
        }

        const bookName = PRETTY_BOOK_NAMES[parsed.bookId];
        let label = `${bookName} ${parsed.chapter}`;
        if (parsed.startVerse !== undefined) {
          label += `:${parsed.startVerse}`;
          if (parsed.endVerse !== undefined && parsed.endVerse !== parsed.startVerse) {
            label += `-${parsed.endVerse}`;
          }
        }

        const passage: ScripturePassage = { label: `${label} (${translation})`, text };
        setResult(passage);
        return passage;
      } catch {
        setError("network");
        setResult(null);
        return null;
      } finally {
        setIsSearching(false);
      }
    },
    [translation],
  );

  const reset = useCallback(() => {
    setError(null);
    setResult(null);
  }, []);

  return {
    translations,
    translation,
    setTranslation,
    isLoadingTranslations,
    isSearching,
    error,
    result,
    search,
    reset,
  };
}
