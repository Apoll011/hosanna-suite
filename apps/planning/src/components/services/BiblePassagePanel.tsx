/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useAuth } from "@/src/contexts/AuthContext";
import { useI18n, type TranslateFn } from "@/src/lib/i18n";
import { usePlanningSettings } from "@/src/lib/planningSettings";
import { track } from "@/src/lib/posthog";
import {
  BibleClientError,
  getBibleChapter,
  listBibleBooks,
  listBibleVersions,
  type BibleClientErrorCode,
} from "@/src/lib/bible/plvictorClient";
import { buildBibleCatalog, getBookSuggestions } from "@/src/lib/bible/bookCatalog";
import {
  buildPassageContent,
  chapterKey,
  formatPassageLabel,
  formatVersionCode,
  formatVersionLabel,
  resolveReferenceVerses,
  splitSelectionRuns,
  uniqueChapters,
} from "@/src/lib/bible/passageModel";
import {
  formatBibleReference,
  parseBibleQuery,
  type BibleParseError,
} from "@/src/lib/bible/referenceParser";
import type {
  BibleBook,
  BibleChapter,
  BibleVerse,
  BibleVersion,
  ParsedBibleQuery,
  ParsedBibleReference,
} from "@/src/lib/bible/types";
import { localeToLanguage } from "@hosanna/i18n";
import { Button, Input, Spinner, SpringDropdown } from "@hosanna/ui";
import type { SpringDropdownOption } from "@hosanna/ui";
import { AlertTriangle, BookOpen, Check, Loader2, RotateCcw, Search, X } from "lucide-react";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";

type SectionError =
  | { kind: "client"; code: BibleClientErrorCode }
  | { kind: "missing_verses"; referenceLabel: string; missingVerses: number[] };

interface PassageSection {
  id: string;
  reference: ParsedBibleReference;
  referenceLabel: string;
  verses: BibleVerse[];
  totalChapterVerses: number;
  selected: number[];
  error: SectionError | null;
}

interface SelectedPassageRun {
  id: string;
  sectionId: string;
  book: string;
  chapter: number;
  verses: number[];
  wholeChapter: boolean;
  label: string;
}

export interface BiblePassagePanelProps {
  initialReference?: string;
  canEdit?: boolean;
  onApply: (passage: { passage: string; content: string }) => void;
}

function describeClientError(code: BibleClientErrorCode, t: TranslateFn): string {
  switch (code) {
    case "aborted":
      return t("bible.errorAborted");
    case "timeout":
      return t("bible.errorTimeout");
    case "network":
      return t("bible.errorNetwork");
    case "not_found":
      return t("bible.errorNotFound");
    case "unavailable":
      return t("bible.errorUnavailable");
    case "unauthorized":
      return t("bible.errorUnauthorized");
    case "invalid_response":
      return t("bible.errorInvalidResponse");
    case "not_configured":
      return t("bible.errorNotConfigured");
    default:
      return t("bible.errorGeneric");
  }
}

function describeParseError(error: BibleParseError, t: TranslateFn): string {
  switch (error.code) {
    case "unknown_book":
      return t("bible.errorUnknownBook", { book: String(error.details?.book ?? "") });
    case "invalid_chapter":
      return t("bible.errorChapterOutOfRange", {
        book: String(error.details?.book ?? ""),
        chapters: Number(error.details?.chapters ?? 0),
      });
    case "invalid_verse":
      return t("bible.errorVerseInvalid");
    case "invalid_range":
      return t("bible.errorRangeInvalid");
    case "empty":
    case "invalid_syntax":
    default:
      return t("bible.errorInvalidReference");
  }
}

function describeSectionError(error: SectionError, referenceLabel: string, t: TranslateFn): string {
  if (error.kind === "missing_verses") {
    return t("bible.verseNotFound", {
      verse: error.missingVerses.join(", "),
      reference: error.referenceLabel,
    });
  }
  return `${t("bible.partialError", { reference: referenceLabel })} ${describeClientError(error.code, t)}`;
}

