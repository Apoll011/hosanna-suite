// SPDX-License-Identifier: AGPL-3.0-only
import React, { useId } from "react";
import { sharedUiT, type Interpolation, type Language } from "../utils/i18n";

export function secondsToDurationInput(seconds?: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds || 0)) : 0;
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

export function durationInputToSeconds(value: string): number {
  const normalized = value.trim();
  if (!normalized) return 0;

  if (!normalized.includes(":")) {
    const raw = parseInt(normalized.replace(/\D/g, ""), 10);
    return Number.isFinite(raw) && raw > 0 ? raw * 60 : 0;
  }

  const [minutesRaw, secondsRaw = "0"] = normalized.split(":");
  const minutes = Number(minutesRaw.replace(/\D/g, "") || "0");
  const seconds = Number(secondsRaw.replace(/\D/g, "") || "0");

  if (!Number.isFinite(minutes) || !Number.isFinite(seconds)) return 0;
  return Math.max(0, minutes * 60 + seconds);
}

export function formatHumanDuration(
  seconds: number,
  t: (key: string, vars?: Interpolation) => string = sharedUiT(),
): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return t("settings.general.seg", { count: secs });
  if (secs === 0) return t("settings.general.min", { count: mins });
  return t("settings.general.minAndSeg", { min: mins, sec: secs });
}

export interface DurationPreset {
  label: string;
  sec: number;
}

export interface DurationFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  icon?: React.ReactNode;
  accentRingClass?: string;
  badgeClass?: string;
  presets?: DurationPreset[];
  disabled?: boolean;
  placeholder?: string;
  language?: Language;
}

export const DurationField: React.FC<DurationFieldProps> = ({
  value,
  onChange,
  label,
  icon,
  accentRingClass = "focus:ring-m3-primary/40",
  badgeClass = "text-m3-secondary bg-m3-sidebar border-m3-border",
  presets,
  disabled = false,
  placeholder = "00:00",
  language,
}) => {
  const t = sharedUiT(language);
  const inputId = useId();
  const seconds = durationInputToSeconds(value);
  const resolvedLabel = label ?? t("serviceModals.duration.label");

  const handleBlur = () => {
    onChange(secondsToDurationInput(seconds));
  };

  return (
    <div className="space-y-2.5 rounded-lg border border-m3-border bg-m3-sidebar/20 p-3">
      <div className="flex items-center justify-between">
        <label htmlFor={inputId} className="text-label flex items-center gap-1.5">
          {icon}
          {resolvedLabel}
        </label>
        <span className={`rounded-md border px-2 py-1 text-xs font-semibold tabular-nums ${badgeClass}`}>
          {formatHumanDuration(seconds, t)}
        </span>
      </div>

      <input
        type="text"
        id={inputId}
        value={value}
        disabled={disabled}
        inputMode="numeric"
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={handleBlur}
        className={`h-11 w-full rounded-md border border-m3-border bg-m3-card px-3 text-center text-base font-semibold tabular-nums text-m3-text placeholder:text-m3-secondary focus:border-m3-primary focus:outline-none focus:ring-2 ${accentRingClass} disabled:opacity-60 transition-colors`}
      />

      {presets && presets.length > 0 && !disabled && (
        <div className="flex items-center gap-1.5 pt-0.5">
          <span className="text-caption shrink-0">
            {t("settings.general.suggestions")}
          </span>
          <div className="flex flex-wrap gap-1">
            {presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChange(secondsToDurationInput(preset.sec))}
                className="min-h-9 rounded-md border border-m3-border bg-m3-card px-3 text-xs font-semibold tabular-nums text-m3-secondary transition-colors hover:border-m3-primary/40 hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
