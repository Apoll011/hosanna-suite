// SPDX-License-Identifier: AGPL-3.0-only
import { BookOpen, Check, Loader2, Search } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "../../../primitives/Button";
import { Modal } from "../../../primitives/Modal";
import { SpringDropdown, type SpringDropdownOption } from "../../../primitives/SpringDropdown";
import { sharedUiT, type Language } from "../../../utils/i18n";
import { DurationField, durationInputToSeconds, secondsToDurationInput } from "../../DurationField";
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

  const handleAcceptPassage = () => {
    setAccepted(true);
  };

  const handleSave = () => {
    if (!title.trim()) return;
    onSave({
      title,
      content: accepted ? fetchedText || "" : "",
      passage: accepted ? fetchedPassageLabel || passageInput : passageInput,
      notes,
      duration: durationInputToSeconds(duration),
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t("serviceModals.bible.modalTitle")}
      maxWidth="lg"
    >
      <div className="space-y-4 py-2">
        <div
          className="flex items-center gap-3 p-3 rounded-xl"
          style={{ backgroundColor: "#FDF4FF" }}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: "#C026D3", color: "white" }}
          >
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "#C026D3" }}>
              {t("serviceModals.bible.badgeTitle")}
            </p>
            <p className="text-[11px] text-slate-500">{t("serviceModals.bible.badgeDesc")}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            {t("serviceModals.bible.titleLabel")}
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("serviceModals.bible.titlePlaceholder")}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            {t("serviceModals.bible.translationLabel")}
          </label>
          <div>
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
          </div>
          {translationsLoading && (
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              {t("serviceModals.bible.loadingTranslations")}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            {t("serviceModals.bible.passageLabel")}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={passageInput}
              onChange={(e) => {
                setPassageInput(e.target.value);
                setFetchedText(null);
                setFetchError(null);
                setAccepted(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSearch();
                }
              }}
              placeholder={t("serviceModals.bible.passagePlaceholder")}
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleSearch}
              disabled={isFetching || !passageInput.trim()}
            >
              {isFetching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              {isFetching
                ? t("serviceModals.bible.searchingBtn")
                : t("serviceModals.bible.searchBtn")}
            </Button>
          </div>
          <p className="text-[10px] text-slate-400">{t("serviceModals.bible.acceptedFormats")}</p>
        </div>

        {fetchError && (
          <div className="p-3 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 rounded-xl border border-red-200 dark:border-red-800/80">
            {fetchError}
          </div>
        )}

        {fetchedText && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {fetchedPassageLabel}
              </p>
              {!accepted ? (
                <Button type="button" variant="primary" size="sm" onClick={handleAcceptPassage}>
                  <Check className="w-3.5 h-3.5" />
                  {t("serviceModals.bible.usePassageBtn")}
                </Button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                  <Check className="w-3 h-3" />
                  {t("serviceModals.bible.acceptedBadge")}
                </span>
              )}
            </div>
            <div
              className="max-h-60 overflow-y-auto rounded-xl border p-3 text-xs leading-relaxed whitespace-pre-wrap"
              style={{
                backgroundColor: accepted ? "#F0FDF4" : "#FAFAFA",
                borderColor: accepted ? "#BBF7D0" : "#cbd5e1",
                color: "#374151",
              }}
            >
              {fetchedText}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            {t("serviceModals.bible.notesLabel")}
            <span className="font-normal text-slate-400 ml-1">({t("common.details")})</span>
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t("serviceModals.bible.notesPlaceholder")}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
          />
        </div>

        <DurationField
          value={duration}
          onChange={setDuration}
          language={language}
          accentRingClass="focus:ring-fuchsia-500/40"
          badgeClass="text-fuchsia-600 dark:text-fuchsia-400 bg-fuchsia-50 dark:bg-fuchsia-950/50 border-fuchsia-200/50 dark:border-fuchsia-800/50"
          presets={[
            { label: "2:00", sec: 120 },
            { label: "3:00", sec: 180 },
            { label: "5:00", sec: 300 },
          ]}
        />

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={handleSave}>
            {t("common.save")}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
