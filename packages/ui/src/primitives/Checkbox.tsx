// SPDX-License-Identifier: AGPL-3.0-only
import { Check } from "lucide-react";
import React, { useId } from "react";
import { cn } from "../utils/cn";

export interface CheckboxProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type" | "onChange"
> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
}

export const Checkbox: React.FC<CheckboxProps> = ({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  id,
  className,
  ...props
}) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <label
      htmlFor={inputId}
      className={cn(
        "inline-flex min-h-10 items-start gap-2.5 select-none",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        className,
      )}
    >
      <span className="relative mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center">
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onCheckedChange(e.target.checked)}
          className="peer sr-only"
          {...props}
        />
        <span
          aria-hidden="true"
          className={cn(
            "flex h-5 w-5 items-center justify-center rounded-[var(--radius-sm)] border transition-colors duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-m3-primary",
            checked
              ? "border-m3-primary bg-m3-primary text-m3-on-primary"
              : "border-m3-control-border bg-m3-card hover:border-m3-primary/60",
          )}
        >
          {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
        </span>
      </span>
      {(label || description) && (
        <span className="min-w-0 pt-0.5">
          {label && <span className="block text-sm font-medium text-m3-text">{label}</span>}
          {description && <span className="block text-muted mt-0.5">{description}</span>}
        </span>
      )}
    </label>
  );
};
