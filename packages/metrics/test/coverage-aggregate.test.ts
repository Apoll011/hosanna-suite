// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  aggregateCoverage,
  coverageFromParsed,
  dedupeCoverageRecords,
  emptyMetric,
  metric,
} from "../src/coverage/aggregate.js";
import type { ResolvedCoverageRecord } from "../src/coverage/aggregate.js";
import type { CoverageSet, FileCoverage } from "../src/types.js";

function fileCoverage(partial: Partial<CoverageSet> & { uncoveredLines?: number[] }): FileCoverage {
  return {
    lines: partial.lines ?? emptyMetric(),
    statements: partial.statements ?? emptyMetric(),
    functions: partial.functions ?? emptyMetric(),
    branches: partial.branches ?? emptyMetric(),
    format: "lcov",
    reportPath: "coverage/lcov.info",
    uncoveredLines: partial.uncoveredLines ?? [],
    lineHitCountsAvailable: true,
  };
}

function record(
  absolutePath: string,
  coverage: FileCoverage,
  workspace = "pkg",
): ResolvedCoverageRecord {
  return {
    absolutePath,
    path: absolutePath.replace(/^\//, ""),
    workspace,
    coverage,
    lineHits: null,
    lineHitCountsAvailable: true,
  };
}

describe("metric", () => {
  it("computes percentage and clamps covered to total", () => {
    assert.deepEqual(metric(4, 2), { total: 4, covered: 2, uncovered: 2, percentage: 50 });
    assert.deepEqual(metric(4, 9), { total: 4, covered: 4, uncovered: 0, percentage: 100 });
    assert.deepEqual(metric(0, 0), { total: 0, covered: 0, uncovered: 0, percentage: null });
  });
});

describe("aggregateCoverage", () => {
  it("weights totals instead of averaging percentages", () => {
    const small = fileCoverage({ lines: metric(10, 10) });
    const large = fileCoverage({ lines: metric(90, 0) });
    const result = aggregateCoverage([{ coverage: small }, { coverage: large }]);
    assert.equal(result.lines.total, 100);
    assert.equal(result.lines.covered, 10);
    assert.equal(result.lines.percentage, 10);
  });

  it("does not treat missing metric data as zero coverage", () => {
    const withBranches = fileCoverage({ lines: metric(10, 5), branches: metric(4, 4) });
    const withoutBranches = fileCoverage({ lines: metric(10, 5) });
    const result = aggregateCoverage([{ coverage: withBranches }, { coverage: withoutBranches }]);
    assert.deepEqual(result.branches, { total: 4, covered: 4, uncovered: 0, percentage: 100 });
  });

  it("returns null percentages when nothing was measured", () => {
    const result = aggregateCoverage([{ coverage: fileCoverage({}) }]);
    assert.equal(result.lines.percentage, null);
    assert.equal(result.branches.percentage, null);
  });
});

describe("dedupeCoverageRecords", () => {
  it("merges overlapping records for the same file without double counting", () => {
    const first = record(
      "/repo/a.ts",
      fileCoverage({ lines: metric(4, 2), uncoveredLines: [3, 4] }),
    );
    const second = record("/repo/a.ts", fileCoverage({ lines: metric(4, 3), uncoveredLines: [4] }));

    const result = dedupeCoverageRecords([first, second]);
    assert.equal(result.duplicates, 1);
    assert.equal(result.records.length, 1);
    assert.equal(result.records[0]!.coverage.lines.total, 4);
    assert.equal(result.records[0]!.coverage.lines.covered, 3);
    assert.deepEqual(result.records[0]!.coverage.uncoveredLines, [4]);
  });

  it("keeps records for distinct files", () => {
    const result = dedupeCoverageRecords([
      record("/repo/a.ts", fileCoverage({ lines: metric(1, 1) })),
      record("/repo/b.ts", fileCoverage({ lines: metric(1, 0) })),
    ]);
    assert.equal(result.duplicates, 0);
    assert.equal(result.records.length, 2);
  });

  it("prefers the record with more measured units", () => {
    const thin = record("/repo/a.ts", fileCoverage({ lines: metric(2, 1) }));
    const full = record("/repo/a.ts", fileCoverage({ lines: metric(6, 3) }));
    const result = dedupeCoverageRecords([thin, full]);
    assert.equal(result.records[0]!.coverage.lines.total, 6);
  });
});

describe("coverageFromParsed", () => {
  it("maps optional parsed metrics to empty metrics", () => {
    const coverage = coverageFromParsed({
      rawPath: "a.ts",
      lines: { total: 2, covered: 1, uncoveredLines: [2] },
      statements: null,
      functions: null,
      branches: null,
    });
    assert.equal(coverage.lines.percentage, 50);
    assert.equal(coverage.statements.percentage, null);
    assert.equal(coverage.functions.percentage, null);
    assert.equal(coverage.branches.percentage, null);
  });
});
