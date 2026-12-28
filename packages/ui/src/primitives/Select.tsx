// SPDX-License-Identifier: AGPL-3.0-only
import { ChevronDown } from "lucide-react";
import React, { useId } from "react";
import { cn } from "../utils/cn";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Select = React.memo(
  React.forwardRef<HTMLSelectElement, SelectProps>(
    ({ label, error, helperText, className = "", id, children, ...props }, ref) => {
      const generatedId = useId();
      const selectId = id ?? generatedId;
      const errorId = error ? `${selectId}-error` : undefined;
      const helperId = helperText && !error ? `${selectId}-helper` : undefined;

      return (
        <div className="w-full flex flex-col gap-1.5">
          {label && (
            <label htmlFor={selectId} className="text-label ml-0.5">
              {label}
            </label>
          )}
          <div className="relative flex items-center">
            <select
              id={selectId}
              ref={ref}
              aria-invalid={error ? true : undefined}
              aria-describedby={errorId || helperId}
              className={cn(
                "w-full appearance-none rounded-[var(--radius-md)] border bg-m3-card text-m3-text text-sm pl-3.5 pr-9 py-2 min-h-10 transition-colors focus:outline-none focus:ring-2 focus:ring-m3-primary/25 focus:border-m3-primary disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer",
                error
                  ? "border-m3-danger/50 focus:border-m3-danger focus:ring-m3-danger/20"
                  : "border-m3-control-border hover:border-m3-primary/40",
                className,
              )}
              {...props}
            >
              {children}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 h-4 w-4 text-m3-secondary"
              aria-hidden="true"
            />
          </div>
          {error && (
            <span id={errorId} className="text-xs text-m3-danger font-medium" role="alert">
              {error}
            </span>
          )}
          {helperText && !error && (
            <span id={helperId} className="text-caption">
              {helperText}
            </span>
          )}
        </div>
      );
    },
  ),
);

Select.displayName = "Select";
