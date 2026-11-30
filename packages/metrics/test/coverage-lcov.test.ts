// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { detectCoverageFormat, parseCoverageReport } from "../src/coverage/parsers.js";
import { parseLcov } from "../src/coverage/lcov.js";

const LCOV = `TN:
SF:src/math.ts
FN:1,add
FN:5,sub
FNDA:2,add
FNDA:0,sub
FNF:2
FNH:1
DA:1,2
DA:2,2
DA:3,0
LF:3
LH:2
BRDA:2,0,0,1
BRDA:2,0,1,0
BRF:2
BRH:1
end_of_record
SF:src/unused.ts
DA:1,0
DA:2,0
LF:2
LH:0
end_of_record
`;

describe("parseLcov", () => {
  it("reads line, function, and branch totals from LCOV summary records", () => {
    const { records, warnings } = parseLcov(LCOV);
    assert.equal(warnings.length, 0);
    assert.equal(records.length, 2);

    const math = records[0]!;
    assert.equal(math.rawPath, "src/math.ts");
    assert.deepEqual(math.lines, { total: 3, covered: 2, uncoveredLines: [3] });
    assert.deepEqual(math.functions, { total: 2, covered: 1 });
    assert.deepEqual(math.branches, { total: 2, covered: 1 });
    assert.equal(math.statements, null);

    const unused = records[1]!;
    assert.deepEqual(unused.lines, { total: 2, covered: 0, uncoveredLines: [1, 2] });
    assert.equal(unused.functions, null);
  });

  it("derives line totals from DA entries when LF/LH are missing", () => {
    const { records } = parseLcov("SF:a.ts\nDA:1,1\nDA:2,0\nend_of_record\n");
    assert.deepEqual(records[0]!.lines, { total: 2, covered: 1, uncoveredLines: [2] });
  });

  it("keeps the highest count when DA lines are duplicated", () => {
    const { records } = parseLcov("SF:a.ts\nDA:1,0\nDA:1,5\nLF:1\nLH:1\nend_of_record\n");
    assert.deepEqual(records[0]!.lines, { total: 1, covered: 1, uncoveredLines: [] });
  });

  it("finishes a record without end_of_record", () => {
    const { records } = parseLcov("SF:a.ts\nLF:2\nLH:1\n");
    assert.equal(records.length, 1);
    assert.equal(records[0]!.rawPath, "a.ts");
  });

  it("warns on unrecognized lines and invalid DA entries", () => {
    const { records, warnings } = parseLcov("SF:a.ts\nDA:not-a-line,1\nXYZ:1\nend_of_record\n");
    assert.equal(records.length, 1);
    assert.equal(records[0]!.lines, null);
    assert.ok(warnings.some((warning) => warning.includes("invalid DA")));
    assert.ok(warnings.some((warning) => warning.includes("not recognized")));
  });

  it("warns when a report has no records", () => {
    const { records, warnings } = parseLcov("TN:\n");
    assert.equal(records.length, 0);
    assert.ok(warnings.some((warning) => warning.includes("no records")));
  });
});

describe("detectCoverageFormat", () => {
  it("detects LCOV by file name and content", () => {
    assert.equal(detectCoverageFormat("coverage/lcov.info", LCOV), "lcov");
    assert.equal(detectCoverageFormat("custom.txt", "TN:\nSF:a.ts\nend_of_record\n"), "lcov");
  });

  it("detects Istanbul by file name and content", () => {
    assert.equal(detectCoverageFormat("coverage/coverage-final.json", "{}"), "istanbul");
    assert.equal(
      detectCoverageFormat(
        "custom.json",
        JSON.stringify({ "a.ts": { statementMap: {}, s: {}, fnMap: {}, f: {} } }),
      ),
      "istanbul",
    );
  });

  it("returns null for unknown content", () => {
    assert.equal(detectCoverageFormat("random.txt", "hello world"), null);
  });
});

describe("parseCoverageReport", () => {
  it("rejects a report whose format is not in the configured list", () => {
    const result = parseCoverageReport({
      filePath: "coverage/lcov.info",
      content: LCOV,
      preferredFormats: ["istanbul"],
    });
    assert.equal(result.format, "lcov");
    assert.equal(result.records.length, 0);
    assert.ok(result.warnings[0]!.includes("configured formats"));
  });

  it("parses JSON summary reports", () => {
    const summary = JSON.stringify({
      total: { lines: { total: 10, covered: 8 } },
      "src/a.ts": {
        lines: { total: 4, covered: 3 },
        statements: { total: 5, covered: 4 },
        functions: { total: 1, covered: 1 },
        branches: { total: 2, covered: 1 },
      },
    });
    const result = parseCoverageReport({
      filePath: "coverage/coverage-summary.json",
      content: summary,
    });
    assert.equal(result.format, "istanbul");
    assert.equal(result.records.length, 1);
    assert.deepEqual(result.records[0]!.lines, { total: 4, covered: 3, uncoveredLines: [] });
  });

  it("reports invalid JSON without throwing", () => {
    const result = parseCoverageReport({
      filePath: "coverage/coverage-final.json",
      content: "{not json",
    });
    assert.equal(result.records.length, 0);
    assert.ok(result.warnings[0]!.includes("not valid JSON"));
  });
});
