/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { CatalogServiceElement } from "../catalog/types";

export type ServiceElementField =
  "type" | "title" | "songId" | "content" | "passage" | "notes" | "duration";

export type ServiceElementFieldChange = {
  field: ServiceElementField;
  before: string | number | null;
  after: string | number | null;
};

export type ServiceElementChangeStatus = "added" | "modified" | "removed" | "unchanged";

export type ServiceElementDiffItem = {
  key: string;
  status: ServiceElementChangeStatus;
  element: CatalogServiceElement;
  before: CatalogServiceElement | null;
  changes: ServiceElementFieldChange[];
  position: number;
};

export type ServiceProposalDiff = {
  proposed: ServiceElementDiffItem[];
  removed: ServiceElementDiffItem[];
  counts: {
    added: number;
    modified: number;
    removed: number;
    unchanged: number;
    total: number;
  };
  reordered: boolean;
  nameChanged: { before: string; after: string } | null;
  notesChanged: { before: string; after: string } | null;
};

export type ServiceProposalDiffInput = {
  current: readonly CatalogServiceElement[];
  proposed: readonly CatalogServiceElement[];
  currentName?: string | null;
  proposedName?: string | null;
  currentNotes?: string | null;
  proposedNotes?: string | null;
};

const FIELDS: readonly ServiceElementField[] = [
  "type",
  "title",
  "songId",
  "content",
  "passage",
  "notes",
  "duration",
];

function textValue(value: string | undefined | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function durationValue(value: number | undefined | null): number | null {
  if (value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function fieldValue(
  element: CatalogServiceElement,
  field: ServiceElementField,
): string | number | null {
  switch (field) {
    case "type":
      return textValue(element.type);
    case "title":
      return textValue(element.title);
    case "songId":
      return textValue(element.songId);
    case "content":
      return textValue(element.content);
    case "passage":
      return textValue(element.passage);
    case "notes":
      return textValue(element.notes);
    case "duration":
      return durationValue(element.duration);
  }
}

function signature(element: CatalogServiceElement): string {
  const identity =
    element.type === "song"
      ? textValue(element.songId) || textValue(element.title) || ""
      : textValue(element.title) || "";
  return `${element.type}\u0001${identity.toLowerCase()}`;
}

function fieldChanges(
  before: CatalogServiceElement,
  after: CatalogServiceElement,
): ServiceElementFieldChange[] {
  const changes: ServiceElementFieldChange[] = [];
  for (const field of FIELDS) {
    const beforeValue = fieldValue(before, field);
    const afterValue = fieldValue(after, field);
    if (beforeValue !== afterValue) {
      changes.push({ field, before: beforeValue, after: afterValue });
    }
  }
  return changes;
}

function optionalTextChange(
  before: string | null | undefined,
  after: string | null | undefined,
): { before: string; after: string } | null {
  if (after == null) return null;
  const previous = before ?? "";
  if (previous.trim() === after.trim()) return null;
  return { before: previous, after };
}

export function computeServiceProposalDiff(input: ServiceProposalDiffInput): ServiceProposalDiff {
  const { current, proposed } = input;
  const currentById = new Map<string, CatalogServiceElement>();
  for (const element of current) {
    if (element.id) currentById.set(element.id, element);
  }

  const matched = new Map<number, CatalogServiceElement>();
  const usedCurrent = new Set<CatalogServiceElement>();

  proposed.forEach((element, index) => {
    if (!element.id) return;
    const before = currentById.get(element.id);
    if (!before || usedCurrent.has(before)) return;
    matched.set(index, before);
    usedCurrent.add(before);
  });

  proposed.forEach((element, index) => {
    if (matched.has(index)) return;
    const wanted = signature(element);
    const before = current.find(
      (candidate) => !usedCurrent.has(candidate) && signature(candidate) === wanted,
    );
    if (!before) return;
    matched.set(index, before);
    usedCurrent.add(before);
  });

  const proposedItems = proposed.map((element, index): ServiceElementDiffItem => {
    const before = matched.get(index) ?? null;
    const changes = before ? fieldChanges(before, element) : [];
    const status: ServiceElementChangeStatus = !before
      ? "added"
      : changes.length > 0
        ? "modified"
        : "unchanged";
    return {
      key: element.id || before?.id || `proposed-${index}`,
      status,
      element,
      before,
      changes,
      position: index + 1,
    };
  });

  const removed = current
    .filter((element) => !usedCurrent.has(element))
    .map((element, index): ServiceElementDiffItem => ({
      key: element.id || `removed-${index}`,
      status: "removed",
      element,
      before: element,
      changes: [],
      position: index + 1,
    }));

  const matchedBefore = proposedItems
    .map((item) => item.before)
    .filter((element): element is CatalogServiceElement => element != null);
  const matchedSet = new Set(matchedBefore);
  const currentOrder = current.filter((element) => matchedSet.has(element));
  const reordered =
    matchedBefore.length !== currentOrder.length ||
    matchedBefore.some((element, index) => currentOrder[index] !== element);

  return {
    proposed: proposedItems,
    removed,
    counts: {
      added: proposedItems.filter((item) => item.status === "added").length,
      modified: proposedItems.filter((item) => item.status === "modified").length,
      removed: removed.length,
      unchanged: proposedItems.filter((item) => item.status === "unchanged").length,
      total: proposedItems.length,
    },
    reordered,
    nameChanged: optionalTextChange(input.currentName, input.proposedName),
    notesChanged: optionalTextChange(input.currentNotes, input.proposedNotes),
  };
}

export function formatServiceDuration(seconds: number | null | undefined): string {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}
