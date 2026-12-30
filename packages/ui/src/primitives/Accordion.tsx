// SPDX-License-Identifier: AGPL-3.0-only
import { ChevronDown } from "lucide-react";
import React, { useId, useState } from "react";
import { cn } from "../utils/cn";

export interface AccordionProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

export const Accordion: React.FC<AccordionProps> = ({
  title,
  subtitle,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
  children,
  className,
}) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlledOpen ?? uncontrolledOpen;
  const contentId = useId();

  const handleToggle = () => {
    const next = !isOpen;
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onToggle?.(next);
  };

  return (
    <div className={cn("rounded-[var(--radius-lg)] border border-m3-border bg-m3-card", className)}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={handleToggle}
        className="flex w-full min-h-11 items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-m3-hover/60 rounded-[var(--radius-lg)] cursor-pointer"
      >
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-m3-text">{title}</div>
          {subtitle && <div className="text-muted mt-0.5">{subtitle}</div>}
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-m3-secondary transition-transform duration-200",
            isOpen && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>
      <div
        id={contentId}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 [transition-timing-function:var(--ease-out)]",
          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <div className="border-t border-m3-border/70 px-4 py-3.5">{children}</div>
        </div>
      </div>
    </div>
  );
};
