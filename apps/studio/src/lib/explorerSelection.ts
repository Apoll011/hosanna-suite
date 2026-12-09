// SPDX-License-Identifier: AGPL-3.0-only
import type { ExplorerOpenBehavior } from "./studioSettings";

export function isSingleClickOpen(behavior: ExplorerOpenBehavior | undefined): boolean {
  return behavior !== "double";
}

export interface ExplorerClickInput {
  id: string;
  orderedIds: readonly string[];
  selectedIds: ReadonlySet<string>;
  lastClickedId: string | null;
  openBehavior: ExplorerOpenBehavior;
  ctrlOrMeta: boolean;
  shiftKey: boolean;
}

export type ExplorerClickOutcome =
  | { type: "open"; id: string }
  | { type: "select"; selectedIds: Set<string>; lastClickedId: string };

export function resolveExplorerItemClick(input: ExplorerClickInput): ExplorerClickOutcome {
  const { id, orderedIds, selectedIds, lastClickedId, openBehavior, ctrlOrMeta, shiftKey } = input;

  if (ctrlOrMeta) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return { type: "select", selectedIds: next, lastClickedId: id };
  }

  if (shiftKey) {
    if (lastClickedId) {
      const a = orderedIds.indexOf(lastClickedId);
      const b = orderedIds.indexOf(id);
      if (a !== -1 && b !== -1) {
        const start = Math.min(a, b);
        const end = Math.max(a, b);
        return {
          type: "select",
          selectedIds: new Set(orderedIds.slice(start, end + 1)),
          lastClickedId: id,
        };
      }
    }
    return { type: "select", selectedIds: new Set([id]), lastClickedId: id };
  }

  if (isSingleClickOpen(openBehavior)) {
    return { type: "open", id };
  }

  return { type: "select", selectedIds: new Set([id]), lastClickedId: id };
}

export function resolveExplorerCheckboxToggle(input: {
  id: string;
  orderedIds: readonly string[];
  selectedIds: ReadonlySet<string>;
  lastClickedId: string | null;
  shiftKey: boolean;
}): { selectedIds: Set<string>; lastClickedId: string } {
  const { id, orderedIds, selectedIds, lastClickedId, shiftKey } = input;

  if (shiftKey && lastClickedId) {
    const a = orderedIds.indexOf(lastClickedId);
    const b = orderedIds.indexOf(id);
    if (a !== -1 && b !== -1) {
      const start = Math.min(a, b);
      const end = Math.max(a, b);
      const next = new Set(selectedIds);
      for (const itemId of orderedIds.slice(start, end + 1)) {
        next.add(itemId);
      }
      return { selectedIds: next, lastClickedId: id };
    }
  }

  const next = new Set(selectedIds);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return { selectedIds: next, lastClickedId: id };
}
