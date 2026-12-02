/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allChips, chipsForContext } from "../src/core/tools/quickActions.ts";
import type { PageContextSnapshot } from "../src/types/index.ts";

const ctx = (kind?: PageContextSnapshot["kind"]): PageContextSnapshot => (kind ? { kind } : {});

const ids = (kind?: PageContextSnapshot["kind"]) => chipsForContext(ctx(kind)).map((c) => c.id);

describe("chipsForContext", () => {
  it("returns song editor chips in order", () => {
    assert.deepEqual(ids("song_editor"), [
      "fixChordPro",
      "reviewSong",
      "transpose",
      "completeChords",
      "completeMeta",
      "explainSelection",
    ]);
  });

  it("returns service, list and detail chips", () => {
    assert.deepEqual(ids("service_editor"), [
      "reviewPlan",
      "suggestSongs",
      "fixSongRefs",
      "completeStructure",
    ]);
    assert.deepEqual(ids("songs_list"), ["createSong", "organizeFolders", "searchHelp"]);
    assert.deepEqual(ids("services_list"), ["planService", "upcomingAgenda"]);
    assert.deepEqual(ids("explorer"), ["organizeFolders", "createSong", "searchHelp"]);
    assert.deepEqual(ids("collection_detail"), ["suggestSongs", "searchHelp"]);
    assert.deepEqual(ids("agenda"), ["upcomingAgenda", "planService"]);
    assert.deepEqual(ids("trash"), ["reviewTrash", "general"]);
  });

  it("falls back to general chips for general, missing or unknown kinds", () => {
    const general = ["general", "createSong", "planService", "organizeFolders"];
    assert.deepEqual(ids("general"), general);
    assert.deepEqual(ids(), general);
    assert.deepEqual(ids("made_up_kind" as PageContextSnapshot["kind"]), general);
  });

  it("builds i18n keys and an icon for every chip", () => {
    for (const chip of allChips(ctx("song_editor"))) {
      assert.equal(chip.labelKey, `ai.chat.chips.${chip.id}`);
      assert.equal(chip.descKey, `ai.chat.chipDesc.${chip.id}`);
      assert.equal(chip.promptKey, `ai.chat.chipPrompt.${chip.id}`);
      assert.equal(typeof chip.icon, "object");
      assert.notEqual(chip.icon, null);
    }
  });
});

describe("allChips", () => {
  it("puts page-relevant chips first and includes every chip once", () => {
    const first = chipsForContext(ctx("agenda"));
    const all = allChips(ctx("agenda"));
    assert.deepEqual(
      all.slice(0, first.length).map((c) => c.id),
      first.map((c) => c.id),
    );
    assert.equal(new Set(all.map((c) => c.id)).size, all.length);
    assert.equal(all.length, 17);
  });

  it("returns the full set for a general page", () => {
    const all = allChips(ctx());
    assert.equal(all.length, 17);
    assert.deepEqual(Object.keys(Object.fromEntries(all.map((c) => [c.id, true]))).length, 17);
  });
});
