// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildAggregate, countByClassification, sumLoc } from "../src/aggregate.js";
import type { ResolvedCoverageRecord } from "../src/coverage/aggregate.js";
import type { FileClassification, LocStats, SourceFileRecord } from "../src/types.js";

const loc = (codeLines: number): LocStats => ({
  physicalLines: codeLines,
  codeLines,
  commentLines: 0,
  blankLines: 0,
  mixedLines: 0,
  logicalStatements: codeLines,
});

function file(
  path: string,
  classification: FileClassification,
  codeLines: number,
  coverage: SourceFileRecord["coverage"] = null,
): SourceFileRecord {
  return {
    path,
    absolutePath: `/repo/${path}`,
    workspace: "pkg",
    workspaceKind: "package",
    classification,
    language: "typescript",
    loc: loc(codeLines),
    excludedReason: null,
    coverage,
    uncoveredLines: coverage?.uncoveredLines ?? [],
    evidence: classification === "production" ? (coverage ? "measured" : "direct-test") : null,
    hasMatchingTestFile: classification === "production" ? true : false,
    matchingTestFiles: [],
    directTestFileCount: classification === "production" ? 1 : 0,
    directTestCodeLoc: classification === "production" ? 4 : 0,
    modifiedAt: null,
  };
}

const coverageRecord = (
  path: string,
  total: number,
  covered: number,
): ResolvedCoverageRecord => ({
  absolutePath: `/repo/${path}`,
  path,
  workspace: "pkg",
  coverage: {
    lines: { total, covered, uncovered: total - covered, percentage: (covered / total) * 100 },
    statements: { total: 0, covered: 0, uncovered: 0, percentage: null },
    functions: { total: 0, covered: 0, uncovered: 0, percentage: null },
    branches: { total: 0, covered: 0, uncovered: 0, percentage: null },
    format: "lcov",
    reportPath: "pkg/coverage/lcov.info",
    uncoveredLines: [],
  },
});

describe("buildAggregate", () => {
  it("separates production, test, and test utility code", () => {
    const aggregate = buildAggregate(
      [
        file("src/a.ts", "production", 100),
        file("src/b.ts", "production", 50),
        file("test/a.test.ts", "unit-test", 40),
        file("test/integration/c.test.ts", "integration-test", 20),
        file("tests/e2e/d.spec.ts", "e2e-test", 10),
        file("test/setup-env.ts", "test-utility", 5),
      ],
      [],
    );

    assert.equal(aggregate.loc.codeLines, 150);
    assert.equal(aggregate.testLoc.codeLines, 70);
    assert.equal(aggregate.testUtilityLoc.codeLines, 5);
    assert.equal(aggregate.testFileCount, 3);
    assert.equal(aggregate.fileCounts.production, 2);
    assert.equal(aggregate.fileCounts.unitTests, 1);
    assert.equal(aggregate.fileCounts.integrationTests, 1);
    assert.equal(aggregate.fileCounts.e2eTests, 1);
    assert.equal(aggregate.fileCounts.testUtilities, 1);
  });

  it("computes test-to-production ratios from code lines", () => {
    const aggregate = buildAggregate(
      [file("src/a.ts", "production", 100), file("test/a.test.ts", "unit-test", 25)],
      [],
    );
    assert.equal(aggregate.testToProductionCodeRatio, 25);
    assert.equal(aggregate.testToProductionFileRatio, 100);
    assert.equal(aggregate.averageProductionFileLoc, 100);
    assert.equal(aggregate.averageTestFileLoc, 25);
  });

  it("returns null ratios when there is no production code", () => {
    const aggregate = buildAggregate([file("test/a.test.ts", "unit-test", 10)], []);
    assert.equal(aggregate.loc.codeLines, 0);
    assert.equal(aggregate.testToProductionCodeRatio, null);
    assert.equal(aggregate.testToProductionFileRatio, null);
    assert.equal(aggregate.averageProductionFileLoc, null);
  });

  it("weights coverage across files rather than averaging percentages", () => {
    const files = [
      file("src/small.ts", "production", 10, {
        lines: { total: 10, covered: 10, uncovered: 0, percentage: 100 },
        statements: { total: 0, covered: 0, uncovered: 0, percentage: null },
        functions: { total: 0, covered: 0, uncovered: 0, percentage: null },
        branches: { total: 0, covered: 0, uncovered: 0, percentage: null },
        format: "lcov",
        reportPath: "pkg/coverage/lcov.info",
        uncoveredLines: [],
      }),
      file("src/large.ts", "production", 90, {
        lines: { total: 90, covered: 0, uncovered: 90, percentage: 0 },
        statements: { total: 0, covered: 0, uncovered: 0, percentage: null },
        functions: { total: 0, covered: 0, uncovered: 0, percentage: null },
        branches: { total: 0, covered: 0, uncovered: 0, percentage: null },
        format: "lcov",
        reportPath: "pkg/coverage/lcov.info",
        uncoveredLines: [],
      }),
    ];

    const aggregate = buildAggregate(files, [
      coverageRecord("src/small.ts", 10, 10),
      coverageRecord("src/large.ts", 90, 0),
    ]);

    assert.equal(aggregate.coverage.lines.total, 100);
    assert.equal(aggregate.coverage.lines.percentage, 10);
  });

  it("reports coverage scope so partial data is not mistaken for full coverage", () => {
    const aggregate = buildAggregate(
      [
        file("src/measured.ts", "production", 10, {
          lines: { total: 5, covered: 5, uncovered: 0, percentage: 100 },
          statements: { total: 0, covered: 0, uncovered: 0, percentage: null },
          functions: { total: 0, covered: 0, uncovered: 0, percentage: null },
          branches: { total: 0, covered: 0, uncovered: 0, percentage: null },
          format: "lcov",
          reportPath: "pkg/coverage/lcov.info",
          uncoveredLines: [],
        }),
        file("src/unmeasured.ts", "production", 30),
      ],
      [coverageRecord("src/measured.ts", 5, 5)],
    );

    assert.equal(aggregate.coverageScope.measuredFiles, 1);
    assert.equal(aggregate.coverageScope.productionFiles, 2);
    assert.equal(aggregate.coverageScope.measuredCodeLoc, 10);
    assert.equal(aggregate.coverageScope.productionCodeLoc, 40);
    assert.equal(aggregate.coverageScope.measuredCodePercentage, 25);
  });
});

describe("sumLoc", () => {
  it("adds counters across files", () => {
    const total = sumLoc([file("a.ts", "production", 10), file("b.ts", "production", 5)]);
    assert.equal(total.codeLines, 15);
    assert.equal(total.physicalLines, 15);
  });
});

describe("countByClassification", () => {
  it("counts every classification", () => {
    const counts = countByClassification([
      file("src/a.ts", "production", 1),
      file("test/a.test.ts", "unit-test", 1),
      file("test/setup.ts", "test-utility", 1),
    ]);
    assert.equal(counts.production, 1);
    assert.equal(counts["unit-test"], 1);
    assert.equal(counts["test-utility"], 1);
    assert.equal(counts.generated, 0);
  });
});
