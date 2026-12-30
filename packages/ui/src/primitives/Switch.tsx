// SPDX-License-Identifier: AGPL-3.0-only
import React, { useId } from "react";
import { cn } from "../utils/cn";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  size?: "sm" | "md";
  id?: string;
  name?: string;
  className?: string;
  "aria-label"?: string;
}

export const Switch: React.FC<SwitchProps> = ({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  size = "md",
  id,
  className,
  "aria-label": ariaLabel,
}) => {
  const generatedId = useId();
  const switchId = id ?? generatedId;
  const descId = description ? `${switchId}-desc` : undefined;

  const trackSize = size === "sm" ? "h-5 w-9" : "h-6 w-11";
  const thumbSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  const thumbTranslate =
    size === "sm"
      ? checked
        ? "translate-x-4"
        : "translate-x-0.5"
      : checked
        ? "translate-x-5"
        : "translate-x-0.5";

  const control = (
    <button
      id={switchId}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={!label ? ariaLabel : undefined}
      aria-describedby={descId}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-50",
        trackSize,
        checked ? "bg-m3-primary" : "bg-m3-border",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none inline-block rounded-full bg-m3-card shadow-sm transition-transform duration-150 [transition-timing-function:var(--ease-out)]",
          thumbSize,
          thumbTranslate,
        )}
      />
    </button>
  );

  if (!label && !description) {
    return <span className={cn("inline-flex min-h-10 items-center", className)}>{control}</span>;
  }

  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <div className="min-w-0 flex-1">
        {label && (
          <label
            htmlFor={switchId}
            className={cn(
              "block text-sm font-medium text-m3-text",
              disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
            )}
          >
            {label}
          </label>
        )}
        {description && (
          <p id={descId} className="text-muted mt-0.5">
            {description}
          </p>
        )}
      </div>
      <span className="inline-flex min-h-10 shrink-0 items-center">{control}</span>
    </div>
  );
};
