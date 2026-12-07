/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n, type TranslateFn } from "@/src/lib/i18n";
import { parseChordPro } from "@hosanna/chordpro";
import { Button, Input, SpringDropdown, useScriptureLookup } from "@hosanna/ui";
import type { ServiceElement } from "@hosanna/workspace-data/types";
import { useSong } from "@hosanna/workspace-data/react";
import {
  BookOpen,
  Check,
  FileText,
  Loader2,
  Megaphone,
  MessageSquare,
  Music,
  Pencil,
  Search,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatClockDuration, parseDurationInput } from "../../utils/servicePlannerModel";
import { ServiceItemPreview } from "./ServiceItemPreview";

const TONES: Record<
  ServiceElement["type"],
  { chip: string; icon: React.ComponentType<{ className?: string }> }
> = {
  song: { chip: "bg-m3-primary/12 text-m3-primary", icon: Music },
  welcome: { chip: "bg-sky-500/12 text-sky-700 dark:text-sky-400", icon: FileText },
  scripture: { chip: "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-400", icon: BookOpen },
  message: { chip: "bg-amber-500/12 text-amber-700 dark:text-amber-400", icon: MessageSquare },
  announcement: {
    chip: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
    icon: Megaphone,
  },
  custom: { chip: "bg-m3-hover text-m3-secondary", icon: FileText },
};

function typeLabel(type: string, t: TranslateFn): string {
  switch (type) {
    case "song":
      return t("serviceDetailPage.badgeSong");
    case "welcome":
      return t("serviceDetailPage.addWelcome");
    case "scripture":
      return t("serviceDetailPage.addScripture");
    case "message":
      return t("serviceDetailPage.addMessage");
    case "announcement":
      return t("serviceDetailPage.addAnnouncement");
    default:
      return t("serviceDetailPage.addCustom");
  }
}

const DURATION_PRESETS = [120, 180, 300, 600];
const AUTOSAVE_DELAY = 600;

interface ItemDraft {
  title: string;
  duration: string;
  content: string;
  passage: string;
  notes: string;
}

function buildDraft(element: ServiceElement | null): ItemDraft {
  if (!element) {
    return { title: "", duration: "00:00", content: "", passage: "", notes: "" };
  }
  return {
    title: element.title,
    duration: formatClockDuration(Number(element.duration || 0)),
    content: element.content || "",
    passage: element.passage || "",
    notes: element.notes || "",
  };
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="text-label mb-2">{children}</p>;
}

const fieldClass =
  "w-full rounded-md border border-m3-border bg-m3-card px-3 py-2 text-sm text-m3-text transition-colors placeholder:text-m3-secondary/70 focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60";

export interface ServiceItemInspectorProps {
  element: ServiceElement | null;
  index: number | null;
  canEdit: boolean;
  songMeta?: { artist?: string; key?: string; tempo?: string };
  sessionToken: number;
  startInEdit: boolean;
  onClose: () => void;
  onSave: (elementId: string, patch: Partial<ServiceElement>) => Promise<boolean>;
}

