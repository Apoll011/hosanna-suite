/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import test from "node:test";
import { resolveDefaultEventType, resolveEventTypes } from "../src/lib/eventTypes";

test("event type options use configured values and preserve legacy selections", () => {
  assert.deepEqual(
    resolveEventTypes([" Sunday ", "Youth night", "sunday"], ["Default"], ["Legacy"]),
    ["Sunday", "Youth night", "Legacy"],
  );
  assert.deepEqual(resolveEventTypes(undefined, ["Default"], ["Legacy"]), ["Default", "Legacy"]);
  assert.deepEqual(resolveEventTypes([], ["Default"], [undefined, null, ""]), []);
});

test("the service default falls back when it is not in the managed type list", () => {
  assert.equal(resolveDefaultEventType("Youth night", ["Sunday", "Youth night"]), "Youth night");
  assert.equal(resolveDefaultEventType("Retired type", ["Sunday", "Youth night"]), "Sunday");
});
