"use client";

import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePresence } from "../hooks/usePresence";
import { moveMenuFocus } from "../utils/a11y";
import { cn } from "../utils/cn";

export interface ContextMenuSurfaceProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  x: number;
  y: number;
  open?: boolean;
  onClose: () => void;
  ariaLabel: string;
  children: ReactNode;
}

export function ContextMenuSurface({
  x,
  y,
  open = true,
  onClose,
  ariaLabel,
  className,
  children,
  ...props
}: ContextMenuSurfaceProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: x, top: y });
  const mounted = usePresence(open, 180);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    if (!menu) return;
    const margin = 8;
    const left = Math.max(margin, Math.min(x, window.innerWidth - menu.offsetWidth - margin));
    const top = Math.max(margin, Math.min(y, window.innerHeight - menu.offsetHeight - margin));
    setPosition({ left, top });
  }, [open, x, y]);

  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const firstItem = menu?.querySelector<HTMLElement>(
      '[role="menuitem"]:not([aria-disabled="true"]), button:not(:disabled)',
    );
    firstItem?.focus({ preventScroll: true });

    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu?.contains(event.target)) onClose();
    };
    window.addEventListener("pointerdown", dismissOutside);
    return () => window.removeEventListener("pointerdown", dismissOutside);
  }, [onClose, open, x, y]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    props.onKeyDown?.(event);
    if (event.defaultPrevented) return;
    const menu = menuRef.current;
    if (!menu) return;
    const items = Array.from(
      menu.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not([aria-disabled="true"]), button:not(:disabled)',
      ),
    );
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "Tab") {
      onClose();
      return;
    }
    if (moveMenuFocus(items, event.key)) {
      event.preventDefault();
    }
  };

  if (!mounted) return null;

  return (
    <div
      {...props}
      ref={menuRef}
      role="menu"
      aria-label={ariaLabel}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      style={{
        ...props.style,
        ...position,
      }}
      className={cn(
        "fixed z-80 flex max-h-[min(24rem,calc(100dvh-1rem))] w-56 flex-col gap-0.5 overflow-y-auto rounded-[var(--radius-xl)] border border-m3-border bg-m3-card p-1.5 text-xs shadow-[var(--shadow-lg)]",
        open ? "hosanna-surface-enter" : "hosanna-surface-exit pointer-events-none",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function ContextMenuItem({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      type={props.type ?? "button"}
      role="menuitem"
      className={cn(
        "flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left font-medium text-m3-text transition-[background-color,color,transform] duration-150 hover:bg-m3-hover focus-visible:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary active:scale-[0.985]",
        className,
      )}
    />
  );
}

export function ContextMenuSeparator({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...props} role="separator" className={cn("my-1 border-t border-m3-border", className)} />
  );
}

export function ContextMenuLabel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={cn(
        "mb-0.5 flex items-center justify-between truncate border-b border-m3-border px-3 py-1.5 text-label",
        className,
      )}
    />
  );
}