export const ServiceItemInspector: React.FC<ServiceItemInspectorProps> = ({
  element,
  index,
  canEdit,
  songMeta,
  sessionToken,
  startInEdit,
  onClose,
  onSave,
}) => {
  const { t } = useI18n();
  const [draft, setDraft] = useState<ItemDraft>(() => buildDraft(element));
  const [trackedId, setTrackedId] = useState(element?.id ?? null);
  const [trackedToken, setTrackedToken] = useState(sessionToken);
  const [editing, setEditing] = useState(startInEdit);
  const [saveError, setSaveError] = useState(false);
  const [passageInput, setPassageInput] = useState(element?.passage ?? "");
  const [acceptedPassage, setAcceptedPassage] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState(element?.variantId ?? "default");
  const { data: song } = useSong(element?.songId ?? null);
  const songVersions = useMemo(
    () => parseChordPro(song?.content ?? "").variants ?? [],
    [song?.content],
  );

  const scripture = useScriptureLookup();
  const resetScripture = scripture.reset;
  const lastElementIdRef = useRef<string | null>(element?.id ?? null);

  const pendingRef = useRef<{ elementId: string; patch: Partial<ServiceElement> } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef(onSave);
  useEffect(() => {
    saveRef.current = onSave;
  }, [onSave]);

  const flush = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (!pending) return;
    void saveRef.current(pending.elementId, pending.patch).then((saved) => {
      setSaveError(!saved);
    });
  }, []);

  const queue = useCallback(
    (elementId: string, patch: Partial<ServiceElement>) => {
      if (!canEdit) return;
      const previous = pendingRef.current;
      pendingRef.current = {
        elementId,
        patch: { ...(previous?.elementId === elementId ? previous.patch : {}), ...patch },
      };
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, AUTOSAVE_DELAY);
    },
    [canEdit, flush],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending) void saveRef.current(pending.elementId, pending.patch);
    };
  }, []);

  useEffect(() => {
    if (lastElementIdRef.current === (element?.id ?? null)) return;
    lastElementIdRef.current = element?.id ?? null;
    setPassageInput(element?.passage ?? "");
    setAcceptedPassage(false);
    setSelectedVariantId(element?.variantId ?? "default");
    resetScripture();
  }, [element, resetScripture]);

  if ((element?.id ?? null) !== trackedId || sessionToken !== trackedToken) {
    setTrackedId(element?.id ?? null);
    setTrackedToken(sessionToken);
    setDraft(buildDraft(element));
    setSelectedVariantId(element?.variantId ?? "default");
    setEditing(startInEdit);
    setSaveError(false);
  }

  const translationOptions = useMemo(
    () =>
      scripture.translations.map((translation) => ({
        id: translation.short_name,
        label: `${translation.short_name} — ${translation.full_name}`,
      })),
    [scripture.translations],
  );

  if (!element) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-m3-hover text-m3-secondary">
          <FileText className="h-4 w-4" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-m3-text">{t("serviceDetail.selectionEmptyTitle")}</p>
        <p className="max-w-56 text-xs text-m3-secondary">
          {t("serviceDetail.selectionEmptyDesc")}
        </p>
      </div>
    );
  }

  const tone = TONES[element.type] ?? TONES.custom;
  const Icon = tone.icon;
  const isSong = element.type === "song";
  const isScripture = element.type === "scripture";
  const durationSeconds = Math.max(0, Number(element.duration || 0));

  const updateTitle = (value: string) => {
    setDraft((current) => ({ ...current, title: value }));
    if (value.trim()) queue(element.id, { title: value.trim() });
  };

  const updateDuration = (value: string) => {
    setDraft((current) => ({ ...current, duration: value }));
    queue(element.id, { duration: parseDurationInput(value) });
  };

  const updateContent = (value: string) => {
    setDraft((current) => ({ ...current, content: value }));
    queue(element.id, { content: value });
  };

  const updatePassage = (value: string) => {
    setDraft((current) => ({ ...current, passage: value }));
    queue(element.id, { passage: value });
  };

  const updateNotes = (value: string) => {
    setDraft((current) => ({ ...current, notes: value }));
    queue(element.id, { notes: value });
  };

  const handleSearch = async () => {
    const result = await scripture.search(passageInput);
    if (result) setAcceptedPassage(false);
  };

  const acceptPassage = () => {
    const result = scripture.result;
    if (!result) return;
    setDraft((current) => ({ ...current, content: result.text, passage: result.label }));
    setPassageInput(result.label);
    setAcceptedPassage(true);
    queue(element.id, { content: result.text, passage: result.label });
    flush();
  };

  const scriptureError =
    scripture.error === "invalid"
      ? t("serviceDetail.scriptureErrorInvalid")
      : scripture.error === "notFound"
        ? t("serviceDetail.scriptureErrorNotFound")
        : scripture.error === "network"
          ? t("serviceDetail.scriptureErrorNetwork")
          : null;

  return (
    <div className="flex h-full min-h-0 flex-col bg-m3-card">
      <div className="shrink-0 border-b border-m3-border px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${tone.chip}`}
                aria-hidden="true"
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="text-caption">{typeLabel(element.type, t)}</span>
              {index !== null && (
                <span className="text-caption tabular-nums">
                  {t("serviceDetail.itemPosition", { position: index + 1 })}
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-sm font-semibold text-m3-text">
              {draft.title || t("serviceDetailPage.untitledElement")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {canEdit && (
              <Button
                variant={editing ? "outline" : "primary"}
                size="sm"
                onClick={() => setEditing((current) => !current)}
                icon={
                  editing ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
              >
                {editing ? t("serviceDetail.doneEditing") : t("serviceDetail.editItem")}
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t("serviceDetail.closeInspector")}
              title={t("serviceDetail.closeInspector")}
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {editing ? (
          <div className="flex flex-col gap-5 p-4">
            {isSong ? (
              <section>
                <SectionTitle>{t("serviceDetail.songSource")}</SectionTitle>
                <div className="rounded-lg border border-m3-border bg-m3-sidebar/30 p-3">
                  <p className="truncate text-sm font-medium text-m3-text">
                    {element.title || t("serviceDetailPage.untitledElement")}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-m3-secondary">
                    {songMeta?.artist || element.content || t("serviceDetailPage.noComposer")}
                  </p>
                  <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                    {songMeta?.key && (
                      <div>
                        <dt className="text-caption">{t("serviceDetail.songKey")}</dt>
                        <dd className="text-xs font-semibold text-m3-text">{songMeta.key}</dd>
                      </div>
                    )}
                    {songMeta?.tempo && (
                      <div>
                        <dt className="text-caption">{t("serviceDetail.songTempo")}</dt>
                        <dd className="text-xs font-semibold tabular-nums text-m3-text">
                          {t("serviceDetail.libraryTempo", { tempo: songMeta.tempo })}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
                {songVersions.length > 0 && (
                  <div className="mt-3">
                    <SectionTitle>{t("serviceDetail.leaderVersion")}</SectionTitle>
                    <SpringDropdown
                      mode="single"
                      options={[
                        { id: "default", label: t("serviceDetail.leaderDefaultVersion") },
                        ...songVersions.map((version) => ({
                          id: version.id,
                          label: version.name,
                        })),
                      ]}
                      selected={selectedVariantId}
                      disabled={!canEdit}
                      ariaLabel={t("serviceDetail.leaderVersion")}
                      className="h-10 w-full justify-between"
                      onChange={(variantId) => {
                        setSelectedVariantId(variantId);
                        queue(element.id, {
                          variantId: variantId === "default" ? undefined : variantId,
                        });
                      }}
                    />
                  </div>
                )}
              </section>
            ) : (
              <section>
                <Input
                  label={t("serviceDetail.itemTitle")}
                  value={draft.title}
                  onChange={(changeEvent) => updateTitle(changeEvent.target.value)}
                  disabled={!canEdit}
                />
              </section>
            )}

            <section>
              <SectionTitle>{t("serviceDetail.itemDuration")}</SectionTitle>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={draft.duration}
                  onChange={(changeEvent) => updateDuration(changeEvent.target.value)}
                  onBlur={() =>
                    setDraft((current) => ({
                      ...current,
                      duration: formatClockDuration(parseDurationInput(current.duration)),
                    }))
                  }
                  aria-label={t("serviceDetail.itemDurationHint")}
                  disabled={!canEdit}
                  className="h-10 w-24 rounded-md border border-m3-border bg-m3-card px-2.5 text-center font-mono text-sm tabular-nums text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60"
                />
                <div className="flex flex-wrap gap-1">
                  {DURATION_PRESETS.map((seconds) => (
                    <button
                      key={seconds}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => {
                        setDraft((current) => ({
                          ...current,
                          duration: formatClockDuration(seconds),
                        }));
                        queue(element.id, { duration: seconds });
                      }}
                      className="cursor-pointer rounded-sm border border-m3-border bg-m3-sidebar/60 px-2 py-1 text-[11px] font-semibold tabular-nums text-m3-secondary transition-colors hover:border-m3-primary/40 hover:text-m3-text disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {formatClockDuration(seconds)}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {isScripture && (
              <section>
                <SectionTitle>{t("serviceDetail.itemPassage")}</SectionTitle>
                <div className="rounded-lg border border-m3-border bg-m3-sidebar/30 p-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-caption">{t("serviceDetail.scriptureTranslation")}</span>
                    <SpringDropdown
                      mode="single"
                      options={translationOptions}
                      selected={scripture.translation}
                      onChange={(translation) => {
                        scripture.setTranslation(translation);
                        setAcceptedPassage(false);
                        scripture.reset();
                      }}
                      disabled={!canEdit || scripture.isLoadingTranslations}
                      ariaLabel={t("serviceDetail.scriptureTranslation")}
                      className="h-10 w-full justify-between"
                    />
                  </div>
                  <div className="mt-2 flex min-w-0 gap-2">
                    <input
                      type="text"
                      value={passageInput}
                      onChange={(changeEvent) => {
                        setPassageInput(changeEvent.target.value);
                        setAcceptedPassage(false);
                        scripture.reset();
                      }}
                      onKeyDown={(keyEvent) => {
                        if (keyEvent.key !== "Enter") return;
                        keyEvent.preventDefault();
                        void handleSearch();
                      }}
                      placeholder={t("serviceDetail.scripturePassagePlaceholder")}
                      disabled={!canEdit}
                      className={`${fieldClass} min-w-0 flex-1`}
                    />
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => void handleSearch()}
                      disabled={!canEdit || scripture.isSearching || !passageInput.trim()}
                      icon={
                        scripture.isSearching ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Search className="h-3.5 w-3.5" aria-hidden="true" />
                        )
                      }
                    >
                      {scripture.isSearching
                        ? t("serviceDetail.scriptureSearching")
                        : t("serviceDetail.scriptureSearch")}
                    </Button>
                  </div>

                  {scriptureError && (
                    <p role="alert" className="mt-2 text-xs font-semibold text-m3-danger">
                      {scriptureError}
                    </p>
                  )}

                  <div className="mt-3 rounded-md border border-m3-border bg-m3-card">
                    <div className="flex items-center justify-between gap-2 border-b border-m3-border px-2.5 py-2">
                      <p className="min-w-0 truncate text-[11px] font-semibold text-m3-text">
                        {scripture.result?.label || draft.passage || t("serviceDetail.itemPassage")}
                      </p>
                      {scripture.result &&
                        (acceptedPassage ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-m3-success/10 px-2 py-1 text-[11px] font-semibold text-m3-success">
                            <Check className="h-3 w-3" aria-hidden="true" />
                            {t("serviceDetail.scriptureAccepted")}
                          </span>
                        ) : (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={!canEdit}
                            onClick={acceptPassage}
                            icon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                          >
                            {t("serviceDetail.scriptureUsePassage")}
                          </Button>
                        ))}
                    </div>
                    <div className="max-h-56 overflow-y-auto px-2.5 py-2 text-xs leading-relaxed text-m3-text">
                      {scripture.result ? (
                        <div className="whitespace-pre-wrap">{scripture.result.text}</div>
                      ) : (
                        <p className="text-m3-secondary">
                          {t("serviceDetail.scriptureEmptyResult")}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 text-caption">{t("serviceDetail.scriptureReplaceHint")}</p>
                </div>
              </section>
            )}

            {!isSong && (
              <section>
                <SectionTitle>{t("serviceDetail.itemContent")}</SectionTitle>
                <textarea
                  rows={isScripture ? 8 : 7}
                  value={draft.content}
                  onChange={(changeEvent) => updateContent(changeEvent.target.value)}
                  placeholder={t("serviceDetail.itemContentPlaceholder")}
                  disabled={!canEdit}
                  className={`${fieldClass} resize-y leading-relaxed`}
                />
              </section>
            )}

            {isScripture && (
              <section>
                <SectionTitle>{t("serviceDetail.itemPassageLabel")}</SectionTitle>
                <input
                  type="text"
                  value={draft.passage}
                  onChange={(changeEvent) => updatePassage(changeEvent.target.value)}
                  placeholder={t("serviceDetail.itemPassageLabelPlaceholder")}
                  disabled={!canEdit}
                  className={fieldClass}
                />
              </section>
            )}

            <section>
              <SectionTitle>{t("serviceDetailPage.elementNotes")}</SectionTitle>
              <textarea
                rows={3}
                value={draft.notes}
                onChange={(changeEvent) => updateNotes(changeEvent.target.value)}
                placeholder={t("serviceDetailPage.elementNotesPlaceholder")}
                disabled={!canEdit}
                className={`${fieldClass} resize-y text-xs`}
              />
            </section>

            {saveError && (
              <p role="alert" className="text-xs font-semibold text-m3-danger">
                {t("serviceDetail.itemSaveError")}
              </p>
            )}

            {isSong && (
              <section className="flex flex-col">
                <SectionTitle>{t("serviceDetailPage.previewTitle")}</SectionTitle>
                <div className="h-[44vh] min-h-64 overflow-hidden rounded-lg border border-m3-border">
                  <ServiceItemPreview element={element} selectedVariantId={selectedVariantId} />
                </div>
              </section>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-5 p-4">
            <dl className="grid grid-cols-2 gap-x-3 gap-y-3">
              <div>
                <dt className="text-label">{t("serviceDetail.itemDuration")}</dt>
                <dd className="mt-0.5 text-sm font-semibold tabular-nums text-m3-text">
                  {durationSeconds > 0
                    ? formatClockDuration(durationSeconds)
                    : t("serviceDetail.noDuration")}
                </dd>
              </div>
              <div>
                <dt className="text-label">{t("serviceDetail.itemTypeLabel")}</dt>
                <dd className="mt-0.5">
                  <span
                    className={`inline-flex rounded-sm px-1.5 py-0.5 text-[11px] font-semibold ${tone.chip}`}
                  >
                    {typeLabel(element.type, t)}
                  </span>
                </dd>
              </div>
              {isSong && songMeta?.key && (
                <div>
                  <dt className="text-label">{t("serviceDetail.songKey")}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-m3-text">{songMeta.key}</dd>
                </div>
              )}
              {isSong && songMeta?.tempo && (
                <div>
                  <dt className="text-label">{t("serviceDetail.songTempo")}</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums text-m3-text">
                    {t("serviceDetail.libraryTempo", { tempo: songMeta.tempo })}
                  </dd>
                </div>
              )}
              {draft.passage && (
                <div className="col-span-2">
                  <dt className="text-label">{t("serviceDetail.itemPassage")}</dt>
                  <dd className="mt-0.5 text-sm font-medium text-m3-text">{draft.passage}</dd>
                </div>
              )}
            </dl>

            <div>
              <SectionTitle>{t("serviceDetailPage.elementNotes")}</SectionTitle>
              {draft.notes ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-m3-text">
                  {draft.notes}
                </p>
              ) : (
                <p className="text-xs italic text-m3-secondary">{t("serviceDetail.noItemNotes")}</p>
              )}
            </div>

            <section>
              <SectionTitle>{t("serviceDetail.itemContent")}</SectionTitle>
              {isSong ? (
                <div className="h-[52vh] min-h-64 overflow-hidden rounded-lg border border-m3-border">
                  <ServiceItemPreview element={element} />
                </div>
              ) : (
                <div className="rounded-lg border border-m3-border bg-m3-sidebar/20 px-3 py-3 text-sm leading-relaxed whitespace-pre-wrap text-m3-text">
                  {draft.content || t("serviceDetailPage.noContent")}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
