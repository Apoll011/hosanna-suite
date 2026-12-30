/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import {
  Button,
  ConfirmDialog,
  Drawer,
  Input,
  SpringDropdown,
  useFocusTrap,
  usePresence,
} from "@hosanna/ui";
import {
  CalendarDays,
  Clock,
  Clock3,
  ExternalLink,
  FileText,
  MapPin,
  Minus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useId, useRef, useState } from "react";

import {
  buildEventDraft,
  clampDuration,
  DURATION_MAX,
  DURATION_MIN,
  DURATION_PRESETS,
  EVENT_COLOR_CLASSES,
  EVENT_COLOR_OPTIONS,
  isDraftDirty,
  NOTES_MAX,
  type EventDraft,
  type EventDraftDefaults,
} from "./eventFormModel";

export type EventEditorMode = "create" | "edit";

interface EventEditorPanelProps {
  isOpen: boolean;
  mode: EventEditorMode;
  embedded?: boolean;
  initial?: Partial<EventDraft>;
  defaults: EventDraftDefaults;
  eventTypes: string[];
  onClose: () => void;
  onSubmit: (draft: EventDraft) => Promise<void> | void;
  onDelete?: () => void;
  onOpenEvent?: () => void;
  isDeleting?: boolean;
}

const SectionHeader: React.FC<{ icon: React.ReactNode; title: string }> = ({ icon, title }) => (
  <div className="flex items-center gap-2">
    <span
      aria-hidden="true"
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-m3-primary/10 text-m3-primary"
    >
      {icon}
    </span>
    <p className="text-[13px] font-bold leading-tight text-m3-text/80">{title}</p>
  </div>
);

function useIsNarrow(): boolean {
  const [narrow, setNarrow] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 1023px)").matches : false,
  );
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)");
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return narrow;
}

