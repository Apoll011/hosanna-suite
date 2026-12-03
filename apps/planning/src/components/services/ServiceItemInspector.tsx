/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n, type TranslateFn } from "@/src/lib/i18n";
import { Badge, Button } from "@hosanna/ui";
import type { ServiceElement } from "@hosanna/workspace-data/types";
import {
  BookOpen,
  Check,
  FileText,
  Megaphone,
  MessageSquare,
  Music,
  Pencil,
  X,
} from "lucide-react";
import React, { useState } from "react";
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

interface DraftState {
  title: string;
  duration: string;
  notes: string;
}

function buildDraft(element: ServiceElement | null): DraftState {
  if (!element) return { title: "", duration: "00:00", notes: "" };
  return {
    title: element.title,
    duration: formatClockDuration(Number(element.duration || 0)),
    notes: element.notes || "",
  };
}

export interface ServiceItemInspectorProps {
  element: ServiceElement | null;
  index: number | null;
  canEdit: boolean;
  songMeta?: { artist?: string; key?: string; tempo?: string };
  onClose: () => void;
  onSave: (patch: Partial<ServiceElement>) => Promise<boolean>;
  onEditDetails: () => void;
}

export const ServiceItemInspector: React.FC<ServiceItemInspectorProps> = ({
  element,
  index,
  canEdit,
  songMeta,
  onClose,
  onSave,
  onEditDetails,
}) => {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DraftState>(() => buildDraft(element));
  const [trackedId, setTrackedId] = useState(element?.id ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  if ((element?.id ?? null) !== trackedId) {
    setTrackedId(element?.id ?? null);
    setEditing(false);
    setSaving(false);
    setError(false);
    setDraft(buildDraft(element));
  }

  if (!element) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-m3-hover text-m3-secondary">
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-m3-text">
          {t("serviceDetailV2.selectionEmptyTitle")}
        </p>
        <p className="max-w-56 text-xs text-m3-secondary">
          {t("serviceDetailV2.selectionEmptyDesc")}
        </p>
      </div>
    );
  }

  const tone = TONES[element.type] ?? TONES.custom;
  const Icon = tone.icon;
  const isSong = element.type === "song";
  const durationSeconds = Math.max(0, Number(element.duration || 0));

  const startEditing = () => {
    setDraft(buildDraft(element));
    setError(false);
    setEditing(true);
  };

  const handleSave = async () => {
    const title = draft.title.trim();
    if (!title) {
      setError(true);
      return;
    }
    setSaving(true);
    setError(false);
    try {
      const saved = await onSave({
        title,
        duration: parseDurationInput(draft.duration),
        notes: draft.notes,
      });
      if (saved) setEditing(false);
      else setError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-m3-card">
      <div className="shrink-0 border-b border-m3-border px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-caption">{typeLabel(element.type, t)}</span>
              {index !== null && (
                <span className="text-caption tabular-nums">
                  {t("serviceDetailV2.itemPosition", { position: index + 1 })}
                </span>
              )}
            </div>
            <h2 className="mt-0.5 flex items-center gap-2 text-title">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${tone.chip}`}
                aria-hidden="true"
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="truncate">
                {element.title || t("serviceDetailPage.untitledElement")}
              </span>
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {!editing && (
              <Button
                variant="outline"
                size="sm"
                disabled={!canEdit}
                onClick={startEditing}
                icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {t("serviceDetailV2.editItem")}
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t("serviceDetailV2.closeInspector")}
              title={t("serviceDetailV2.closeInspector")}
              className="cursor-pointer rounded-md p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="shrink-0 border-b border-m3-border px-4 py-3">
        {editing ? (
          <div className="flex flex-col gap-3">
            {!isSong && (
              <label className="flex flex-col gap-1">
                <span className="text-label">{t("serviceDetailV2.itemTitle")}</span>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, title: event.target.value }))
                  }
                  className="h-10 w-full rounded-md border border-m3-border bg-m3-card px-2.5 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
                />
              </label>
            )}
            <div className="flex flex-col gap-1">
              <span className="text-label">{t("serviceDetailV2.itemDuration")}</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={draft.duration}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, duration: event.target.value }))
                  }
                  onBlur={() =>
                    setDraft((current) => ({
                      ...current,
                      duration: formatClockDuration(parseDurationInput(current.duration)),
                    }))
                  }
                  aria-label={t("serviceDetailV2.itemDurationHint")}
                  className="h-10 w-24 rounded-md border border-m3-border bg-m3-card px-2.5 text-center font-mono text-sm tabular-nums text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
                />
                <div className="flex flex-wrap gap-1">
                  {DURATION_PRESETS.map((seconds) => (
                    <button
                      key={seconds}
                      type="button"
                      onClick={() =>
                        setDraft((current) => ({
                          ...current,
                          duration: formatClockDuration(seconds),
                        }))
                      }
                      className="cursor-pointer rounded-sm border border-m3-border bg-m3-sidebar/60 px-2 py-1 text-[11px] font-semibold tabular-nums text-m3-secondary transition-colors hover:border-m3-primary/40 hover:text-m3-text"
                    >
                      {formatClockDuration(seconds)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {isSong ? (
              <p className="text-caption">{t("serviceDetailV2.songMetaReadOnly")}</p>
            ) : null}
            <label className="flex flex-col gap-1">
              <span className="text-label">{t("serviceDetailPage.elementNotes")}</span>
              <textarea
                rows={3}
                value={draft.notes}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, notes: event.target.value }))
                }
                placeholder={t("serviceDetailPage.elementNotesPlaceholder")}
                className="w-full resize-y rounded-md border border-m3-border bg-m3-card px-2.5 py-2 text-xs text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
              />
            </label>
            {error && (
              <p role="alert" className="text-xs font-semibold text-m3-danger">
                {t("serviceDetailV2.itemSaveError")}
              </p>
            )}
            <div className="flex items-center justify-end gap-2 border-t border-m3-border pt-3">
              <Button
                size="sm"
                variant="ghost"
                disabled={saving}
                onClick={() => {
                  setEditing(false);
                  setError(false);
                }}
              >
                {t("common.cancel")}
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={saving}
                onClick={() => void handleSave()}
                icon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {t("serviceDetailV2.saveChanges")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
              <div>
                <dt className="text-label">{t("serviceDetailV2.itemDuration")}</dt>
                <dd className="mt-0.5 text-sm font-semibold tabular-nums text-m3-text">
                  {durationSeconds > 0
                    ? formatClockDuration(durationSeconds)
                    : t("serviceDetailV2.noDuration")}
                </dd>
              </div>
              <div>
                <dt className="text-label">{t("serviceDetailV2.itemTypeLabel")}</dt>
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
                  <dt className="text-label">{t("serviceDetailV2.songKey")}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-m3-text">{songMeta.key}</dd>
                </div>
              )}
              {isSong && songMeta?.tempo && (
                <div>
                  <dt className="text-label">{t("serviceDetailV2.songTempo")}</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums text-m3-text">
                    {t("serviceDetailV2.libraryTempo", { tempo: songMeta.tempo })}
                  </dd>
                </div>
              )}
              {element.passage && (
                <div className="col-span-2">
                  <dt className="text-label">{t("serviceDetailV2.itemPassage")}</dt>
                  <dd className="mt-0.5 text-sm font-medium text-m3-text">{element.passage}</dd>
                </div>
              )}
            </dl>

            <div>
              <p className="text-label">{t("serviceDetailPage.elementNotes")}</p>
              {element.notes ? (
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-m3-text">
                  {element.notes}
                </p>
              ) : (
                <p className="mt-1 text-xs italic text-m3-secondary">
                  {t("serviceDetailV2.noItemNotes")}
                </p>
              )}
            </div>

            {!isSong && (
              <div className="flex flex-wrap items-center gap-2 border-t border-m3-border pt-3">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!canEdit}
                  onClick={onEditDetails}
                  icon={<FileText className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  {t("serviceDetailV2.editItemDetails")}
                </Button>
                {element.content && (
                  <Badge variant="neutral" className="max-w-full truncate">
                    {element.content}
                  </Badge>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {isSong ? (
          <ServiceItemPreview element={element} />
        ) : (
          <div className="custom-scrollbar h-full min-h-0 overflow-y-auto overscroll-contain px-4 py-4">
            <p className="text-label mb-2">{t("serviceDetailV2.itemContent")}</p>
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-m3-text">
              {element.content || t("serviceDetailPage.noContent")}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
