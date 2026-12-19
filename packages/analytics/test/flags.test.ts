// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FEATURE_FLAGS } from "../src/flags.js";
import { useFeatureFlagEnabled } from "../src/react.js";

describe("feature flags", () => {
  it("uses a unique PostHog key per flag", () => {
    const keys = Object.values(FEATURE_FLAGS);
    assert.equal(new Set(keys).size, keys.length);
  });

  it("maps each flag to its PostHog key", () => {
    assert.equal(FEATURE_FLAGS.ccliReports, "ccli-reports");
    assert.equal(FEATURE_FLAGS.serviceItemAssignee, "service-item-assigne");
  });

  it("exports the boolean flag hook", () => {
    assert.equal(typeof useFeatureFlagEnabled, "function");
  });
});