export const EventEditorPanel: React.FC<EventEditorPanelProps> = ({
  isOpen,
  mode,
  embedded = false,
  initial,
  defaults,
  eventTypes,
  onClose,
  onSubmit,
  onDelete,
  onOpenEvent,
  isDeleting = false,
}) => {
  const { t } = useI18n();
  const titleId = useId();
  const colorLabelId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const mounted = usePresence(isOpen, 220);
  const narrow = useIsNarrow();
  const useDrawer = !embedded && narrow;

  const [draft, setDraft] = useState<EventDraft>(() => buildEventDraft(initial, defaults));
  const [baseline] = useState<EventDraft>(() => buildEventDraft(initial, defaults));
  const [titleTouched, setTitleTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  useFocusTrap(isOpen && useDrawer && mounted, panelRef, { focusPanel: false });

  useEffect(() => {
    if (!isOpen) return;
    restoreFocusRef.current = (document.activeElement as HTMLElement | null) ?? null;
    const frame = requestAnimationFrame(() => titleRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  const dirty = isDraftDirty(draft, baseline);
  const titleIsEmpty = draft.title.trim().length === 0;
  const showTitleError = titleTouched && titleIsEmpty;

  const restoreFocus = useCallback(() => {
    const target = restoreFocusRef.current;
    if (target && typeof target.focus === "function") {
      requestAnimationFrame(() => target.focus());
    }
  }, []);

  const requestClose = useCallback(() => {
    if (submitting) return;
    if (dirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
    restoreFocus();
  }, [dirty, onClose, restoreFocus, submitting]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || confirmDiscardOpen) return;
      requestClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmDiscardOpen, isOpen, requestClose]);

  const handleDiscard = () => {
    setConfirmDiscardOpen(false);
    onClose();
    restoreFocus();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTitleTouched(true);
    if (titleIsEmpty || submitting || isDeleting) return;
    setSubmitting(true);
    try {
      await onSubmit(draft);
      restoreFocus();
    } catch {
      return;
    } finally {
      setSubmitting(false);
    }
  };

  if (!mounted) return null;

  const typeOptions = Array.from(new Set([...eventTypes, draft.type].filter(Boolean)));

  const panel = (
    <div
      ref={panelRef}
      role={useDrawer ? undefined : "dialog"}
      aria-modal={undefined}
      aria-labelledby={useDrawer ? undefined : titleId}
      tabIndex={useDrawer ? undefined : -1}
      className={
        useDrawer
          ? "flex flex-col"
          : embedded
            ? "planning-page-enter flex h-full min-h-0 w-full min-w-0 flex-col bg-m3-card outline-none"
            : "planning-page-enter flex w-[380px] shrink-0 flex-col border-l border-m3-border bg-m3-card outline-none xl:w-[420px]"
      }
    >
      {!useDrawer && (
        <header className="flex items-start justify-between gap-3 border-b border-m3-border px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-label">
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-m3-primary" aria-hidden="true" />
              <span className="truncate">{t("common.agenda")}</span>
            </p>
            <h2 id={titleId} className="mt-1 text-title text-m3-text">
              {mode === "edit" ? t("agenda.editEvent") : t("agenda.newEvent")}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {mode === "edit" && onOpenEvent && (
              <button
                type="button"
                onClick={onOpenEvent}
                aria-label={t("calendar.openEvent")}
                title={t("calendar.openEvent")}
                className="-my-1 cursor-pointer rounded-md p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={requestClose}
              aria-label={t("common.close")}
              title={t("common.close")}
              className="-my-1 -mr-1 shrink-0 cursor-pointer rounded-md p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </header>
      )}

      <form onSubmit={(event) => void handleSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <div className="custom-scrollbar min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <section className="space-y-2.5">
            <SectionHeader
              icon={<FileText className="h-3.5 w-3.5" />}
              title={t("agenda.information")}
            />
            <Input
              ref={titleRef}
              label={t("agenda.eventTitle")}
              placeholder={t("agenda.eventTitlePlaceholder")}
              value={draft.title}
              onChange={(event) => {
                setDraft((current) => ({ ...current, title: event.target.value }));
                if (titleTouched) setTitleTouched(false);
              }}
              onBlur={() => setTitleTouched(true)}
              error={showTitleError ? t("agenda.eventTitleRequired") : undefined}
              required
            />

            <div className="space-y-1.5">
              <span className="text-label">{t("agenda.type")}</span>
              <SpringDropdown
                ariaLabel={t("agenda.type")}
                options={typeOptions.map((type) => ({ id: type, label: type }))}
                mode="single"
                selected={draft.type}
                onChange={(type) => setDraft((current) => ({ ...current, type }))}
                className="w-full"
              />
            </div>

            <div>
              <span id={colorLabelId} className="mb-1.5 ml-1 block text-label">
                {t("calendar.color")}
              </span>
              <div
                role="group"
                aria-labelledby={colorLabelId}
                className="mt-1 flex items-center gap-2"
              >
                {EVENT_COLOR_OPTIONS.map((color) => {
                  const isSelected = (draft.color ?? "blue") === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      aria-label={t("calendar.eventColor", {
                        color: t(`calendar.colors.${color}`),
                      })}
                      aria-pressed={isSelected}
                      onClick={() => setDraft((current) => ({ ...current, color }))}
                      className={`size-6 cursor-pointer rounded-full transition-transform ${EVENT_COLOR_CLASSES[color]} ${
                        isSelected
                          ? "scale-110 ring-2 ring-m3-primary ring-offset-2"
                          : "opacity-80 hover:scale-105 hover:opacity-100"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          <section className="space-y-2.5">
            <SectionHeader
              icon={<Clock className="h-3.5 w-3.5" />}
              title={t("agenda.scheduling")}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                type="date"
                label={t("common.date")}
                value={draft.date}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, date: event.target.value }))
                }
                required
              />
              <Input
                type="time"
                label={t("agenda.time")}
                value={draft.time}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, time: event.target.value }))
                }
                required
              />
            </div>

            <div>
              <label htmlFor="event-editor-duration" className="mb-1.5 ml-1 block text-label">
                {t("agenda.duration")}
              </label>
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Clock3
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-m3-secondary"
                    aria-hidden="true"
                  />
                  <input
                    id="event-editor-duration"
                    type="number"
                    min={DURATION_MIN}
                    max={DURATION_MAX}
                    step={5}
                    value={draft.durationMinutes}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        durationMinutes: clampDuration(Number(event.target.value)),
                      }))
                    }
                    className="h-11 w-full rounded-md border border-m3-border bg-m3-sidebar pl-10 pr-3 text-sm font-semibold text-m3-text transition-colors focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-m3-secondary">
                    {t("calendar.minutesUnit")}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((current) => ({
                        ...current,
                        durationMinutes: clampDuration(current.durationMinutes - 15),
                      }))
                    }
                    disabled={draft.durationMinutes <= DURATION_MIN}
                    aria-label={t("agenda.decreaseDuration")}
                    title={t("agenda.decreaseDuration")}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-m3-border text-m3-secondary transition-colors hover:border-m3-primary/50 hover:text-m3-primary focus-visible:outline-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((current) => ({
                        ...current,
                        durationMinutes: clampDuration(current.durationMinutes + 15),
                      }))
                    }
                    disabled={draft.durationMinutes >= DURATION_MAX}
                    aria-label={t("agenda.increaseDuration")}
                    title={t("agenda.increaseDuration")}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-m3-border text-m3-secondary transition-colors hover:border-m3-primary/50 hover:text-m3-primary focus-visible:outline-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {DURATION_PRESETS.map((minutes) => {
                  const active = draft.durationMinutes === minutes;
                  return (
                    <button
                      key={minutes}
                      type="button"
                      onClick={() =>
                        setDraft((current) => ({ ...current, durationMinutes: minutes }))
                      }
                      className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-bold transition-colors ${
                        active
                          ? "border-m3-primary bg-m3-primary text-m3-on-primary"
                          : "border-m3-border text-m3-secondary hover:border-m3-primary/40 hover:text-m3-primary"
                      }`}
                    >
                      {t("agenda.minutes", { minutes })}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="space-y-2.5">
            <SectionHeader
              icon={<MapPin className="h-3.5 w-3.5" />}
              title={t("calendar.locationAndNotes")}
            />
            <Input
              label={`${t("agenda.location")} (${t("agenda.optional")})`}
              placeholder={t("agenda.locationPlaceholder")}
              icon={<MapPin className="h-4 w-4" />}
              value={draft.location}
              onChange={(event) =>
                setDraft((current) => ({ ...current, location: event.target.value }))
              }
            />

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="event-editor-notes" className="text-label ml-1">
                  {t("agenda.notes")}{" "}
                  <span className="font-normal text-m3-secondary">({t("agenda.optional")})</span>
                </label>
                <span className="text-[10px] text-m3-secondary tabular-nums">
                  {draft.notes.length}/{NOTES_MAX}
                </span>
              </div>
              <textarea
                id="event-editor-notes"
                value={draft.notes}
                maxLength={NOTES_MAX}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, notes: event.target.value }))
                }
                placeholder={t("agenda.notesPlaceholder")}
                rows={3}
                className="w-full resize-none rounded-md border border-m3-border bg-m3-sidebar p-3 text-sm font-semibold text-m3-text transition-colors placeholder:text-m3-input focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
              />
            </div>
          </section>

          {mode === "edit" && onDelete ? (
            <section className="border-t border-m3-border/60 pt-4">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={<Trash2 className="h-4 w-4" />}
                onClick={onDelete}
                disabled={submitting || isDeleting}
                className="text-m3-danger hover:bg-m3-danger/10 hover:text-m3-danger"
              >
                {t("eventDetail.deleteEvent")}
              </Button>
            </section>
          ) : null}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-m3-border bg-m3-sidebar/40 px-4 py-3 sm:px-5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={requestClose}
            disabled={submitting}
          >
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={titleIsEmpty || submitting || isDeleting}
            isLoading={submitting}
          >
            {mode === "edit" ? t("common.save") : t("agenda.createEvent")}
          </Button>
        </footer>
      </form>

      <ConfirmDialog
        isOpen={confirmDiscardOpen}
        onClose={() => setConfirmDiscardOpen(false)}
        onConfirm={handleDiscard}
        title={t("agenda.unsaved.title")}
        message={t("agenda.unsaved.message")}
        confirmText={t("agenda.unsaved.confirm")}
        cancelText={t("agenda.unsaved.cancel")}
      />
    </div>
  );

  if (!useDrawer) return panel;

  return (
    <Drawer
      isOpen={isOpen}
      onClose={requestClose}
      title={mode === "edit" ? t("agenda.editEvent") : t("agenda.newEvent")}
      subtitle={t("common.agenda")}
      closeLabel={t("common.close")}
      size="md"
    >
      <div className="-mx-6 -my-5 flex flex-col">
        <div className="flex flex-col">{panel}</div>
      </div>
    </Drawer>
  );
};
