// SPDX-License-Identifier: AGPL-3.0-only
import React, { useState, type ReactNode } from "react";
import { Button } from "../../../primitives/Button";
import { Modal } from "../../../primitives/Modal";
import { sharedUiT, type Language } from "../../../utils/i18n";
import {
  durationInputToSeconds,
  formatHumanDuration,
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
  toneChipClass: string;
  icon: ReactNode;
  badgeTitleKey: string;
  badgeDescKey: string;
  titleLabelKey: string;
  titlePlaceholderKey: string;
  contentLabelKey: string;
  contentPlaceholderKey: string;
  contentRows: number;
  contentShowDetailsHint?: boolean;
  notesLabelKey: string;
  notesPlaceholderKey: string;
  durationPresets: DurationPreset[];
}

const fieldClass =
  "w-full rounded-md border border-m3-border bg-m3-card px-3 py-2 text-sm text-m3-text placeholder:text-m3-secondary/70 focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25";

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
            content,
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
      title={t(config.modalTitleKey)}
      maxWidth="xl"
      footer={footer}
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${config.toneChipClass}`}
          >
            {config.icon}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-m3-text">{t(config.badgeTitleKey)}</p>
            <p className="text-xs leading-relaxed text-m3-secondary">{t(config.badgeDescKey)}</p>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_15rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-label">{t(config.titleLabelKey)}</span>
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={t(config.titlePlaceholderKey)}
                className={fieldClass}
              />
            </label>

            <label className="flex flex-1 flex-col gap-1.5">
              <span className="text-label">
                {t(config.contentLabelKey)}
                {config.contentShowDetailsHint ? (
                  <span className="ml-1 font-normal normal-case text-m3-secondary/70">
                    ({t("common.details")})
                  </span>
                ) : null}
              </span>
              <textarea
                rows={config.contentRows}
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder={t(config.contentPlaceholderKey)}
                className={`${fieldClass} min-h-28 resize-y leading-relaxed`}
              />
            </label>
          </div>

          <div className="flex min-w-0 flex-col gap-4 sm:border-l sm:border-m3-border sm:pl-5">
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
                {config.durationPresets.map((preset) => (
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
                {t(config.notesLabelKey)}
                <span className="ml-1 font-normal normal-case text-m3-secondary/70">
                  ({t("common.details")})
                </span>
              </span>
              <textarea
                rows={4}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder={t(config.notesPlaceholderKey)}
                className={`${fieldClass} min-h-20 resize-y text-xs leading-relaxed`}
              />
            </label>
          </div>
        </div>
      </div>
    </Modal>
  );
};
