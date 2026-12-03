// SPDX-License-Identifier: AGPL-3.0-only
import { BookOpen, Check, Loader2, Search } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "../../../primitives/Button";
import { Modal } from "../../../primitives/Modal";
import { SpringDropdown, type SpringDropdownOption } from "../../../primitives/SpringDropdown";
import { sharedUiT, type Language } from "../../../utils/i18n";
import {
  durationInputToSeconds,
  formatHumanDuration,
  secondsToDurationInput,
} from "../../DurationField";
import {
  FALLBACK_TRANSLATIONS,
  PRETTY_BOOK_NAMES,
  extractVerseText,
  fetchWithTimeout,
  parsePassageInput,
  sortTranslations,
  type BibleTranslation,
} from "./bibleLookup";

let cachedTranslations: BibleTranslation[] | null = null;

const fieldClass =
  "w-full rounded-md border border-m3-border bg-m3-card px-3 py-2 text-sm text-m3-text placeholder:text-m3-secondary/70 focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60";

export interface ScriptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    title: string;
    content: string;
    passage: string;
    notes: string;
    duration: number;
  }) => void;
  initial?: {
    title: string;
    content: string;
    passage: string;
    notes: string;
    duration?: number;
  };
  language?: Language;
}

export const ScriptureModal: React.FC<ScriptureModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initial,
  language,
}) => {
  const t = sharedUiT(language);
  const defaultTitle = t("serviceModals.bible.modalTitle");

  const [title, setTitle] = useState(initial?.title || defaultTitle);
  const [passageInput, setPassageInput] = useState(initial?.passage || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [duration, setDuration] = useState(secondsToDurationInput(initial?.duration));

  const [translations, setTranslations] = useState<BibleTranslation[]>(FALLBACK_TRANSLATIONS);
  const translationOptions = useMemo<SpringDropdownOption<string>[]>(
    () =>
      translations.map((translation) => ({
        id: translation.short_name,
        label: `${translation.short_name} — ${translation.full_name}`,
      })),
    [translations],
  );
  const [selectedTranslation, setSelectedTranslation] = useState("ARA");
  const [translationsLoading, setTranslationsLoading] = useState(false);

  const [fetchedText, setFetchedText] = useState<string | null>(null);
  const [fetchedPassageLabel, setFetchedPassageLabel] = useState("");
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [prevOpen, setPrevOpen] = useState(isOpen);

  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      if (cachedTranslations) {
        setTranslations(cachedTranslations);
      }
      setTitle(initial?.title?.trim() ? initial.title : defaultTitle);
      setPassageInput(initial?.passage || "");
      setNotes(initial?.notes || "");
      setDuration(secondsToDurationInput(initial?.duration));
      setFetchedText(initial?.content || null);
      setFetchedPassageLabel(initial?.passage || "");
      setFetchError(null);
      setAccepted(Boolean(initial?.content?.trim()));
    }
  }

  useEffect(() => {
    if (!isOpen || cachedTranslations) return;
    let cancelled = false;

    (async () => {
      setTranslationsLoading(true);
      try {
        const res = await fetchWithTimeout(
          "https://bolls.life/static/bolls/app/views/languages.json",
        );
        if (res.ok) {
          const data = await res.json();
          const sorted = sortTranslations(data);
          cachedTranslations = sorted;
          if (!cancelled) setTranslations(sorted);
        }
      } catch {
      } finally {
        if (!cancelled) setTranslationsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const handleSearch = useCallback(async () => {
    const parsed = parsePassageInput(passageInput);
    if (!parsed) {
      setFetchError(t("serviceModals.bible.invalidFormatError"));
      return;
    }

    setIsFetching(true);
    setFetchError(null);
    setFetchedText(null);
    setAccepted(false);

    try {
      const url = `https://bolls.life/get-text/${selectedTranslation}/${parsed.bookId}/${parsed.chapter}/`;
      const res = await fetchWithTimeout(url);

      if (!res.ok) throw new Error(t("serviceModals.bible.notFoundError"));

      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) {
        throw new Error(t("serviceModals.bible.chapterNotFoundError"));
      }

      const text = extractVerseText(data, parsed.startVerse, parsed.endVerse);

      if (!text.trim()) {
        throw new Error(t("serviceModals.bible.noVersesError"));
      }

      const prettyBookName = PRETTY_BOOK_NAMES[parsed.bookId];
      let label = `${prettyBookName} ${parsed.chapter}`;
      if (parsed.startVerse !== undefined) {
        label += `:${parsed.startVerse}`;
        if (parsed.endVerse !== undefined && parsed.endVerse !== parsed.startVerse) {
          label += `-${parsed.endVerse}`;
        }
      }
      label += ` (${selectedTranslation})`;

      setFetchedPassageLabel(label);
      setFetchedText(text);
    } catch (err: unknown) {
      const errorObj = err as { name?: string; message?: string };
      if (errorObj?.name === "AbortError") {
        setFetchError(t("serviceModals.bible.timeoutError"));
      } else {
        setFetchError(errorObj?.message || t("serviceModals.bible.genericError"));
      }
    } finally {
      setIsFetching(false);
    }
  }, [passageInput, selectedTranslation, t]);

  const seconds = durationInputToSeconds(duration);

  const footer = (
    <>
      <Button type="button" variant="ghost" size="sm" onClick={onClose}>
        {t("common.cancel")}
      </Button>
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!title.trim()}
        onClick={() =>
          onSave({
            title,
            content: accepted ? fetchedText || "" : "",
            passage: accepted ? fetchedPassageLabel || passageInput : passageInput,
            notes,
            duration: seconds,
          })
        }
      >
        {t("common.save")}
      </Button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t("serviceModals.bible.modalTitle")}
      maxWidth="2xl"
      footer={footer}
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-400"
          >
            <BookOpen className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-m3-text">
              {t("serviceModals.bible.badgeTitle")}
            </p>
            <p className="text-xs leading-relaxed text-m3-secondary">
              {t("serviceModals.bible.badgeDesc")}
            </p>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-label">{t("serviceModals.bible.titleLabel")}</span>
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={t("serviceModals.bible.titlePlaceholder")}
                className={fieldClass}
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-[13rem_minmax(0,1fr)]">
              <div className="flex flex-col gap-1.5">
                <span className="text-label">{t("serviceModals.bible.translationLabel")}</span>
                <SpringDropdown
                  mode="single"
                  options={translationOptions}
                  selected={selectedTranslation}
                  onChange={(translation) => {
                    setSelectedTranslation(translation);
                    setFetchedText(null);
                    setAccepted(false);
                  }}
                  disabled={translationsLoading}
                  ariaLabel={t("serviceModals.bible.translationLabel")}
                  className="h-10 w-full justify-between"
                />
                {translationsLoading && (
                  <p className="flex items-center gap-1 text-[11px] text-m3-secondary">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    {t("serviceModals.bible.loadingTranslations")}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-label">{t("serviceModals.bible.passageLabel")}</span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={passageInput}
                    onChange={(event) => {
                      setPassageInput(event.target.value);
                      setFetchedText(null);
                      setFetchError(null);
                      setAccepted(false);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void handleSearch();
                      }
                    }}
                    placeholder={t("serviceModals.bible.passagePlaceholder")}
                    className={`${fieldClass} min-w-0 flex-1`}
                  />
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => void handleSearch()}
                    disabled={isFetching || !passageInput.trim()}
                    icon={
                      isFetching ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      )
                    }
                  >
                    <span className="hidden sm:inline">
                      {isFetching
                        ? t("serviceModals.bible.searchingBtn")
                        : t("serviceModals.bible.searchBtn")}
                    </span>
                  </Button>
                </div>
                <p className="text-[11px] text-m3-secondary">
                  {t("serviceModals.bible.acceptedFormats")}
                </p>
              </div>
            </div>

            {fetchError && (
              <p
                role="alert"
                className="rounded-md border border-m3-danger/30 bg-m3-danger/10 px-3 py-2 text-xs font-semibold text-m3-danger"
              >
                {fetchError}
              </p>
            )}

            <div className="flex min-h-32 flex-col rounded-md border border-m3-border bg-m3-sidebar/30">
              <div className="flex items-center justify-between gap-2 border-b border-m3-border px-3 py-2">
                <p className="min-w-0 truncate text-xs font-semibold text-m3-text">
                  {fetchedText && fetchedPassageLabel
                    ? fetchedPassageLabel
                    : t("serviceModals.bible.passageLabel")}
                </p>
                {fetchedText && !accepted && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setAccepted(true)}
                    icon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    {t("serviceModals.bible.usePassageBtn")}
                  </Button>
                )}
                {fetchedText && accepted && (
                  <span className="inline-flex items-center gap-1 rounded-sm bg-m3-success/10 px-2 py-1 text-[11px] font-semibold text-m3-success">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    {t("serviceModals.bible.acceptedBadge")}
                  </span>
                )}
              </div>
              <div className="max-h-64 flex-1 overflow-y-auto px-3 py-3 text-sm leading-relaxed text-m3-text">
                {fetchedText ? (
                  <div className="whitespace-pre-wrap">{fetchedText}</div>
                ) : (
                  <p className="text-xs text-m3-secondary">
                    {t("serviceModals.bible.passagePlaceholder")}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4 lg:border-l lg:border-m3-border lg:pl-5">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label">{t("serviceModals.duration.label")}</span>
                <span className="rounded-sm bg-m3-sidebar px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-m3-secondary">
                  {formatHumanDuration(seconds, t)}
                </span>
              </div>
              <input
                type="text"
                value={duration}
                inputMode="numeric"
                onChange={(event) => setDuration(event.target.value)}
                onBlur={() => setDuration(secondsToDurationInput(durationInputToSeconds(duration)))}
                className={`${fieldClass} text-center font-mono tracking-widest tabular-nums`}
              />
              <div className="flex flex-wrap gap-1">
                {[
                  { label: "2:00", sec: 120 },
                  { label: "3:00", sec: 180 },
                  { label: "5:00", sec: 300 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setDuration(secondsToDurationInput(preset.sec))}
                    className="cursor-pointer rounded-sm border border-m3-border bg-m3-sidebar/60 px-2 py-1 text-[11px] font-semibold tabular-nums text-m3-secondary transition-colors hover:border-m3-primary/40 hover:text-m3-text"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-label">
                {t("serviceModals.bible.notesLabel")}
                <span className="ml-1 font-normal normal-case text-m3-secondary/70">
                  ({t("common.details")})
                </span>
              </span>
              <textarea
                rows={5}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder={t("serviceModals.bible.notesPlaceholder")}
                className={`${fieldClass} min-h-24 resize-y text-xs leading-relaxed`}
              />
            </label>

            <p className="text-[11px] leading-relaxed text-m3-secondary">
              {t("serviceModals.bible.badgeDesc")}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
};
