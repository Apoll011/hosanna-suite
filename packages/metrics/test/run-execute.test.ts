// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isNoCoverageWithoutTestFailures } from "../src/run/execute.js";

describe("isNoCoverageWithoutTestFailures", () => {
  it("recognizes Monocart report failure after a passing test run", () => {
    assert.equal(
      isNoCoverageWithoutTestFailures([
        "ℹ tests 3",
        "ℹ pass 3",
        "ℹ fail 0",
        "[MCR] Not found coverage data in dir(s): coverage/.cache",
      ]),
      true,
    );
  });

  it("does not mask an actual test failure", () => {
    assert.equal(
      isNoCoverageWithoutTestFailures([
        "ℹ tests 3",
        "ℹ pass 2",
        "ℹ fail 1",
        "[MCR] Not found coverage data in dir(s): coverage/.cache",
      ]),
      false,
    );
  });

  it("does not mask a coverage error without a test summary", () => {
    assert.equal(
      isNoCoverageWithoutTestFailures([
        "[MCR] Not found coverage data in dir(s): coverage/.cache",
      ]),
      false,
    );
  });
});
