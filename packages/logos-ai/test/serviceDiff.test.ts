/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeServiceProposalDiff } from "../src/proposals/serviceDiff.ts";
import type { CatalogServiceElement } from "../src/catalog/types.ts";

function element(overrides: Partial<CatalogServiceElement> = {}): CatalogServiceElement {
  return { id: "e1", type: "song", title: "Song", songId: "song-1", ...overrides };
}

describe("computeServiceProposalDiff", () => {
  it("marks every proposed item as added when there is no current plan", () => {
    const diff = computeServiceProposalDiff({
      current: [],
      proposed: [element(), element({ id: "e2", title: "Second" })],
    });

    assert.equal(diff.counts.added, 2);
    assert.equal(diff.counts.total, 2);
    assert.deepEqual(
      diff.proposed.map((item) => item.status),
      ["added", "added"],
    );
    assert.equal(diff.removed.length, 0);
    assert.equal(diff.reordered, false);
  });

  it("leaves identical items unchanged", () => {
    const current = [
      element(),
      element({ id: "e2", type: "message", title: "Talk", songId: undefined }),
    ];
    const diff = computeServiceProposalDiff({ current, proposed: current });

    assert.equal(diff.counts.unchanged, 2);
    assert.equal(diff.counts.added, 0);
    assert.equal(diff.counts.modified, 0);
    assert.equal(diff.counts.removed, 0);
    assert.equal(diff.reordered, false);
    assert.equal(diff.proposed[0].changes.length, 0);
  });

  it("reports field-level changes for modified items", () => {
    const current = [
      element({ title: "Old title", content: "Old artist", duration: 120, passage: "Psalm 1" }),
    ];
    const proposed = [
      element({ title: "New title", content: "New artist", duration: 180, passage: "Psalm 2" }),
    ];
    const diff = computeServiceProposalDiff({ current, proposed });

    assert.equal(diff.counts.modified, 1);
    assert.deepEqual(
      diff.proposed[0].changes.map((change) => [change.field, change.before, change.after]),
      [
        ["title", "Old title", "New title"],
        ["content", "Old artist", "New artist"],
        ["passage", "Psalm 1", "Psalm 2"],
        ["duration", 120, 180],
      ],
    );
  });

  it("treats blank and missing text the same", () => {
    const current = [element({ title: "Song", notes: undefined })];
    const proposed = [element({ title: " Song ", notes: "" })];
    const diff = computeServiceProposalDiff({ current, proposed });

    assert.equal(diff.counts.unchanged, 1);
    assert.equal(diff.proposed[0].changes.length, 0);
  });

  it("matches items by content when the AI regenerates ids", () => {
    const current = [element({ id: "current-1", title: "Amazing Grace", songId: "song-1" })];
    const proposed = [element({ id: "ai-new-id", title: "Amazing Grace", songId: "song-1" })];
    const diff = computeServiceProposalDiff({ current, proposed });

    assert.equal(diff.counts.unchanged, 1);
    assert.equal(diff.counts.added, 0);
    assert.equal(diff.counts.removed, 0);
    assert.equal(diff.proposed[0].before?.id, "current-1");
  });

  it("treats a changed passage with a regenerated id as a modification", () => {
    const current = [
      element({ id: "scripture-1", type: "scripture", title: "Reading", passage: "Psalm 1" }),
    ];
    const proposed = [
      element({ id: "scripture-2", type: "scripture", title: "Reading", passage: "Psalm 23" }),
    ];
    const diff = computeServiceProposalDiff({ current, proposed });

    assert.equal(diff.counts.modified, 1);
    assert.equal(diff.counts.added, 0);
    assert.equal(diff.counts.removed, 0);
    assert.deepEqual(
      diff.proposed[0].changes.map((change) => [change.field, change.before, change.after]),
      [["passage", "Psalm 1", "Psalm 23"]],
    );
  });

  it("does not pair different songs that share a title", () => {
    const current = [element({ id: "song-a", title: "Amazing Grace", songId: "song-1" })];
    const proposed = [element({ id: "song-b", title: "Amazing Grace", songId: "song-2" })];
    const diff = computeServiceProposalDiff({ current, proposed });

    assert.equal(diff.counts.added, 1);
    assert.equal(diff.counts.removed, 1);
    assert.equal(diff.counts.modified, 0);
  });

  it("reports removed items without marking them as proposed", () => {
    const current = [element({ id: "a" }), element({ id: "b", title: "Removed" })];
    const proposed = [element({ id: "a" })];
    const diff = computeServiceProposalDiff({ current, proposed });

    assert.equal(diff.counts.removed, 1);
    assert.equal(diff.removed[0].element.id, "b");
    assert.equal(diff.removed[0].status, "removed");
    assert.equal(diff.proposed.length, 1);
  });

  it("flags reordering without marking items as modified", () => {
    const current = [element({ id: "a" }), element({ id: "b" })];
    const proposed = [element({ id: "b" }), element({ id: "a" })];
    const diff = computeServiceProposalDiff({ current, proposed });

    assert.equal(diff.reordered, true);
    assert.equal(diff.counts.modified, 0);
    assert.equal(diff.counts.unchanged, 2);
  });

  it("does not treat an insertion as a reorder", () => {
    const current = [element({ id: "a" }), element({ id: "b" })];
    const proposed = [element({ id: "a" }), element({ id: "x" }), element({ id: "b" })];
    const diff = computeServiceProposalDiff({ current, proposed });

    assert.equal(diff.reordered, false);
    assert.equal(diff.counts.added, 1);
  });

  it("detects only provided name and notes changes", () => {
    const current = [element()];
    const diff = computeServiceProposalDiff({
      current,
      proposed: current,
      currentName: "Sunday Morning",
      proposedName: "Sunday Gathering",
      currentNotes: "Old notes",
      proposedNotes: "New notes",
    });

    assert.deepEqual(diff.nameChanged, { before: "Sunday Morning", after: "Sunday Gathering" });
    assert.deepEqual(diff.notesChanged, { before: "Old notes", after: "New notes" });

    const unchanged = computeServiceProposalDiff({
      current,
      proposed: current,
      currentNotes: "Old notes",
    });
    assert.equal(unchanged.nameChanged, null);
    assert.equal(unchanged.notesChanged, null);
  });
});
