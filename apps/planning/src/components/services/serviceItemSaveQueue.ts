/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ServiceElement } from "@hosanna/workspace-data/types";

export type SaveElementFn = (elementId: string, patch: Partial<ServiceElement>) => Promise<boolean>;

interface PendingPatch {
  elementId: string;
  patch: Partial<ServiceElement>;
}

export interface InspectorSaveQueueOptions {
  delayMs: number;
  save: SaveElementFn;
  onErrorChange?: (hasError: boolean) => void;
}

export interface InspectorSaveQueue {
  queue: (elementId: string, patch: Partial<ServiceElement>) => void;
  flush: () => Promise<boolean>;
  flushIfDifferent: (nextElementId: string | null) => void;
  cancelTimer: () => void;
  dispose: () => void;
  hasPending: () => boolean;
}

export function validateServiceItemTitle(
  type: ServiceElement["type"],
  title: string,
): "required" | null {
  if (type !== "song" && !title.trim()) return "required";
  return null;
}

export function createInspectorSaveQueue(options: InspectorSaveQueueOptions): InspectorSaveQueue {
  let pending: PendingPatch | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let inFlight: Promise<boolean> | null = null;

  const cancelTimer = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const runSave = async (item: PendingPatch): Promise<boolean> => {
    try {
      return Boolean(await options.save(item.elementId, item.patch));
    } catch {
      return false;
    }
  };

  const flush = async (): Promise<boolean> => {
    cancelTimer();

    while (inFlight) {
      const ok = await inFlight;
      if (!ok) {
        options.onErrorChange?.(true);
        return false;
      }
    }

    while (pending) {
      const current = pending;
      pending = null;

      const promise = runSave(current);
      inFlight = promise;
      const saved = await promise;
      if (inFlight === promise) {
        inFlight = null;
      }

      if (!saved) {
        const newer = pending;
        pending = {
          elementId: current.elementId,
          patch: {
            ...current.patch,
            ...(newer?.elementId === current.elementId ? newer.patch : {}),
          },
        };
        options.onErrorChange?.(true);
        return false;
      }
    }

    options.onErrorChange?.(false);
    return true;
  };

  const queue = (elementId: string, patch: Partial<ServiceElement>) => {
    const previous = pending;
    pending = {
      elementId,
      patch: { ...(previous?.elementId === elementId ? previous.patch : {}), ...patch },
    };
    cancelTimer();
    timer = setTimeout(() => {
      void flush();
    }, options.delayMs);
  };

  const flushIfDifferent = (nextElementId: string | null) => {
    if (!pending || pending.elementId === nextElementId) return;
    cancelTimer();
    const stale = pending;
    pending = null;
    void (async () => {
      if (inFlight) await inFlight;
      await runSave(stale);
    })();
  };

  const dispose = () => {
    cancelTimer();
    if (pending) {
      void flush();
    }
  };

  const hasPending = () => pending !== null || inFlight !== null;

  return {
    queue,
    flush,
    flushIfDifferent,
    cancelTimer,
    dispose,
    hasPending,
  };
}
