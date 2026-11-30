// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseIstanbulJson } from "../src/coverage/istanbul.js";

describe("parseIstanbulJson", () => {
  it("parses coverage-final records with statement maps", () => {
    const report = {
      "/repo/packages/cache/src/index.ts": {
        path: "/repo/packages/cache/src/index.ts",
        statementMap: {
          "0": { start: { line: 1 } },
          "1": { start: { line: 2 } },
          "2": { start: { line: 2 } },
          "3": { start: { line: 4 } },
        },
        s: { "0": 1, "1": 0, "2": 3, "3": 0 },
        fnMap: { "0": {} },
        f: { "0": 2 },
        b: { "0": [1, 0], "1": [0, 0] },
      },
    };

    const { records, warnings } = parseIstanbulJson(JSON.stringify(report));
    assert.equal(warnings.length, 0);
    assert.equal(records.length, 1);

    const record = records[0]!;
    assert.equal(record.rawPath, "/repo/packages/cache/src/index.ts");
    assert.deepEqual(record.lines, { total: 3, covered: 2, uncoveredLines: [4] });
    assert.deepEqual(record.statements, { total: 4, covered: 2 });
    assert.deepEqual(record.functions, { total: 1, covered: 1 });
    assert.deepEqual(record.branches, { total: 4, covered: 1 });
    assert.equal(record.lineHitCountsAvailable, false);
  });

  it("falls back to l counters when no statement map exists", () => {
    const report = {
      "src/a.ts": { l: { "1": 1, "2": 0, "3": 4 } },
    };
    const { records } = parseIstanbulJson(JSON.stringify(report));
    assert.deepEqual(records[0]!.lines, { total: 3, covered: 2, uncoveredLines: [2] });
  });

  it("skips the top-level total entry in summary reports", () => {
    const report = {
      total: { lines: { total: 100, covered: 50 } },
      "src/a.ts": { lines: { total: 10, covered: 5 } },
    };
    const { records } = parseIstanbulJson(JSON.stringify(report));
    assert.equal(records.length, 1);
    assert.equal(records[0]!.rawPath, "src/a.ts");
  });

  it("warns on entries without counters", () => {
    const { records, warnings } = parseIstanbulJson(JSON.stringify({ "src/a.ts": {} }));
    assert.equal(records.length, 0);
    assert.ok(warnings[0]!.includes("no recognizable counters"));
  });

  it("rejects non-object JSON", () => {
    assert.equal(parseIstanbulJson("[]").records.length, 0);
    assert.equal(parseIstanbulJson('"text"').records.length, 0);
  });

  it("reports a valid but empty report", () => {
    const { records, warnings } = parseIstanbulJson("{}");
    assert.equal(records.length, 0);
    assert.ok(warnings[0]!.includes("no file records"));
  });
});
