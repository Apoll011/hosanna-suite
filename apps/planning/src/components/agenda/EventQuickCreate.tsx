/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Button, Input, usePresence } from "@hosanna/ui";
import type { EventCreateRequest } from "@hosanna/calendar";
import { CalendarDays, Clock, Maximize2, Plus, X } from "lucide-react";
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import {
  buildEventDraft,
  clampDuration,
  type EventDraft,
  type EventDraftDefaults,
} from "./eventFormModel";

interface EventQuickCreateProps {
  open: boolean;
  request?: EventCreateRequest | null;
  defaults: EventDraftDefaults;
  onClose: () => void;
  onCreate: (draft: EventDraft) => Promise<void> | void;
  onExpand: (draft: EventDraft) => void;
}

const POPOVER_WIDTH = 320;
const ESTIMATED_HEIGHT = 300;
const VIEWPORT_GAP = 12;

interface AnchoredPosition {
  top: number;
  left: number;
  width: number;
}

function useAnchoredPosition(
  anchor: HTMLElement | null | undefined,
  open: boolean,
): AnchoredPosition | null {
  const [position, setPosition] = useState<AnchoredPosition | null>(null);

  useLayoutEffect(() => {
    if (!open) return;

    const compute = () => {
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const width = Math.min(POPOVER_WIDTH, viewportWidth - VIEWPORT_GAP * 2);

      if (!anchor) {
        setPosition({
          top: Math.max(VIEWPORT_GAP, Math.round(viewportHeight * 0.14)),
          left: Math.max(VIEWPORT_GAP, Math.round((viewportWidth - width) / 2)),
          width,
        });
        return;
      }

      const rect = anchor.getBoundingClientRect();
      let left = Math.min(rect.left, viewportWidth - width - VIEWPORT_GAP);
      left = Math.max(VIEWPORT_GAP, left);

      let top = rect.bottom + 8;
      if (top + ESTIMATED_HEIGHT > viewportHeight - VIEWPORT_GAP) {
        top = Math.max(VIEWPORT_GAP, rect.top - ESTIMATED_HEIGHT - 8);
      }

      setPosition({ top, left, width });
    };

    compute();
    window.addEventListener("scroll", compute, true);
    window.addEventListener("resize", compute);
    return () => {
      window.removeEventListener("scroll", compute, true);
      window.removeEventListener("resize", compute);
    };
  }, [anchor, open]);

  return position;
}

export const EventQuickCreate: React.FC<EventQuickCreateProps> = ({
  open,
  request,
  defaults,
  onClose,
  onCreate,
  onExpand,
}) => {
  const { t } = useI18n();
  const mounted = usePresence(open, 160);
  const containerRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const headingId = useId();

  const [draft, setDraft] = useState<EventDraft>(() => buildEventDraft(undefined, defaults));
  const [titleTouched, setTitleTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const position = useAnchoredPosition(request?.anchor, open && mounted);

  const [previousOpen, setPreviousOpen] = useState(open);
  const [previousRequest, setPreviousRequest] = useState(request);
  if (open !== previousOpen) {
    setPreviousOpen(open);
    if (open) {
      setDraft(buildEventDraft({ date: request?.date, time: request?.time }, defaults));
      setTitleTouched(false);
      setSubmitting(false);
    }
  }
  if (request !== previousRequest) {
    setPreviousRequest(request);
    if (open) {
      setDraft(buildEventDraft({ date: request?.date, time: request?.time }, defaults));
      setTitleTouched(false);
      setSubmitting(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    const active = document.activeElement as HTMLElement | null;
    restoreFocusRef.current =
      active && active !== document.body ? active : (request?.anchor ?? null);
  }, [open, request]);

  useEffect(() => {
    if (!open || !mounted) return;
    const frame = requestAnimationFrame(() => titleRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open, mounted]);

  const requestClose = useCallback(() => {
    onClose();
    const target = restoreFocusRef.current;
    if (target && typeof target.focus === "function") {
      requestAnimationFrame(() => target.focus());
    }
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (containerRef.current?.contains(target)) return;
      if (request?.anchor?.contains(target)) return;
      requestClose();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") requestClose();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, request?.anchor, requestClose]);

  if (!mounted || !position) return null;

  const titleIsEmpty = draft.title.trim().length === 0;
  const showTitleError = titleTouched && titleIsEmpty;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTitleTouched(true);
    if (titleIsEmpty || submitting) return;
    setSubmitting(true);
    try {
      await onCreate(draft);
    } catch {
      return;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={headingId}
      style={{ top: position.top, left: position.left, width: position.width }}
      className={`fixed z-50 rounded-xl border border-m3-border bg-m3-card p-3 shadow-lg [--hosanna-origin:top_left] ${
        open ? "hosanna-surface-enter" : "hosanna-surface-exit"
      }`}
      aria-hidden={!open}
      inert={!open}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id={headingId} className="text-label text-m3-text">
          {t("agenda.newEvent")}
        </h2>
        <button
          type="button"
          onClick={requestClose}
          aria-label={t("agenda.quickCreate.dismiss")}
          title={t("agenda.quickCreate.dismiss")}
          className="-m-1 shrink-0 cursor-pointer rounded-md p-1.5 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-2.5">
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

        <div className="grid grid-cols-2 gap-2">
          <Input
            type="date"
            label={t("common.date")}
            value={draft.date}
            onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
            required
          />
          <Input
            type="time"
            label={t("agenda.time")}
            value={draft.time}
            onChange={(event) => setDraft((current) => ({ ...current, time: event.target.value }))}
            required
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-caption inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {t("agenda.duration")}
          </span>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={5}
              max={720}
              step={5}
              value={draft.durationMinutes}
              aria-label={t("agenda.duration")}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  durationMinutes: clampDuration(Number(event.target.value)),
                }))
              }
              className="h-8 w-16 rounded-md border border-m3-border bg-m3-card px-2 text-right text-sm font-semibold text-m3-text tabular-nums focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
            />
            <span className="text-caption">{t("calendar.minutesUnit")}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Button
            type="submit"
            size="sm"
            variant="primary"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            disabled={submitting}
            isLoading={submitting}
            className="flex-1"
          >
            {t("agenda.createEvent")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            icon={<Maximize2 className="h-4 w-4" aria-hidden="true" />}
            onClick={() => {
              onExpand(draft);
            }}
            className="flex-1"
          >
            {t("agenda.quickCreate.expand")}
          </Button>
        </div>
      </form>

      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-m3-secondary">
        <CalendarDays className="h-3 w-3 shrink-0" aria-hidden="true" />
        {t("agenda.quickCreate.hint")}
      </p>
    </div>
  );
};
