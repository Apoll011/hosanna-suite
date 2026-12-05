/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import test from "node:test";
import { resolveExclusiveConflictLabels } from "../src/lib/responsibilityConflicts";
import type { ResponsibilityConflict } from "@hosanna/workspace-data/types";

function conflict(overrides: Partial<ResponsibilityConflict> = {}): ResponsibilityConflict {
  return {
    memberId: "member-a",
    eventId: "event",
    eventTitle: "Sunday",
    definitionId: "sermon",
    reason: "exclusive",
    ...overrides,
  };
}

const categories = {
  sermon: { label: "Sermon" },
  leader: { label: "Service leader" },
};

test("returns unique labels for exclusive conflicts only", () => {
  assert.deepEqual(
    resolveExclusiveConflictLabels(
      [
        conflict(),
        conflict(),
        conflict({ definitionId: "leader" }),
        conflict({ definitionId: "sound", reason: "overlap" }),
      ],
      categories,
      "Responsibility",
    ),
    ["Sermon", "Service leader"],
  );
});

test("falls back for definitions outside the directory and ignores empty input", () => {
  assert.deepEqual(
    resolveExclusiveConflictLabels([conflict({ definitionId: "archived" })], categories, "Removed"),
    ["Removed"],
  );
  assert.deepEqual(resolveExclusiveConflictLabels([], categories, "Responsibility"), []);
});
