// SPDX-License-Identifier: AGPL-3.0-only
import { X } from "lucide-react";
import React, { useEffect, useId, useRef, useState } from "react";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { usePresence } from "../hooks/usePresence";
import { cn } from "../utils/cn";

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerExtra?: React.ReactNode;
  side?: "right" | "left";
  size?: "sm" | "md" | "lg" | "xl";
  children: React.ReactNode;
  footer?: React.ReactNode;
  closeLabel?: string;
  className?: string;
}

const SIZE_CLASSES = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-xl",
  xl: "max-w-2xl",
} as const;

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  headerExtra,
  side = "right",
  size = "md",
  children,
  footer,
  closeLabel = "Close",
  className,
}) => {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const mounted = usePresence(isOpen, 220);
  const [shown, setShown] = useState(false);

  useFocusTrap(isOpen, panelRef, { focusPanel: true });

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) {
      setShown(false);
      return;
    }
    let frame2 = 0;
    const frame1 = requestAnimationFrame(() => {
      frame2 = requestAnimationFrame(() => setShown(true));
    });
    return () => {
      cancelAnimationFrame(frame1);
      if (frame2) cancelAnimationFrame(frame2);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  if (!mounted) return null;

  const hiddenTranslate = side === "right" ? "translate-x-full" : "-translate-x-full";
  const sidePosition = side === "right" ? "right-0 border-l" : "left-0 border-r";

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex bg-m3-bg/75 backdrop-blur-xs transition-opacity duration-200",
        shown ? "opacity-100" : "opacity-0 pointer-events-none",
      )}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{
          transitionTimingFunction: "var(--ease-drawer, cubic-bezier(0.32, 0.72, 0, 1))",
        }}
        className={cn(
          "fixed inset-y-0 flex w-full flex-col border-m3-border bg-m3-card shadow-[var(--shadow-lg)] outline-none transition-transform",
          sidePosition,
          SIZE_CLASSES[size],
          shown ? "translate-x-0 duration-300" : `${hiddenTranslate} duration-200`,
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-m3-border px-6 py-4 shrink-0">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-title text-m3-text truncate">
              {title}
            </h2>
            {subtitle && <p className="text-muted mt-0.5 truncate">{subtitle}</p>}
            {headerExtra && <div className="mt-3">{headerExtra}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full text-m3-secondary hover:bg-m3-hover hover:text-m3-text transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 custom-scrollbar">{children}</div>
        {footer && (
          <div className="border-t border-m3-border bg-m3-sidebar/40 px-6 py-4 shrink-0">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
};