function buildSelectedRuns(sections: readonly PassageSection[]): SelectedPassageRun[] {
  const runs: SelectedPassageRun[] = [];
  for (const section of sections) {
    if (section.error || section.verses.length === 0 || section.selected.length === 0) continue;
    const available = new Set(section.verses.map((verse) => verse.verse));
    const selected = section.selected.filter((verse) => available.has(verse));
    if (selected.length === 0) continue;
    const wholeChapter =
      section.totalChapterVerses > 0 && selected.length === section.totalChapterVerses;
    if (wholeChapter) {
      runs.push({
        id: `${section.id}:whole`,
        sectionId: section.id,
        book: section.reference.book,
        chapter: section.reference.chapter,
        verses: selected,
        wholeChapter: true,
        label: formatBibleReference({
          book: section.reference.book,
          chapter: section.reference.chapter,
          verses: null,
        }),
      });
      continue;
    }
    for (const run of splitSelectionRuns(selected)) {
      runs.push({
        id: `${section.id}:${run[0]}-${run[run.length - 1]}`,
        sectionId: section.id,
        book: section.reference.book,
        chapter: section.reference.chapter,
        verses: run,
        wholeChapter: false,
        label: formatBibleReference({
          book: section.reference.book,
          chapter: section.reference.chapter,
          verses: run,
        }),
      });
    }
  }
  return runs;
}

