/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import { availabilityApi } from "@hosanna/workspace-data/api";
import type {
  AvailabilityBlockout,
  AvailabilityRecurrence,
  AvailabilityRecurrenceConfig,
} from "@hosanna/workspace-data/types";
import { Button, Modal, SpringDropdown, type SpringDropdownOption } from "@hosanna/ui";
import { CalendarDays, Repeat } from "lucide-react";
import React, { useMemo, useState } from "react";

type FormState = {
  startDate: string;
  endDate: string;
  until: string;
  recurrence: AvailabilityRecurrence;
  weekdays: number[];
  nth: number;
  weekday: number;
  reason: string;
};

const NTH_OPTIONS = [1, 2, 3, 4, 5, -1];

function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

function formFrom(blockout: AvailabilityBlockout | null): FormState {
  if (!blockout) {
    return {
      startDate: todayKey(),
      endDate: todayKey(),
      until: "",
      recurrence: "none",
      weekdays: [],
      nth: 1,
      weekday: 0,
      reason: "",
    };
  }
  const config = blockout.recurrenceConfig ?? {};
  return {
    startDate: blockout.startDate,
    endDate: blockout.endDate,
    until: config.until ?? "",
    recurrence: blockout.recurrence,
    weekdays: config.weekdays ?? [],
    nth: config.nth ?? 1,
    weekday: config.weekday ?? 0,
    reason: blockout.reason ?? "",
  };
}

