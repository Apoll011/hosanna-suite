// SPDX-License-Identifier: AGPL-3.0-only
import { Button, Input, Modal, SpringDropdown } from "@hosanna/ui";
import {
  Calendar,
  Clock,
  Clock3,
  FileText,
  Info,
  Layers,
  MapPin,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import type { EventFormValue, Service } from "../../interfaces";
import type { TEventColor } from "../../types";
import { calendarT } from "../../utils/locale";
import { ServiceLinkField, serviceTotalMinutes } from "./service-link-field";

const SectionHeader: React.FC<{
  icon: React.ReactNode;
  title: string;
  hint?: string;
}> = ({ icon, title, hint }) => (
  <div className="flex items-start gap-2.5">
    <div className="mt-0.5 w-6 h-6 shrink-0 rounded-lg bg-m3-primary/10 text-m3-primary flex items-center justify-center">
      {icon}
    </div>
    <div>
      <p className="text-[13px] font-bold text-m3-text/80 leading-tight">{title}</p>
      {hint && <p className="text-[11px] font-medium text-m3-secondary mt-0.5">{hint}</p>}
    </div>
  </div>
);

const FieldLabel: React.FC<{ htmlFor: string; children: React.ReactNode }> = ({
  htmlFor,
  children,
}) => (
  <label htmlFor={htmlFor} className="block text-label ml-1 mb-1.5">
    {children}
  </label>
);

const fieldInputClass =
  "w-full h-11 pl-10 pr-3 bg-m3-sidebar border border-m3-border rounded-md text-sm font-semibold focus:outline-none focus:border-m3-primary transition-colors";

const IconButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "default" | "danger";
  }
> = ({ className = "", variant = "default", ...props }) => (
  <button
    type="button"
    className={`w-9 h-9 shrink-0 rounded-lg border flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer ${
      variant === "danger"
        ? "border-red-200 dark:border-red-900/60 text-m3-danger hover:bg-m3-danger/10"
        : "border-m3-border text-m3-secondary hover:border-m3-primary/50 hover:text-m3-primary"
    } ${className}`}
    {...props}
  />
);

const EVENT_TYPE_PRESET_KEYS = [
  "agenda.eventTypes.sundayService",
  "agenda.eventTypes.bibleStudy",
  "agenda.eventTypes.prayerService",
  "agenda.eventTypes.worshipRehearsal",
  "agenda.eventTypes.specialEvent",
  "agenda.eventTypes.teamMeeting",
];

const EVENT_COLOR_OPTIONS: TEventColor[] = [
  "blue",
  "green",
  "red",
  "yellow",
  "purple",
  "orange",
  "gray",
];

const EVENT_COLOR_CLASSES: Record<TEventColor, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  yellow: "bg-amber-400",
  purple: "bg-purple-500",
  orange: "bg-orange-500",
  gray: "bg-neutral-500",
};

const DURATION_PRESETS = [30, 45, 60, 90, 120];
const NOTES_MAX = 500;

export interface EventFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (value: EventFormValue) => void | Promise<void>;
  onDelete?: () => void;
  initial?: Partial<EventFormValue>;
  title?: string;
  submitLabel?: string;
  services?: Service[];
  servicesLoading?: boolean;
  usualStartTime?: string;
  defaultType?: string;
  eventTypes?: string[];
  locale?: string;
}

const emptyEventForm = (
  initial: Partial<EventFormValue> | undefined,
  usualStartTime: string,
  defaultType: string,
): EventFormValue => {
  return {
    title: initial?.title ?? "",
    type: initial?.type ?? defaultType,
    date: initial?.date ?? new Date().toISOString().slice(0, 10),
    time: initial?.time ?? usualStartTime,
    durationMinutes: initial?.durationMinutes ?? 90,
    location: initial?.location ?? "",
    notes: initial?.notes ?? "",
    color: initial?.color ?? "blue",
    linkedServiceId: initial?.linkedServiceId ?? null,
  };
};

