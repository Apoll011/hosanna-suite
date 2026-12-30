/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { useRef } from "react";

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  variant?: "underline" | "pill";
  "aria-label"?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  value,
  onChange,
  className = "",
  variant = "underline",
  "aria-label": ariaLabel = "Tabs",
}) => {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const enabledIndexes = items
    .map((item, index) => (item.disabled ? -1 : index))
    .filter((index) => index >= 0);

  const focusTab = (index: number) => {
    const button = tabRefs.current[index];
    if (!button) return;
    button.focus();
    onChange(items[index].id);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const currentPosition = enabledIndexes.indexOf(index);
    if (currentPosition < 0) return;

    let nextIndex: number | null = null;
    switch (event.key) {
      case "ArrowRight":
        nextIndex = enabledIndexes[(currentPosition + 1) % enabledIndexes.length];
        break;
      case "ArrowLeft":
        nextIndex =
          enabledIndexes[(currentPosition - 1 + enabledIndexes.length) % enabledIndexes.length];
        break;
      case "Home":
        nextIndex = enabledIndexes[0];
        break;
      case "End":
        nextIndex = enabledIndexes[enabledIndexes.length - 1];
        break;
      default:
        return;
    }

    if (nextIndex == null) return;
    event.preventDefault();
    focusTab(nextIndex);
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`flex items-center gap-1 overflow-x-auto overflow-y-hidden overscroll-x-contain [-ms-overflow-style:none] scrollbar-none [&::-webkit-scrollbar]:hidden ${
        variant === "underline"
          ? "h-10 border-b border-m3-border"
          : "rounded-md bg-m3-sidebar/80 p-1"
      } ${className}`}
    >
      {items.map((item, index) => {
        const selected = item.id === value;
        const base =
          "inline-flex items-center gap-1.5 sm:gap-2 shrink-0 box-border px-2.5 sm:px-3.5 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed " +
          (variant === "underline" ? "h-10" : "h-8");

        const styles =
          variant === "underline"
            ? // -mb-px overlaps the tablist border; overflow-y-hidden on the list
              // prevents that 1px from spawning a tiny vertical scrollbar.
              selected
              ? "rounded-t-md bg-m3-primary/8 font-semibold text-m3-primary border-b-2 border-m3-primary -mb-px"
              : "text-m3-secondary hover:text-m3-text border-b-2 border-transparent -mb-px"
            : selected
              ? "bg-m3-card text-m3-text shadow-sm rounded-sm"
              : "text-m3-secondary hover:text-m3-text rounded-sm";

        return (
          <button
            key={item.id}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            id={`tab-${item.id}`}
            tabIndex={selected ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`${base} ${styles}`}
          >
            {item.icon && (
              <span className="shrink-0" aria-hidden="true">
                {item.icon}
              </span>
            )}
            {item.label}
          </button>
        );
      })}
    </div>
  );
};