function weekdayLabel(weekday: number, locale: string): string {
  const label = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(
    new Date(2024, 0, 7 + weekday),
  );
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function BlockoutEditor({
  isOpen,
  memberId,
  blockout,
  onClose,
  onSaved,
  onDeleted,
}: {
  isOpen: boolean;
  memberId: string;
  blockout: AvailabilityBlockout | null;
  onClose: () => void;
  onSaved: (blockout: AvailabilityBlockout) => void;
  onDeleted: (id: string) => void;
}) {
  const { t, locale } = useI18n();
  const [form, setForm] = useState<FormState>(() => formFrom(blockout));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const recurrenceOptions = useMemo<SpringDropdownOption<AvailabilityRecurrence>[]>(
    () => [
      {
        id: "none",
        label: t("availability.editor.recurrenceNone"),
        icon: <CalendarDays className="h-3.5 w-3.5" />,
      },
      {
        id: "weekly",
        label: t("availability.editor.recurrenceWeekly"),
        icon: <Repeat className="h-3.5 w-3.5" />,
      },
      {
        id: "monthlyNthWeekday",
        label: t("availability.editor.recurrenceMonthly"),
        icon: <Repeat className="h-3.5 w-3.5" />,
      },
    ],
    [t],
  );

  const weekdayOptions = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => ({
        id: String(index),
        label: weekdayLabel(index, locale),
      })),
    [locale],
  );

  const nthOptions = useMemo(
    () =>
      NTH_OPTIONS.map((nth) => ({
        id: String(nth),
        label:
          nth === -1
            ? t("availability.editor.nthLast")
            : nth === 1
              ? t("availability.editor.nthFirst")
              : nth === 2
                ? t("availability.editor.nthSecond")
                : nth === 3
                  ? t("availability.editor.nthThird")
                  : nth === 4
                    ? t("availability.editor.nthFourth")
                    : t("availability.editor.nthFifth"),
      })),
    [t],
  );

  const buildInput = () => {
    if (!form.startDate) return null;
    if (form.recurrence === "none" && (!form.endDate || form.endDate < form.startDate)) {
      setError(t("availability.editor.invalidRange"));
      return null;
    }
    if (form.recurrence === "weekly" && form.weekdays.length === 0) {
      setError(t("availability.editor.weekdaysRequired"));
      return null;
    }
    const recurrenceConfig: AvailabilityRecurrenceConfig = {
      ...(form.recurrence === "weekly" ? { weekdays: form.weekdays } : {}),
      ...(form.recurrence === "monthlyNthWeekday" ? { nth: form.nth, weekday: form.weekday } : {}),
      ...(form.recurrence !== "none" && form.until ? { until: form.until } : {}),
    };
    return {
      memberId,
      startDate: form.startDate,
      endDate: form.recurrence === "none" ? form.endDate : form.startDate,
      recurrence: form.recurrence,
      recurrenceConfig,
      reason: form.reason.trim() || null,
    };
  };

  const save = async () => {
    const input = buildInput();
    if (!input) return;
    setError(null);
    setIsSaving(true);
    try {
      const saved = blockout
        ? await availabilityApi.update(blockout.id, {
            ...input,
            updatedAt: blockout.updatedAt ?? new Date().toISOString(),
          })
        : await availabilityApi.create(input);
      track(blockout ? "availability_blockout_updated" : "availability_blockout_created", {
        recurrence: input.recurrence,
        has_reason: Boolean(input.reason),
      });
      onSaved(saved);
      onClose();
    } catch {
      setError(t("availability.editor.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async () => {
    if (!blockout) return;
    setError(null);
    setIsDeleting(true);
    try {
      await availabilityApi.remove(blockout.id);
      track("availability_blockout_deleted");
      onDeleted(blockout.id);
      onClose();
    } catch {
      setError(t("availability.editor.deleteError"));
    } finally {
      setIsDeleting(false);
    }
  };

  const busy = isSaving || isDeleting;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={blockout ? t("availability.editor.editTitle") : t("availability.editor.createTitle")}
      footer={
        <>
          {blockout ? (
            <Button
              variant="ghost"
              className="mr-auto text-m3-danger hover:bg-m3-danger/10 hover:text-m3-danger"
              onClick={() => void remove()}
              isLoading={isDeleting}
              disabled={isSaving}
            >
              {t("availability.editor.delete")}
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t("availability.editor.cancel")}
          </Button>
          <Button onClick={() => void save()} isLoading={isSaving} disabled={isDeleting}>
            {isSaving ? t("availability.editor.saving") : t("availability.editor.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p className="rounded-lg border border-m3-danger/30 bg-m3-danger/10 px-3 py-2 text-xs font-medium text-m3-danger">
            {error}
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-label mb-1 block">{t("availability.editor.startDate")}</span>
            <input
              type="date"
              value={form.startDate}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  startDate: event.target.value,
                  endDate:
                    prev.recurrence === "none" && prev.endDate < event.target.value
                      ? event.target.value
                      : prev.endDate,
                }))
              }
              className="w-full rounded-md border border-m3-border bg-m3-card px-3 py-2.5 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
            />
          </label>
          {form.recurrence === "none" ? (
            <label className="block">
              <span className="text-label mb-1 block">{t("availability.editor.endDate")}</span>
              <input
                type="date"
                min={form.startDate}
                value={form.endDate}
                onChange={(event) => setForm((prev) => ({ ...prev, endDate: event.target.value }))}
                className="w-full rounded-md border border-m3-border bg-m3-card px-3 py-2.5 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
              />
            </label>
          ) : (
            <label className="block">
              <span className="text-label mb-1 block">{t("availability.editor.until")}</span>
              <input
                type="date"
                min={form.startDate}
                value={form.until}
                onChange={(event) => setForm((prev) => ({ ...prev, until: event.target.value }))}
                className="w-full rounded-md border border-m3-border bg-m3-card px-3 py-2.5 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
              />
            </label>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-m3-border bg-m3-sidebar/30 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-sm font-medium text-m3-text">
              {t("availability.editor.recurrence")}
            </p>
            <p className="text-caption mt-0.5">{t("availability.editor.recurrenceHint")}</p>
          </div>
          <SpringDropdown<AvailabilityRecurrence>
            mode="single"
            ariaLabel={t("availability.editor.recurrence")}
            options={recurrenceOptions}
            selected={form.recurrence}
            onChange={(recurrence) =>
              setForm((prev) => ({
                ...prev,
                recurrence,
                weekdays:
                  recurrence === "weekly" && prev.weekdays.length === 0
                    ? [new Date(`${prev.startDate}T00:00:00`).getDay()]
                    : prev.weekdays,
              }))
            }
            className="min-w-40"
          />
        </div>

        {form.recurrence === "weekly" ? (
          <div>
            <span className="text-label mb-1 block">{t("availability.editor.weekdays")}</span>
            <SpringDropdown
              mode="multiple"
              ariaLabel={t("availability.editor.weekdays")}
              options={weekdayOptions}
              selected={form.weekdays.map(String)}
              onChange={(selected) =>
                setForm((prev) => ({
                  ...prev,
                  weekdays: selected.map(Number).sort((a, b) => a - b),
                }))
              }
              allLabel={t("availability.editor.allWeekdays")}
              className="w-full"
            />
          </div>
        ) : null}

        {form.recurrence === "monthlyNthWeekday" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="text-label mb-1 block">{t("availability.editor.nth")}</span>
              <SpringDropdown
                mode="single"
                ariaLabel={t("availability.editor.nth")}
                options={nthOptions}
                selected={String(form.nth)}
                onChange={(value) => setForm((prev) => ({ ...prev, nth: Number(value) }))}
                className="w-full"
              />
            </div>
            <div>
              <span className="text-label mb-1 block">{t("availability.editor.weekday")}</span>
              <SpringDropdown
                mode="single"
                ariaLabel={t("availability.editor.weekday")}
                options={weekdayOptions}
                selected={String(form.weekday)}
                onChange={(value) => setForm((prev) => ({ ...prev, weekday: Number(value) }))}
                className="w-full"
              />
            </div>
          </div>
        ) : null}

        <label className="block">
          <span className="text-label mb-1 block">{t("availability.editor.reason")}</span>
          <input
            type="text"
            value={form.reason}
            maxLength={280}
            placeholder={t("availability.editor.reasonPlaceholder")}
            onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))}
            className="w-full rounded-md border border-m3-border bg-m3-card px-3 py-2.5 text-sm text-m3-text placeholder:text-m3-secondary/70 focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25"
          />
        </label>
      </div>
    </Modal>
  );
}
