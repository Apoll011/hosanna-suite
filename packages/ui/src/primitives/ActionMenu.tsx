// SPDX-License-Identifier: AGPL-3.0-only
import React, { useEffect, useId, useRef, useState } from "react";
import { usePresence } from "../hooks/usePresence";
import { moveMenuFocus } from "../utils/a11y";
import { cn } from "../utils/cn";

export interface ActionMenuProps {
  trigger: (props: {
    open: boolean;
    onClick: () => void;
    "aria-expanded": boolean;
    "aria-haspopup": "menu";
    "aria-controls": string;
  }) => React.ReactNode;
  children: React.ReactNode;
  align?: "left" | "right";
  ariaLabel: string;
  className?: string;
  menuClassName?: string;
}

export const ActionMenu: React.FC<ActionMenuProps> = ({
  trigger,
  children,
  align = "right",
  ariaLabel,
  className,
  menuClassName,
}) => {
  const [open, setOpen] = useState(false);
  const mounted = usePresence(open, 180);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !rootRef.current?.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const firstItem = menuRef.current?.querySelector<HTMLElement>(
      '[role="menuitem"]:not([aria-disabled="true"]), button:not(:disabled)',
    );
    firstItem?.focus({ preventScroll: true });
  }, [open]);

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not([aria-disabled="true"]), button:not(:disabled)',
      ) ?? [],
    );
    if (moveMenuFocus(items, e.key)) {
      e.preventDefault();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={cn("relative inline-block", className)}>
      {trigger({
        open,
        onClick: () => setOpen((v) => !v),
        "aria-expanded": open,
        "aria-haspopup": "menu",
        "aria-controls": menuId,
      })}
      {mounted && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={ariaLabel}
          onKeyDown={handleMenuKeyDown}
          onClickCapture={(e) => {
            if (e.target instanceof Element && e.target.closest('[role="menuitem"], button')) {
              setOpen(false);
            }
          }}
          style={{ transformOrigin: align === "right" ? "top right" : "top left" }}
          className={cn(
            "absolute top-full z-40 mt-1.5 flex w-56 flex-col gap-0.5 rounded-[var(--radius-xl)] border border-m3-border bg-m3-card p-1.5 text-xs shadow-[var(--shadow-lg)]",
            align === "right" ? "right-0" : "left-0",
            open ? "hosanna-surface-enter" : "hosanna-surface-exit pointer-events-none",
            menuClassName,
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
};
