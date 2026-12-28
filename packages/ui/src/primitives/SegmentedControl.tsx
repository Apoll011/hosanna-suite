import React from "react";

export interface SegmentedControlItem<Value extends string> {
  value: Value;
  label: string;
  ariaLabel?: string;
  icon?: React.ReactNode;
}

export interface SegmentedControlProps<Value extends string> {
  items: readonly SegmentedControlItem<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  "aria-label": string;
  iconOnly?: boolean;
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedControl<Value extends string>({
  items,
  value,
  onChange,
  "aria-label": ariaLabel,
  iconOnly = false,
  fullWidth = false,
  className = "",
}: SegmentedControlProps<Value>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex h-10 shrink-0 items-center border-b border-m3-border ${className}`}
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            aria-label={item.ariaLabel}
            aria-pressed={selected}
            title={item.ariaLabel ?? item.label}
            onClick={() => onChange(item.value)}
            className={`relative inline-flex h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-t-md px-3 text-xs font-semibold transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary sm:text-sm ${
              fullWidth ? "flex-1" : ""
            } ${
              selected
                ? "bg-m3-card text-m3-primary after:absolute after:bottom-0 after:left-3 after:right-3 after:h-0.5 after:rounded-full after:bg-m3-primary"
                : "text-m3-secondary hover:bg-m3-hover/60 hover:text-m3-text"
            }`}
          >
            {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
            <span className={iconOnly ? "sr-only" : undefined}>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
