// SPDX-License-Identifier: AGPL-3.0-only
import type { ExplorerOpenBehavior } from "@/src/lib/studioSettings";
import { Check } from "lucide-react";
import React from "react";

export interface SelectionCheckboxProps {
  checked: boolean;
  label: string;
  hasAnySelection?: boolean;
  openBehavior?: ExplorerOpenBehavior;
  compact?: boolean;
  onToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
}

export const SelectionCheckbox: React.FC<SelectionCheckboxProps> = ({
  checked,
  label,
  hasAnySelection = false,
  openBehavior = "single",
  compact = false,
  onToggle,
  className = "",
}) => {
  const visibilityClass =
    checked || hasAnySelection
      ? "opacity-100"
      : openBehavior === "single"
        ? "opacity-75 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
        : "hover-reveal";

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle(e);
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.stopPropagation();
        }
      }}
      onDragStart={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      className={`inline-flex items-center justify-center shrink-0 rounded-md transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary ${
        compact ? "w-7 h-7" : "w-8 h-8"
      } ${visibilityClass} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`flex items-center justify-center rounded-[5px] border transition-colors ${
          compact ? "w-4 h-4" : "w-4.5 h-4.5"
        } ${
          checked
            ? "bg-m3-primary border-m3-primary text-m3-on-primary shadow-xs"
            : "bg-m3-card/95 border-m3-control-border text-transparent hover:border-m3-primary"
        }`}
      >
        <Check className={`${compact ? "w-3 h-3" : "w-3.5 h-3.5"} stroke-[2.75]`} />
      </span>
    </button>
  );
};