export const BiblePassagePanel: React.FC<BiblePassagePanelProps> = ({
  onApply,
  initialReference = "",
  canEdit = true,
}) => {
  const { t, language } = useI18n();
  const { organization } = useAuth();
  const { settings, updateSetting } = usePlanningSettings();
  const orgLocale =
    organization?.metadata?.settings?.general?.locale ??
    (typeof organization?.metadata?.locale === "string" ? organization.metadata.locale : null);
  const versionLanguage = localeToLanguage(orgLocale) ?? language;
  const referenceInputId = useId();

  const [translations, setTranslations] = useState<BibleVersion[]>([]);
  const [translationsLoaded, setTranslationsLoaded] = useState(false);
  const [translationsError, setTranslationsError] = useState<BibleClientErrorCode | null>(null);
  const [versionsReloadKey, setVersionsReloadKey] = useState(0);
  const [selectedTranslation, setSelectedTranslation] = useState(
    settings.bibleTranslation || "ara",
  );

  const [books, setBooks] = useState<BibleBook[]>([]);
  const [booksLoadedFor, setBooksLoadedFor] = useState<string | null>(null);
  const [booksError, setBooksError] = useState<{
    translation: string;
    code: BibleClientErrorCode;
  } | null>(null);
  const [booksReloadKey, setBooksReloadKey] = useState(0);

  const [referenceInput, setReferenceInput] = useState(initialReference);
  const [parseError, setParseError] = useState<BibleParseError | null>(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const [submittedQuery, setSubmittedQuery] = useState<ParsedBibleQuery | null>(null);
  const [sections, setSections] = useState<PassageSection[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [passageError, setPassageError] = useState<BibleClientErrorCode | null>(null);

  const requestSeqRef = useRef(0);
  const fetchAbortRef = useRef<AbortController | null>(null);

  const selectedVersion = useMemo(
    () => translations.find((version) => version.code === selectedTranslation),
    [translations, selectedTranslation],
  );
  const fallbackVersion = useMemo(
    () => translations.find((version) => version.code === "ara") ?? translations[0],
    [translations],
  );
  const activeVersion = selectedVersion ?? (translationsLoaded ? fallbackVersion : undefined);
  const activeTranslation = activeVersion?.code ?? selectedTranslation;
  const activeTranslationCode = activeVersion?.code ?? null;
  const translationsLoading = !translationsLoaded;
  const activeBooksError =
    booksError && booksError.translation === activeTranslation ? booksError.code : null;
  const booksReady =
    activeVersion !== undefined &&
    booksLoadedFor === activeTranslation &&
    activeBooksError === null;
  const booksLoading =
    translationsLoaded && activeVersion !== undefined && !booksReady && activeBooksError === null;
  const availableBooks = booksReady ? books : [];

  const catalog = useMemo(() => buildBibleCatalog(availableBooks), [availableBooks]);
  const suggestions = useMemo(
    () => (suggestionsOpen ? getBookSuggestions(referenceInput, catalog) : []),
    [catalog, referenceInput, suggestionsOpen],
  );

  const selectedVersionLabel = activeVersion
    ? formatVersionLabel(activeVersion)
    : formatVersionCode(activeTranslation);

  const translationOptions = useMemo<SpringDropdownOption<string>[]>(
    () =>
      translations.map((translation) => ({
        id: translation.code,
        label: formatVersionLabel(translation),
      })),
    [translations],
  );

  const selectedItems = useMemo(() => buildSelectedRuns(sections), [sections]);

  useEffect(
    () => () => {
      requestSeqRef.current += 1;
      fetchAbortRef.current?.abort();
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    listBibleVersions({ signal: controller.signal, language: versionLanguage })
      .then((versions) => {
        if (cancelled) return;
        setTranslations(versions);
        setTranslationsLoaded(true);
        setTranslationsError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof BibleClientError && error.code === "aborted") return;
        setTranslations([]);
        setTranslationsLoaded(true);
        setTranslationsError(error instanceof BibleClientError ? error.code : "unknown");
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [versionsReloadKey, versionLanguage]);

  useEffect(() => {
    if (!translationsLoaded || !activeTranslationCode) return;
    const controller = new AbortController();
    let cancelled = false;

    listBibleBooks(activeTranslationCode, { signal: controller.signal })
      .then((data) => {
        if (cancelled) return;
        setBooks(data.books);
        setBooksLoadedFor(activeTranslationCode);
        setBooksError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof BibleClientError && error.code === "aborted") return;
        setBooks([]);
        setBooksLoadedFor(activeTranslationCode);
        setBooksError({
          translation: activeTranslationCode,
          code: error instanceof BibleClientError ? error.code : "unknown",
        });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [translationsLoaded, activeTranslationCode, booksReloadKey]);

  const runSearch = async (
    query: ParsedBibleQuery,
    translation: string,
    selectedSnapshot?: Record<string, number[]>,
  ) => {
    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;
    setIsFetching(true);
    setPassageError(null);
    const preserveSelection = selectedSnapshot !== undefined;
    const snapshot = selectedSnapshot ?? {};

    try {
      const chapters = uniqueChapters(query.references);
      const results = await Promise.allSettled(
        chapters.map((chapter) =>
          getBibleChapter(chapter.book, chapter.chapter, translation, {
            signal: controller.signal,
          }).then((data) => ({ key: chapterKey(chapter.book, chapter.chapter), data })),
        ),
      );
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;

      const chapterMap = new Map<string, BibleChapter>();
      const chapterErrors = new Map<string, BibleClientErrorCode>();
      results.forEach((result, index) => {
        const chapter = chapters[index];
        if (!chapter) return;
        const key = chapterKey(chapter.book, chapter.chapter);
        if (result.status === "fulfilled") {
          chapterMap.set(key, result.value.data);
        } else {
          const reason = result.reason;
          if (reason instanceof BibleClientError && reason.code === "aborted") return;
          chapterErrors.set(key, reason instanceof BibleClientError ? reason.code : "unknown");
        }
      });

      const nextSections: PassageSection[] = [];

      query.references.forEach((reference, index) => {
        const id = `${index}:${reference.book}:${reference.chapter}`;
        const key = chapterKey(reference.book, reference.chapter);
        const chapter = chapterMap.get(key);
        const referenceLabel = formatBibleReference(reference);

        if (!chapter) {
          nextSections.push({
            id,
            reference,
            referenceLabel,
            verses: [],
            totalChapterVerses: 0,
            selected: [],
            error: { kind: "client", code: chapterErrors.get(key) ?? "unknown" },
          });
          return;
        }

        const resolved = resolveReferenceVerses(reference, chapter);
        if ("missingVerses" in resolved) {
          nextSections.push({
            id,
            reference,
            referenceLabel,
            verses: [],
            totalChapterVerses: chapter.verses.length,
            selected: [],
            error: {
              kind: "missing_verses",
              referenceLabel,
              missingVerses: resolved.missingVerses,
            },
          });
          return;
        }

        const availableNumbers = new Set(resolved.verses.map((verse) => verse.verse));
        const previous = snapshot[id];
        const selected =
          preserveSelection && previous
            ? previous.filter((verse) => availableNumbers.has(verse)).sort((a, b) => a - b)
            : resolved.verses.map((verse) => verse.verse);
        nextSections.push({
          id,
          reference,
          referenceLabel,
          verses: resolved.verses,
          totalChapterVerses: chapter.verses.length,
          selected,
          error: null,
        });
      });

      setSections(nextSections);
    } catch (error) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setSections([]);
      setPassageError(error instanceof BibleClientError ? error.code : "unknown");
    } finally {
      if (seq === requestSeqRef.current) setIsFetching(false);
    }
  };

  const handleSubmit = () => {
    if (availableBooks.length === 0) return;
    const parsed = parseBibleQuery(referenceInput, availableBooks);
    if ("error" in parsed) {
      setParseError(parsed.error);
      setSubmittedQuery(null);
      setSections([]);
      setPassageError(null);
      return;
    }
    setParseError(null);
    setSuggestionsOpen(false);
    setSubmittedQuery(parsed.query);
    setSections([]);
    void runSearch(parsed.query, activeTranslation);
  };

  const handleTranslationChange = (code: string) => {
    if (code !== activeTranslation) {
      track("planning_preference_changed", { setting: "bible_translation", value: code });
    }
    if (code === activeTranslation) {
      if (code !== selectedTranslation) {
        setSelectedTranslation(code);
        updateSetting("bibleTranslation", code);
      }
      return;
    }
    setSelectedTranslation(code);
    updateSetting("bibleTranslation", code);
    setBooksLoadedFor(null);
    setBooksError(null);
    if (submittedQuery) {
      const selectionSnapshot: Record<string, number[]> = {};
      for (const section of sections) {
        if (!section.error) selectionSnapshot[section.id] = section.selected;
      }
      setSections([]);
      void runSearch(submittedQuery, code, selectionSnapshot);
    }
  };

  const updateSectionSelection = (sectionId: string, updater: (selected: number[]) => number[]) => {
    setSections((current) =>
      current.map((section) => {
        if (section.id !== sectionId) return section;
        return { ...section, selected: updater(section.selected) };
      }),
    );
  };

  const toggleVerse = (sectionId: string, verse: number) => {
    updateSectionSelection(sectionId, (selected) =>
      selected.includes(verse)
        ? selected.filter((entry) => entry !== verse)
        : [...selected, verse].sort((a, b) => a - b),
    );
  };

  const selectAllSection = (section: PassageSection) => {
    updateSectionSelection(section.id, () => section.verses.map((verse) => verse.verse));
  };

  const clearSection = (sectionId: string) => {
    updateSectionSelection(sectionId, () => []);
  };

  const removeSelectedRun = (item: SelectedPassageRun) => {
    updateSectionSelection(item.sectionId, (selected) =>
      selected.filter((verse) => !item.verses.includes(verse)),
    );
  };

  const handleApply = () => {
    if (selectedItems.length === 0 || !canEdit) return;
    const sectionById = new Map(sections.map((section) => [section.id, section]));
    const labels = selectedItems.map((item) => ({
      book: item.book,
      chapter: item.chapter,
      verses: item.wholeChapter ? null : item.verses,
    }));
    const contentItems = selectedItems.map((item) => {
      const section = sectionById.get(item.sectionId);
      if (!section) return { verses: [] };
      const verseSet = new Set(item.verses);
      const verses = section.verses
        .filter((verse) => verseSet.has(verse.verse))
        .sort((a, b) => a.verse - b.verse);
      return { verses };
    });
    onApply({
      passage: formatPassageLabel(labels, activeTranslation),
      content: buildPassageContent(contentItems),
    });
  };

  const chooseSuggestion = (book: BibleBook) => {
    setReferenceInput(`${book.name} `);
    setParseError(null);
    setSuggestionsOpen(false);
    setActiveSuggestion(0);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && suggestions.length > 0) {
      event.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestion((current) => (current + 1) % suggestions.length);
      return;
    }
    if (event.key === "ArrowUp" && suggestions.length > 0) {
      event.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestion((current) => (current - 1 + suggestions.length) % suggestions.length);
      return;
    }
    if (event.key === "Escape") {
      setSuggestionsOpen(false);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (suggestionsOpen && suggestions[activeSuggestion]) {
        chooseSuggestion(suggestions[activeSuggestion]);
        return;
      }
      handleSubmit();
    }
  };

  const handleInputChange = (value: string) => {
    setReferenceInput(value);
    setParseError(null);
    setActiveSuggestion(0);
    setSuggestionsOpen(Boolean(value.trim()));
  };

  const selectedPassages = (
    <div className="flex flex-col gap-3 border-t border-m3-border pt-3">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-label">{t("bible.selectedPassages")}</span>
          <span className="text-caption">{selectedVersionLabel}</span>
        </div>
        {selectedItems.length === 0 ? (
          <p className="mt-1.5 text-xs text-m3-secondary">{t("bible.noSelection")}</p>
        ) : (
          <ul className="custom-scrollbar mt-2 max-h-28 space-y-1 overflow-y-auto pr-1">
            {selectedItems.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-md border border-m3-border bg-m3-card px-2.5 py-1.5"
              >
                <span className="min-w-0 truncate text-xs font-medium text-m3-text">
                  {item.label}
                </span>
                <button
                  type="button"
                  onClick={() => removeSelectedRun(item)}
                  aria-label={t("bible.removeSelection", { reference: item.label })}
                  className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Button
        type="button"
        variant="primary"
        size="md"
        disabled={selectedItems.length === 0 || !canEdit}
        onClick={handleApply}
        icon={<Check className="h-4 w-4" aria-hidden="true" />}
        className="w-full justify-center"
      >
        {t("bible.addToService")}
      </Button>
    </div>
  );

  return (
    <section
      aria-label={t("bible.title")}
      className="flex flex-col gap-4 rounded-xl border border-m3-border bg-m3-sidebar/20 p-3"
    >
      <div className="flex items-start gap-2.5">
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-400"
          aria-hidden="true"
        >
          <BookOpen className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-m3-text">{t("bible.title")}</h3>
          <p className="text-caption mt-0.5">{t("bible.subtitle")}</p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-label">{t("bible.translationLabel")}</span>
        <SpringDropdown
          mode="single"
          options={translationOptions}
          selected={activeTranslation}
          onChange={handleTranslationChange}
          disabled={translationsLoading || translations.length === 0 || !canEdit}
          ariaLabel={t("bible.translationLabel")}
          className="h-10 w-full justify-between"
        />
        {translationsLoading && (
          <p className="flex items-center gap-1.5 text-caption">
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            {t("bible.translationsLoading")}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {translationsError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-m3-danger/30 bg-m3-danger/10 px-3 py-2 text-xs text-m3-danger"
          >
            <span className="flex min-w-0 items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {t("bible.translationsError")}{" "}
                <span className="font-normal">{describeClientError(translationsError, t)}</span>
              </span>
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setTranslationsLoaded(false);
                setTranslationsError(null);
                setBooksLoadedFor(null);
                setBooksError(null);
                setVersionsReloadKey((key) => key + 1);
              }}
              icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {t("bible.retry")}
            </Button>
          </div>
        )}

        {!translationsLoading &&
          translationsLoaded &&
          !translationsError &&
          translations.length === 0 && (
            <p
              role="alert"
              className="rounded-lg border border-m3-warning/30 bg-m3-warning/10 px-3 py-2 text-xs font-medium text-m3-warning"
            >
              {t("bible.noTranslations")}
            </p>
          )}

        <section className="flex flex-col gap-2">
          <label htmlFor={referenceInputId} className="text-label ml-0.5">
            {t("bible.referenceLabel")}
          </label>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <div className="relative min-w-0">
              <Input
                id={referenceInputId}
                ref={inputRef}
                placeholder={t("bible.referencePlaceholder")}
                value={referenceInput}
                onChange={(event) => handleInputChange(event.target.value)}
                onKeyDown={handleInputKeyDown}
                onFocus={() => {
                  if (referenceInput.trim() && availableBooks.length > 0) setSuggestionsOpen(true);
                }}
                onBlur={() => {
                  window.setTimeout(() => setSuggestionsOpen(false), 120);
                }}
                icon={<Search className="h-4 w-4" />}
                error={parseError ? describeParseError(parseError, t) : undefined}
                helperText={!parseError ? t("bible.hint") : undefined}
                autoComplete="off"
                spellCheck={false}
                aria-autocomplete="list"
                aria-expanded={suggestionsOpen && suggestions.length > 0}
                aria-controls="bible-book-suggestions"
                className="min-h-11 text-base"
              />
              {suggestionsOpen && suggestions.length > 0 && (
                <ul
                  id="bible-book-suggestions"
                  role="listbox"
                  aria-label={t("bible.suggestionsLabel")}
                  className="hosanna-surface-enter absolute left-0 right-0 top-[3.25rem] z-20 max-h-56 overflow-y-auto rounded-lg border border-m3-border bg-m3-card p-1 shadow-[var(--shadow-lg)]"
                >
                  {suggestions.map((book, index) => (
                    <li key={book.name} role="presentation">
                      <button
                        type="button"
                        role="option"
                        aria-selected={index === activeSuggestion}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveSuggestion(index)}
                        onClick={() => chooseSuggestion(book)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
                          index === activeSuggestion
                            ? "bg-m3-primary/10 text-m3-primary"
                            : "text-m3-text hover:bg-m3-hover"
                        }`}
                      >
                        <span className="truncate font-medium">{book.name}</span>
                        <span className="shrink-0 text-caption tabular-nums">{book.chapters}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleSubmit}
              disabled={isFetching || !referenceInput.trim() || availableBooks.length === 0}
              icon={
                isFetching ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )
              }
              className="min-h-11"
            >
              {isFetching ? t("bible.searching") : t("bible.search")}
            </Button>
          </div>

          {booksLoading && (
            <p className="flex items-center gap-1.5 text-caption">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              {t("bible.booksLoading")}
            </p>
          )}

          {activeBooksError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-m3-danger/30 bg-m3-danger/10 px-3 py-2 text-xs text-m3-danger"
            >
              <span className="flex min-w-0 items-start gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {t("bible.booksError")}{" "}
                  <span className="font-normal">{describeClientError(activeBooksError, t)}</span>
                </span>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setBooksLoadedFor(null);
                  setBooksError(null);
                  setBooksReloadKey((key) => key + 1);
                }}
                icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {t("bible.retry")}
              </Button>
            </div>
          )}
        </section>

        {passageError && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-m3-danger/30 bg-m3-danger/10 px-3 py-2 text-xs font-medium text-m3-danger"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {describeClientError(passageError, t)}
          </p>
        )}

        {isFetching && sections.length === 0 && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-m3-border bg-m3-sidebar/30 px-4 py-10 text-sm text-m3-secondary">
            <Spinner size="sm" />
            {t("bible.loadingPassage")}
          </div>
        )}

        {!isFetching && sections.length === 0 && !passageError && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-m3-border bg-m3-sidebar/30 px-6 py-10 text-center">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-400"
              aria-hidden="true"
            >
              <BookOpen className="h-5 w-5" />
            </span>
            <p className="mt-3 text-title">{t("bible.emptyTitle")}</p>
            <p className="text-muted mt-1 max-w-sm">{t("bible.emptyDesc")}</p>
          </div>
        )}

        {sections.map((section) => {
          const allSelected =
            section.verses.length > 0 && section.selected.length === section.verses.length;
          return (
            <section
              key={section.id}
              aria-label={section.referenceLabel}
              className="rounded-xl border border-m3-border bg-m3-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-m3-border/70 px-4 py-3">
                <div className="min-w-0">
                  <h3 className="text-title">
                    {section.reference.book} {section.reference.chapter}
                  </h3>
                  <p className="text-caption mt-0.5">
                    {section.referenceLabel}
                    {selectedVersion ? ` · ${formatVersionCode(selectedVersion.code)}` : ""}
                  </p>
                </div>
                {!section.error && section.verses.length > 0 && (
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="text-caption mr-1 tabular-nums">
                      {t("bible.selectedCount", { count: section.selected.length })}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={allSelected}
                      onClick={() => selectAllSection(section)}
                    >
                      {t("bible.selectAll")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={section.selected.length === 0}
                      onClick={() => clearSection(section.id)}
                    >
                      {t("bible.clear")}
                    </Button>
                  </div>
                )}
              </div>

              {section.error ? (
                <p
                  role="alert"
                  className="flex items-start gap-2 px-4 py-3 text-xs font-medium text-m3-danger"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {describeSectionError(section.error, section.referenceLabel, t)}
                </p>
              ) : (
                <ul className="flex flex-col gap-1 p-2">
                  {section.verses.map((verse) => {
                    const selected = section.selected.includes(verse.verse);
                    return (
                      <li key={verse.verse}>
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleVerse(section.id, verse.verse)}
                          className={`flex w-full cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary ${
                            selected
                              ? "border-m3-primary/30 bg-m3-primary/[0.08]"
                              : "border-transparent hover:bg-m3-hover/70"
                          }`}
                        >
                          <span
                            className={`mt-1 inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md px-1.5 text-[11px] font-bold tabular-nums ${
                              selected
                                ? "bg-m3-primary text-m3-on-primary"
                                : "bg-m3-sidebar text-m3-secondary"
                            }`}
                          >
                            {verse.verse}
                          </span>
                          <span className="font-lyric min-w-0 flex-1 text-[0.9375rem] leading-7 text-m3-text">
                            {verse.text}
                          </span>
                          <span
                            aria-hidden="true"
                            className={`mt-1.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              selected
                                ? "border-m3-primary bg-m3-primary text-m3-on-primary"
                                : "border-m3-border text-transparent"
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      {selectedPassages}
    </section>
  );
};
