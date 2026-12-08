/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useLogosI18n } from "../../host";
import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useAiChat } from "../context";
import { scheduleIdle } from "../idle";
import { loadAiChatPanel, prefetchAiChatPanel } from "./panelChunk";

const AiChatPanel = lazy(() => loadAiChatPanel().then((m) => ({ default: m.AiChatPanel })));

const WIDTH_KEY = "hosanna:ai-chat-width";
const MIN_W = 340;
const MAX_W = 760;
const DEFAULT_W = 400;
const WIDE_W = 640;

function readWidth(): number {
  try {
    const v = Number(localStorage.getItem(WIDTH_KEY));
    if (Number.isFinite(v) && v >= MIN_W && v <= MAX_W) return v;
  } catch {
    /* ignore */
  }
  return DEFAULT_W;
}

/**
 * Resizable dock column for MainLayout (must sit under AiChatProvider).
 * On small screens it becomes a full-screen sheet.
 */
export const AiChatDock: React.FC = () => {
  const { t } = useLogosI18n();
  const { open, visible } = useAiChat();
  const [width, setWidth] = useState(readWidth);
  const [dragging, setDragging] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  const widthRef = useRef(width);
  widthRef.current = width;

  useEffect(() => {
    if (open) setEverOpened(true);
  }, [open]);

  useEffect(() => {
    if (!visible) return;
    return scheduleIdle(prefetchAiChatPanel);
  }, [visible]);

  const persist = useCallback((w: number) => {
    try {
      localStorage.setItem(WIDTH_KEY, String(Math.round(w)));
    } catch {
      /* ignore */
    }
  }, []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = widthRef.current;
      setDragging(true);
      const onMove = (ev: PointerEvent) => {
        const next = Math.min(MAX_W, Math.max(MIN_W, startW + (startX - ev.clientX)));
        setWidth(next);
      };
      const onUp = () => {
        setDragging(false);
        persist(widthRef.current);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [persist],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 48 : 16;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const next = Math.min(MAX_W, Math.max(MIN_W, width + (e.key === "ArrowLeft" ? step : -step)));
      setWidth(next);
      persist(next);
    }
  };

  const wide = width >= 560;
  const toggleWide = useCallback(() => {
    const next = widthRef.current >= 560 ? DEFAULT_W : WIDE_W;
    setWidth(next);
    persist(next);
  }, [persist]);

  if (!visible) return null;

  return (
    <div
      style={{ ["--ai-w" as string]: `${width}px` }}
      className={`${
        open
          ? "fixed inset-0 z-50 bg-m3-card xl:static xl:z-20 xl:w-(--ai-w) border-l border-m3-border"
          : "relative w-0 border-l-0"
      } h-full shrink-0 overflow-hidden isolate xl:max-w-[45vw] ${
        dragging ? "select-none" : "xl:transition-[width] xl:duration-200 xl:ease-out"
      }`}
    >
      {open && (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={t("ai.chat.resize")}
          aria-valuemin={MIN_W}
          aria-valuemax={MAX_W}
          aria-valuenow={Math.round(width)}
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          onPointerDown={onPointerDown}
          onKeyDown={onKeyDown}
          onDoubleClick={toggleWide}
          className="hidden xl:block absolute left-0 top-0 bottom-0 w-1.5 -ml-0.5 z-10 cursor-col-resize hover:bg-m3-primary/30 focus-visible:bg-m3-primary/40 transition-colors"
        />
      )}
      <div className="h-full w-full xl:w-(--ai-w)">
        {(open || everOpened) && (
          <Suspense fallback={null}>
            <AiChatPanel wide={wide} onToggleWide={toggleWide} />
          </Suspense>
        )}
      </div>
    </div>
  );
};
