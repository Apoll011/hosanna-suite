/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  addMinutesToClock,
  buildEventDraft,
  clampDuration,
  eventToDraft,
  isDraftDirty,
  type EventDraftDefaults,
} from "../src/components/agenda/eventFormModel.js";

const defaults: EventDraftDefaults = {
  type: "Sunday Service",
  date: "2026-12-10",
  time: "10:00",
  durationMinutes: 90,
};

describe("planning event form model", () => {
  it("fills blank fields from the configured defaults", () => {
    const draft = buildEventDraft({ title: "Rehearsal" }, defaults);
    assert.deepEqual(draft, {
      title: "Rehearsal",
      type: "Sunday Service",
      date: "2026-12-10",
      time: "10:00",
      durationMinutes: 90,
      location: "",
      notes: "",
      color: "blue",
    });
  });

  it("maps an existing event into an editable draft", () => {
    const draft = eventToDraft({
      title: "Prayer",
      type: "Prayer Service",
      date: "2026-12-11T00:00:00.000Z",
      time: "19:30",
      durationMinutes: 60,
      location: null,
      notes: null,
      color: null,
    });
    assert.equal(draft.date, "2026-12-11");
    assert.equal(draft.location, "");
    assert.equal(draft.notes, "");
    assert.equal(draft.color, "blue");
  });

  it("ignores whitespace-only edits when checking for unsaved changes", () => {
    const baseline = buildEventDraft({ title: "Service" }, defaults);
    const spaced = { ...baseline, title: "  Service  ", notes: " " };
    assert.equal(isDraftDirty(spaced, baseline), false);

    const changed = { ...baseline, durationMinutes: 120 };
    assert.equal(isDraftDirty(changed, baseline), true);
  });

  it("clamps duration into the supported range", () => {
    assert.equal(clampDuration(0), 5);
    assert.equal(clampDuration(Number.NaN), 5);
    assert.equal(clampDuration(1000), 720);
    assert.equal(clampDuration(62.6), 63);
  });

  it("wraps end times across midnight", () => {
    assert.equal(addMinutesToClock("23:30", 45), "00:15");
    assert.equal(addMinutesToClock("09:00", 90), "10:30");
  });
});