export const EventFormModal: React.FC<EventFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  onDelete,
  initial,
  title,
  submitLabel,
  services = [],
  servicesLoading = false,
  usualStartTime = "10:00",
  defaultType: configuredDefaultType,
  eventTypes: configuredEventTypes,
  locale,
}) => {
  const t = calendarT(locale);
  const resolvedTitle = title ?? t("agenda.newEvent");
  const resolvedSubmitLabel = submitLabel ?? t("common.save");
  const eventTypes = configuredEventTypes ?? EVENT_TYPE_PRESET_KEYS.map((key) => t(key));
  const defaultType =
    eventTypes[0] ?? configuredDefaultType ?? t("agenda.eventTypes.sundayService");
  const [form, setForm] = useState<EventFormValue>(() =>
    emptyEventForm(initial, usualStartTime, defaultType),
  );
  const [titleTouched, setTitleTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(emptyEventForm(initial, usualStartTime, defaultType));
      setTitleTouched(false);
    }
  }, [isOpen, initial, usualStartTime, defaultType]);

  const titleIsEmpty = form.title.trim().length === 0;
  const showTitleError = titleTouched && titleIsEmpty;
  const eventTypeOptions = Array.from(
    new Set([...eventTypes, defaultType, form.type].filter(Boolean)),
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTitleTouched(true);
    if (titleIsEmpty || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onSubmit(form);
    } catch {
      return;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectService = (serviceId: string | null) => {
    if (!serviceId) {
      setForm((f) => ({ ...f, linkedServiceId: null }));
      return;
    }
    const service = services.find((s) => s.id === serviceId);
    if (!service) {
      setForm((f) => ({ ...f, linkedServiceId: serviceId }));
      return;
    }
    setForm((f) => {
      const nextTitle = f.title.trim().length === 0 ? service.name : f.title;
      const nextDate = service.date ? service.date.slice(0, 10) : f.date;
      const nextDuration = service.elements?.length
        ? serviceTotalMinutes(service)
        : f.durationMinutes;
      return {
        ...f,
        linkedServiceId: serviceId,
        type: configuredDefaultType || f.type,
        title: nextTitle,
        date: nextDate,
        durationMinutes: nextDuration,
      };
    });
  };

  const adjustDuration = (delta: number) => {
    setForm((f) => ({
      ...f,
      durationMinutes: Math.max(5, Math.min(720, f.durationMinutes + delta)),
    }));
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={resolvedTitle}
      maxWidth="xl"
      dataTour="create-event-modal"
    >
      <form
        onSubmit={(event) => void handleSubmit(event)}
        aria-busy={isSubmitting}
        className="space-y-7 pt-1"
      >
        {/* Linked Service */}
        <section className="space-y-2.5">
          <SectionHeader
            icon={<Layers className="w-3.5 h-3.5" />}
            title={t("agenda.linkedService")}
            hint={t("agenda.linkedServiceHint")}
          />
          <ServiceLinkField
            services={services}
            isLoading={servicesLoading}
            value={form.linkedServiceId}
            onChange={handleSelectService}
            locale={locale}
          />
        </section>

        {/* Basic Information */}
        <section className="space-y-2.5">
          <SectionHeader
            icon={<FileText className="w-3.5 h-3.5" />}
            title={t("agenda.information")}
          />
          <div>
            <Input
              label={t("agenda.eventTitle")}
              placeholder={t("agenda.eventTitlePlaceholder")}
              icon={<FileText className="w-4 h-4" />}
              value={form.title}
              onChange={(e) => {
                setForm((f) => ({ ...f, title: e.target.value }));
                if (titleTouched) setTitleTouched(false);
              }}
              onBlur={() => setTitleTouched(true)}
              required
            />
            {showTitleError && (
              <p className="flex items-center gap-1 text-[11px] font-semibold text-m3-danger mt-1.5 ml-1">
                <Info className="w-3 h-3" /> {t("agenda.eventTitleRequired")}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="text-label">{t("agenda.type")}</span>
            <SpringDropdown
              ariaLabel={t("agenda.type")}
              options={eventTypeOptions.map((type) => ({ id: type, label: type }))}
              mode="single"
              selected={form.type}
              onChange={(type) => setForm((current) => ({ ...current, type }))}
              className="w-full"
            />
          </div>

          {/* Color Picker */}
          <div>
            <span id="event-color-label" className="block text-label ml-1 mb-1.5">
              {t("calendar.color")}
            </span>
            <div
              role="group"
              aria-labelledby="event-color-label"
              className="flex items-center gap-2 mt-1"
            >
              {EVENT_COLOR_OPTIONS.map((c) => {
                const isSelected = (form.color ?? "blue") === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={t("calendar.eventColor", { color: t(`calendar.colors.${c}`) })}
                    aria-pressed={isSelected}
                    onClick={() => setForm((f) => ({ ...f, color: c }))}
                    className={`size-6 rounded-full transition-transform cursor-pointer ${
                      EVENT_COLOR_CLASSES[c]
                    } ${
                      isSelected
                        ? "ring-2 ring-offset-2 ring-m3-primary scale-110"
                        : "hover:scale-105 opacity-80 hover:opacity-100"
                    }`}
                    title={c}
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* Date and Time */}
        <section className="space-y-2.5">
          <SectionHeader icon={<Clock className="w-3.5 h-3.5" />} title={t("agenda.scheduling")} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="event-date">{t("common.date")}</FieldLabel>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-m3-secondary pointer-events-none" />
                <input
                  id="event-date"
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                  required
                  className={fieldInputClass}
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="event-time">{t("agenda.time")}</FieldLabel>
              <div className="relative">
                <Clock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-m3-secondary pointer-events-none" />
                <input
                  id="event-time"
                  type="time"
                  value={form.time}
                  onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))}
                  required
                  className={fieldInputClass}
                />
              </div>
            </div>
          </div>

          {/* Duration */}
          <div>
            <FieldLabel htmlFor="event-duration">{t("agenda.duration")}</FieldLabel>
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Clock3 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-m3-secondary pointer-events-none" />
                <input
                  id="event-duration"
                  type="number"
                  min={5}
                  max={720}
                  step={5}
                  value={form.durationMinutes}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      durationMinutes: Math.max(5, Number(e.target.value) || 0),
                    }))
                  }
                  className={fieldInputClass}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-m3-secondary pointer-events-none">
                  {t("calendar.minutesUnit")}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <IconButton
                  onClick={() => adjustDuration(-15)}
                  disabled={form.durationMinutes <= 5}
                  title={t("agenda.decreaseDuration")}
                >
                  <Minus className="w-4 h-4" />
                </IconButton>
                <IconButton
                  onClick={() => adjustDuration(15)}
                  disabled={form.durationMinutes >= 720}
                  title={t("agenda.increaseDuration")}
                >
                  <Plus className="w-4 h-4" />
                </IconButton>
              </div>
            </div>

            {/* Presets */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {DURATION_PRESETS.map((mins) => {
                const active = form.durationMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, durationMinutes: mins }))}
                    className={`text-xs font-bold px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                      active
                        ? "bg-m3-primary text-white border-m3-primary"
                        : "border-m3-border text-m3-secondary hover:border-m3-primary/40 hover:text-m3-primary"
                    }`}
                  >
                    {t("agenda.minutes", { minutes: mins })}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Location & Notes */}
        <section className="space-y-2.5">
          <SectionHeader
            icon={<MapPin className="w-3.5 h-3.5" />}
            title={t("calendar.locationAndNotes")}
          />
          <div>
            <FieldLabel htmlFor="event-location">{t("agenda.location")}</FieldLabel>
            <div className="relative">
              <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-m3-secondary pointer-events-none" />
              <input
                id="event-location"
                type="text"
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                placeholder="e.g. Main Sanctuary"
                className={fieldInputClass}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between ml-1 mb-1.5">
              <label htmlFor="event-notes" className="text-label">
                Notes
              </label>
              <span className="text-[10px] text-m3-secondary">
                {form.notes.length}/{NOTES_MAX}
              </span>
            </div>
            <textarea
              id="event-notes"
              value={form.notes}
              maxLength={NOTES_MAX}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Additional information or instructions"
              rows={3}
              className="w-full p-3 bg-m3-sidebar border border-m3-border rounded-md text-sm font-semibold focus:outline-none focus:border-m3-primary transition-colors resize-none"
            />
          </div>
        </section>

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-m3-border">
          {onDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={<Trash2 className="w-4 h-4" />}
              onClick={onDelete}
              disabled={isSubmitting}
              className="text-m3-danger hover:text-m3-danger hover:bg-m3-danger/10"
            >
              Delete
            </Button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={titleIsEmpty || isSubmitting}
              isLoading={isSubmitting}
            >
              {resolvedSubmitLabel}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
