// SPDX-License-Identifier: AGPL-3.0-only
import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent, RefObject } from "react";

export interface SelectionBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface MarqueeSelectionOptions {
  containerRef: RefObject<HTMLElement | null>;
  enabled?: boolean;
  selectedIds: Set<string>;
  onSelectionChange: (newSelectedIds: Set<string>) => void;
  onClearSelection?: () => void;
}

export function useMarqueeSelection({
  containerRef,
  enabled = true,
  selectedIds,
  onSelectionChange,
  onClearSelection,
}: MarqueeSelectionOptions) {
  const [selectionBox, setSelectionBox] = useState<SelectionBox | null>(null);
  const isMouseDownRef = useRef(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const initialSelectionRef = useRef<Set<string>>(new Set());
  const previousUserSelectRef = useRef("");

  const handleMouseDown = useCallback(
    (event: MouseEvent) => {
      if (!enabled || event.button !== 0) return;
      const target = event.target as HTMLElement;
      if (target.closest('button, input, a, [role="dialog"], [data-item-id]')) return;

      event.preventDefault();
      previousUserSelectRef.current = document.body.style.userSelect;
      document.body.style.userSelect = "none";

      isMouseDownRef.current = true;
      startPosRef.current = { x: event.clientX, y: event.clientY };

      if (!event.ctrlKey && !event.metaKey) {
        onClearSelection?.();
        initialSelectionRef.current = new Set();
      } else {
        initialSelectionRef.current = new Set(selectedIds);
      }
    },
    [enabled, onClearSelection, selectedIds],
  );

  const stopMarquee = useCallback(() => {
    if (!isMouseDownRef.current) return;
    isMouseDownRef.current = false;
    startPosRef.current = null;
    setSelectionBox(null);
    document.body.style.userSelect = previousUserSelectRef.current;
  }, []);

  useEffect(() => {
    return () => {
      document.body.style.userSelect = previousUserSelectRef.current;
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const handleMouseMove = (event: globalThis.MouseEvent) => {
      if (!isMouseDownRef.current || !startPosRef.current || !containerRef.current) return;

      event.preventDefault();
      const { x: startX, y: startY } = startPosRef.current;
      const left = Math.min(startX, event.clientX);
      const top = Math.min(startY, event.clientY);
      const width = Math.abs(event.clientX - startX);
      const height = Math.abs(event.clientY - startY);

      if (width <= 4 && height <= 4) return;
      setSelectionBox({ x: left, y: top, width, height });

      const itemElements = containerRef.current.querySelectorAll<HTMLElement>("[data-item-id]");
      const next = new Set(initialSelectionRef.current);

      itemElements.forEach((element) => {
        const id = element.getAttribute("data-item-id");
        if (!id) return;
        const rect = element.getBoundingClientRect();
        const intersects = !(
          rect.right < left ||
          rect.left > left + width ||
          rect.bottom < top ||
          rect.top > top + height
        );
        if (intersects) next.add(id);
      });

      onSelectionChange(next);
    };

    const handleMouseUp = () => {
      stopMarquee();
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      if (isMouseDownRef.current) {
        isMouseDownRef.current = false;
        startPosRef.current = null;
        setSelectionBox(null);
        document.body.style.userSelect = previousUserSelectRef.current;
      }
    };
  }, [containerRef, enabled, onSelectionChange, stopMarquee]);

  return { selectionBox, handleMouseDown };
}
