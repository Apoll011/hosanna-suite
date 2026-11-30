// SPDX-License-Identifier: AGPL-3.0-only
import { emptyCoverageSet, emptyMetric, metric } from "../src/coverage/aggregate.js";
import { DEFAULT_CONFIG } from "../src/config.js";
import type { MetricsReport, SourceFileRecord, WorkspaceReport } from "../src/types.js";

const loc = (codeLines: number) => ({
  physicalLines: codeLines + 4,
  codeLines,
  commentLines: 3,
  blankLines: 1,
  mixedLines: 1,
  logicalStatements: Math.max(1, Math.round(codeLines / 2)),
});

const file = (partial: Partial<SourceFileRecord> & { path: string }): SourceFileRecord => ({
  absolutePath: `/repo/${partial.path}`,
  workspace: "pkg",
  workspaceKind: "package",
  classification: "production",
  language: "typescript",
  loc: loc(10),
  excludedReason: null,
  coverage: null,
  uncoveredLines: [],
  hasMatchingTestFile: true,
  matchingTestFiles: [],
  ...partial,
});

export function makeReport(overrides: Partial<MetricsReport> = {}): MetricsReport {
  const coverage = emptyCoverageSet();
  coverage.lines = metric(100, 80);
  coverage.functions = metric(20, 10);
  coverage.branches = metric(10, 2);

  const workspace: WorkspaceReport = {
    name: "pkg",
    packageName: "@hosanna/pkg",
    version: "1.0.0",
    dir: "/repo/packages/pkg",
    relativeDir: "packages/pkg",
    kind: "package",
    testScript: "tsx --test",
    testFramework: "node-test",
    coverageProviders: [],
    loc: loc(10),
    testLoc: loc(5),
    testUtilityLoc: loc(0),
    fileCounts: {
      production: 1,
      unitTests: 1,
      integrationTests: 0,
      e2eTests: 0,
      testUtilities: 0,
      generated: 0,
      excluded: 0,
      total: 2,
    },
    testFileCount: 1,
    testToProductionCodeRatio: 50,
    testToProductionFileRatio: 100,
    averageProductionFileLoc: 10,
    averageTestFileLoc: 5,
    coverage,
    coverageScope: {
      measuredFiles: 1,
      productionFiles: 1,
      measuredCodeLoc: 10,
      productionCodeLoc: 10,
      measuredCodePercentage: 100,
    },
  };

  return {
    schemaVersion: 1,
    generatedAt: "2026-11-30T12:00:00.000Z",
    tool: { name: "Hosanna Metrics", version: "0.1.0" },
    root: "/repo",
    command: "metrics",
    config: DEFAULT_CONFIG,
    scope: { packages: [], include: DEFAULT_CONFIG.include, exclude: DEFAULT_CONFIG.exclude },
    summary: {
      loc: loc(10),
      testLoc: loc(5),
      testUtilityLoc: loc(0),
      fileCounts: workspace.fileCounts,
      testFileCount: 1,
      testToProductionCodeRatio: 50,
      testToProductionFileRatio: 100,
      averageProductionFileLoc: 10,
      averageTestFileLoc: 5,
      coverage,
      coverageScope: workspace.coverageScope,
    },
    workspaces: [workspace],
    files: [
      file({
        path: "packages/pkg/src/index.ts",
        coverage: {
          lines: metric(100, 80),
          statements: emptyMetric(),
          functions: metric(20, 10),
          branches: metric(10, 2),
          format: "lcov",
          reportPath: "packages/pkg/coverage/lcov.info",
          uncoveredLines: [3, 4, 9],
        },
        uncoveredLines: [3, 4, 9],
      }),
      file({
        path: "packages/pkg/src/no-data.ts",
        hasMatchingTestFile: false,
        coverage: null,
      }),
      file({
        path: "packages/pkg/test/index.test.ts",
        classification: "unit-test",
        loc: loc(5),
        matchingTestFiles: [],
      }),
    ],
    excludedFiles: [
      {
        path: "packages/types/src/schema.ts",
        workspace: "pkg",
        classification: "generated",
        reason: "generated file header",
        loc: loc(0),
      },
    ],
    coverage: {
      available: true,
      reports: [
        {
          path: "packages/pkg/coverage/lcov.info",
          absolutePath: "/repo/packages/pkg/coverage/lcov.info",
          format: "lcov",
          workspace: "pkg",
          records: 1,
          warnings: [],
        },
      ],
      warnings: [],
      unmatchedRecords: 0,
      duplicateRecords: 0,
    },
    warnings: [],
    gaps: {
      productionFilesWithoutMatchingTest: ["packages/pkg/src/no-data.ts"],
      filesWithZeroLineCoverage: [],
      lowCoverageFiles: [
        { path: "packages/pkg/src/index.ts", workspace: "pkg", linePercentage: 20, uncoveredLines: 3 },
      ],
      workspacesWithoutCoverage: [],
      workspacesWithoutTests: [],
    },
    lowCoverageThreshold: 50,
    thresholds: { config: {}, failures: [], passed: null },
    run: null,
    history: {
      snapshots: [
        {
          generatedAt: "2026-11-30T12:00:00.000Z",
          productionCodeLoc: 10,
          testCodeLoc: 5,
          testToProductionCodeRatio: 50,
          lineCoverage: 80,
          branchCoverage: 20,
          workspaces: 1,
        },
      ],
    },
    trends: { available: false, note: "single snapshot" },
    ...overrides,
  };
}
