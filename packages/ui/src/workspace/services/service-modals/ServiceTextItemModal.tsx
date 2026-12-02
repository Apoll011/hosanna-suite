// SPDX-License-Identifier: AGPL-3.0-only
import React, { useState, type ReactNode } from "react";
import { Button } from "../../../primitives/Button";
import { Modal } from "../../../primitives/Modal";
import { sharedUiT, type Language } from "../../../utils/i18n";
import {
  DurationField,
  durationInputToSeconds,
  secondsToDurationInput,
  type DurationPreset,
} from "../../DurationField";

export interface ServiceTextItemModalData {
  title: string;
  content: string;
  notes: string;
  duration: number;
}

export interface ServiceTextItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: ServiceTextItemModalData) => void;
  initial?: {
    title: string;
    content: string;
    notes: string;
    duration?: number;
  };
  language?: Language;
}

export interface ServiceTextItemModalConfig {
  modalTitleKey: string;
  defaultTitleKey?: string;
  badgeBackgroundColor: string;
  badgeAccentColor: string;
  badgeIcon: ReactNode;
  badgeTitleKey: string;
  badgeDescKey: string;
  titleLabelKey: string;
  titlePlaceholderKey: string;
  contentLabelKey: string;
  contentPlaceholderKey: string;
  contentRows: number;
  notesLabelKey: string;
  notesPlaceholderKey: string;
  notesShowDetailsHint?: boolean;
  inputFocusRingClass: string;
  durationAccentRingClass: string;
  durationBadgeClass: string;
  durationPresets: DurationPreset[];
}

export const ServiceTextItemModal: React.FC<
  ServiceTextItemModalProps & { config: ServiceTextItemModalConfig }
> = ({ isOpen, onClose, onSave, initial, language, config }) => {
  const t = sharedUiT(language);
  const defaultTitle = config.defaultTitleKey ? t(config.defaultTitleKey) : "";

  const [title, setTitle] = useState(initial?.title || defaultTitle);
  const [content, setContent] = useState(initial?.content || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [duration, setDuration] = useState(secondsToDurationInput(initial?.duration));
  const [prevOpen, setPrevOpen] = useState(isOpen);

  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setTitle(
        config.defaultTitleKey
          ? initial?.title?.trim()
            ? initial.title
            : defaultTitle
          : initial?.title || "",
      );
      setContent(initial?.content || "");
      setNotes(initial?.notes || "");
      setDuration(secondsToDurationInput(initial?.duration));
    }
  }

  const inputClass = `w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 ${config.inputFocusRingClass}`;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t(config.modalTitleKey)}>
      <div className="space-y-4 py-2">
        <div
          className="flex items-center gap-3 p-3 rounded-xl"
          style={{ backgroundColor: config.badgeBackgroundColor }}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: config.badgeAccentColor, color: "white" }}
          >
            {config.badgeIcon}
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: config.badgeAccentColor }}>
              {t(config.badgeTitleKey)}
            </p>
            <p className="text-[11px] text-slate-500">{t(config.badgeDescKey)}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            {t(config.titleLabelKey)}
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t(config.titlePlaceholderKey)}
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            {t(config.contentLabelKey)}
            <span className="font-normal text-slate-400 ml-1">({t("common.details")})</span>
          </label>
          <textarea
            rows={config.contentRows}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t(config.contentPlaceholderKey)}
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            {t(config.notesLabelKey)}
            {config.notesShowDetailsHint ? (
              <span className="font-normal text-slate-400 ml-1">({t("common.details")})</span>
            ) : null}
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t(config.notesPlaceholderKey)}
            className={inputClass}
          />
        </div>

        <DurationField
          value={duration}
          onChange={setDuration}
          language={language}
          accentRingClass={config.durationAccentRingClass}
          badgeClass={config.durationBadgeClass}
          presets={config.durationPresets}
        />

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              if (!title.trim()) return;
              onSave({
                title,
                content,
                notes,
                duration: durationInputToSeconds(duration),
              });
            }}
          >
            {t("common.save")}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
