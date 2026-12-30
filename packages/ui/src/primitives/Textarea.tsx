// SPDX-License-Identifier: AGPL-3.0-only
import React, { useId } from "react";
import { cn } from "../utils/cn";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = React.memo(
  React.forwardRef<HTMLTextAreaElement, TextareaProps>(
    ({ label, error, helperText, className = "", id, rows = 3, ...props }, ref) => {
      const generatedId = useId();
      const textareaId = id ?? generatedId;
      const errorId = error ? `${textareaId}-error` : undefined;
      const helperId = helperText && !error ? `${textareaId}-helper` : undefined;

      return (
        <div className="w-full flex flex-col gap-1.5">
          {label && (
            <label htmlFor={textareaId} className="text-label ml-0.5">
              {label}
            </label>
          )}
          <textarea
            id={textareaId}
            ref={ref}
            rows={rows}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId || helperId}
            className={cn(
              "w-full rounded-[var(--radius-md)] border bg-m3-card text-m3-text text-sm px-3.5 py-2.5 transition-colors placeholder:text-m3-input focus:outline-none focus:ring-2 focus:ring-m3-primary/25 focus:border-m3-primary disabled:opacity-50 disabled:cursor-not-allowed",
              error
                ? "border-m3-danger/50 focus:border-m3-danger focus:ring-m3-danger/20"
                : "border-m3-control-border hover:border-m3-primary/40",
              className,
            )}
            {...props}
          />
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

Textarea.displayName = "Textarea";
