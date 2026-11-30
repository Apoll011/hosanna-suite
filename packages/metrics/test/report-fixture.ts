// SPDX-License-Identifier: AGPL-3.0-only
import { emptyCoverageSet, metric } from "../src/coverage/aggregate.js";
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

const file = (partial: Partial<SourceFileRecord> & { path: string }): SourceFileRecord => {
  const production = (partial.classification ?? "production") === "production";
  const matchingTestFiles =
    partial.matchingTestFiles ??
    (production && partial.hasMatchingTestFile !== false
      ? ["packages/pkg/test/index.test.ts"]
      : []);
  return {
    absolutePath: `/repo/${partial.path}`,
    workspace: "pkg",
    workspaceKind: "package",
    classification: "production",
    language: "typescript",
    loc: loc(production ? 10 : 5),
    excludedReason: null,
    coverage: null,
    uncoveredLines: [],
    evidence:
      partial.evidence ??
      (!production
        ? null
        : partial.coverage
          ? "measured"
          : matchingTestFiles.length
            ? "direct-test"
            : "none"),
    hasMatchingTestFile: partial.hasMatchingTestFile ?? matchingTestFiles.length > 0,
    matchingTestFiles,
    directTestFileCount: partial.directTestFileCount ?? matchingTestFiles.length,
    directTestCodeLoc: partial.directTestCodeLoc ?? (matchingTestFiles.length ? 5 : 0),
    modifiedAt: "2026-11-29T12:00:00.000Z",
    ...partial,
  };
};

export function makeReport(overrides: Partial<MetricsReport> = {}): MetricsReport {
  const coverage = emptyCoverageSet();
  coverage.lines = metric(100, 80);
  coverage.statements = metric(2, 1);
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
    loc: loc(20),
    testLoc: loc(5),
    testUtilityLoc: loc(0),
    fileCounts: {
      production: 2,
      unitTests: 1,
      integrationTests: 0,
      e2eTests: 0,
      testUtilities: 0,
      generated: 0,
      excluded: 0,
      total: 3,
    },
    testFileCount: 1,
    testToProductionCodeRatio: 25,
    testToProductionFileRatio: 50,
    averageProductionFileLoc: 10,
    averageTestFileLoc: 5,
    coverage,
    coverageSources: {
      lines: "reported",
      statements: "reported",
      functions: "reported",
      branches: "reported",
    },
    testScope: {
      filesWithDirectTests: 1,
      productionFiles: 2,
      codeLocWithDirectTests: 10,
      productionCodeLoc: 20,
      codePercentage: 50,
      filePercentage: 50,
    },
    evidence: { measured: 1, directTest: 0, none: 1 },
    coverageScope: {
      measuredFiles: 1,
      productionFiles: 2,
      measuredCodeLoc: 10,
      productionCodeLoc: 20,
      measuredCodePercentage: 50,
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
      loc: loc(20),
      testLoc: loc(5),
      testUtilityLoc: loc(0),
      fileCounts: workspace.fileCounts,
      testFileCount: 1,
      testToProductionCodeRatio: 25,
      testToProductionFileRatio: 50,
      averageProductionFileLoc: 10,
      averageTestFileLoc: 5,
      coverage,
      coverageSources: workspace.coverageSources,
      testScope: workspace.testScope,
      evidence: workspace.evidence,
      coverageScope: workspace.coverageScope,
    },
    workspaces: [workspace],
    files: [
      file({
        path: "packages/pkg/src/index.ts",
        evidence: "measured",
        coverage: {
          lines: metric(100, 80),
          statements: metric(2, 1),
          functions: metric(2, 1),
          branches: metric(3, 2),
          format: "istanbul",
          reportPath: "packages/pkg/coverage/coverage-final.json",
          statementCoverageSource: "reported",
          uncoveredLines: [3, 4, 9],
          lineHits: [
            { line: 1, hits: 1 },
            { line: 2, hits: 0 },
          ],
          lineHitCountsAvailable: false,
          statementDetails: [
            { id: "0", startLine: 1, endLine: 1, hits: 1 },
            { id: "1", startLine: 2, endLine: 3, hits: 0 },
          ],
          functionDetails: [
            { id: "0", name: "open", startLine: 1, hits: 1 },
            { id: "1", name: "close", startLine: 4, hits: 0 },
          ],
          branchDetails: [
            {
              id: "0",
              type: "if",
              startLine: 2,
              outcomes: [
                { index: 0, line: 2, hits: 1 },
                { index: 1, line: 3, hits: 0 },
                { index: 2, line: 4, hits: 1 },
              ],
            },
          ],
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
          path: "packages/pkg/coverage/coverage-final.json",
          absolutePath: "/repo/packages/pkg/coverage/coverage-final.json",
          format: "istanbul",
          workspace: "pkg",
          records: 1,
          warnings: [],
          statementCoverageSource: "reported",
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
        {
          path: "packages/pkg/src/index.ts",
          workspace: "pkg",
          linePercentage: 20,
          uncoveredLines: 3,
        },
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
