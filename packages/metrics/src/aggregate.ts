// SPDX-License-Identifier: AGPL-3.0-only
import type { ResolvedCoverageRecord } from "./coverage/aggregate.js";
import { aggregateCoverage } from "./coverage/aggregate.js";
import { addLoc, emptyLoc } from "./loc.js";
import type {
  AggregateMetrics,
  FileClassification,
  FileCounts,
  LocStats,
  SourceFileRecord,
} from "./types.js";

export type ExcludedRecord = {
  path: string;
  workspace: string;
  classification: FileClassification;
  reason: string;
  loc: LocStats;
};

export function buildAggregate(
  files: SourceFileRecord[],
  coverageRecords: ResolvedCoverageRecord[],
  excludedFiles: ExcludedRecord[] = [],
): AggregateMetrics {
  const productionFiles = files.filter((file) => file.classification === "production");
  const unitTests = files.filter((file) => file.classification === "unit-test");
  const integrationTests = files.filter((file) => file.classification === "integration-test");
  const e2eTests = files.filter((file) => file.classification === "e2e-test");
  const testFiles = [...unitTests, ...integrationTests, ...e2eTests];
  const testUtilities = files.filter((file) => file.classification === "test-utility");

  const loc = sumLoc(productionFiles);
  const testLoc = sumLoc(testFiles);
  const testUtilityLoc = sumLoc(testUtilities);
  const productionCodeLoc = loc.codeLines;
  const testCodeLoc = testLoc.codeLines;

  const fileCounts: FileCounts = {
    production: productionFiles.length,
    unitTests: unitTests.length,
    integrationTests: integrationTests.length,
    e2eTests: e2eTests.length,
    testUtilities: testUtilities.length,
    generated: excludedFiles.filter((file) => file.classification === "generated").length,
    excluded: excludedFiles.filter((file) => file.classification === "excluded").length,
    total: files.length + excludedFiles.length,
  };

  return {
    loc,
    testLoc,
    testUtilityLoc,
    fileCounts,
    testFileCount: testFiles.length,
    testToProductionCodeRatio:
      productionCodeLoc > 0 ? (testCodeLoc / productionCodeLoc) * 100 : null,
    testToProductionFileRatio:
      productionFiles.length > 0 ? (testFiles.length / productionFiles.length) * 100 : null,
    averageProductionFileLoc:
      productionFiles.length > 0 ? productionCodeLoc / productionFiles.length : null,
    averageTestFileLoc: testFiles.length > 0 ? testCodeLoc / testFiles.length : null,
    coverage: aggregateCoverage(coverageRecords),
    coverageScope: coverageScope(productionFiles, productionCodeLoc),
    coverageSources: coverageSources(productionFiles),
    testScope: testScope(productionFiles, productionCodeLoc),
    evidence: evidenceBreakdown(productionFiles),
  };
}

function evidenceBreakdown(
  productionFiles: SourceFileRecord[],
): AggregateMetrics["evidence"] {
  const breakdown: AggregateMetrics["evidence"] = { measured: 0, directTest: 0, none: 0 };
  for (const file of productionFiles) {
    if (file.evidence === "measured") breakdown.measured += 1;
    else if (file.evidence === "direct-test") breakdown.directTest += 1;
    else breakdown.none += 1;
  }
  return breakdown;
}

function coverageSources(
  productionFiles: SourceFileRecord[],
): AggregateMetrics["coverageSources"] {
  const result: AggregateMetrics["coverageSources"] = {
    lines: "unavailable",
    statements: "unavailable",
    functions: "unavailable",
    branches: "unavailable",
  };

  for (const file of productionFiles) {
    if (!file.coverage) continue;
    if (file.coverage.lines.percentage !== null) result.lines = "reported";
    if (file.coverage.functions.percentage !== null) result.functions = "reported";
    if (file.coverage.branches.percentage !== null) result.branches = "reported";
    if (file.coverage.statementCoverageSource === "line-mapped") {
      if (result.statements !== "reported") result.statements = "line-mapped";
    } else if (file.coverage.statements.percentage !== null) {
      result.statements = "reported";
    }
  }

  return result;
}

function testScope(
  productionFiles: SourceFileRecord[],
  productionCodeLoc: number,
): AggregateMetrics["testScope"] {
  const tested = productionFiles.filter((file) => file.hasMatchingTestFile);
  const testedCodeLoc = tested.reduce((total, file) => total + file.loc.codeLines, 0);

  return {
    filesWithDirectTests: tested.length,
    productionFiles: productionFiles.length,
    codeLocWithDirectTests: testedCodeLoc,
    productionCodeLoc,
    codePercentage: productionCodeLoc > 0 ? (testedCodeLoc / productionCodeLoc) * 100 : null,
    filePercentage:
      productionFiles.length > 0 ? (tested.length / productionFiles.length) * 100 : null,
  };
}

function coverageScope(
  productionFiles: SourceFileRecord[],
  productionCodeLoc: number,
): AggregateMetrics["coverageScope"] {
  const measured = productionFiles.filter((file) => file.coverage !== null);
  const measuredCodeLoc = measured.reduce((total, file) => total + file.loc.codeLines, 0);
  return {
    measuredFiles: measured.length,
    productionFiles: productionFiles.length,
    measuredCodeLoc,
    productionCodeLoc,
    measuredCodePercentage:
      productionCodeLoc > 0 ? (measuredCodeLoc / productionCodeLoc) * 100 : null,
  };
}

export function sumLoc(files: SourceFileRecord[]): LocStats {
  return files.reduce((total, file) => addLoc(total, file.loc), emptyLoc());
}

export function countByClassification(
  files: SourceFileRecord[],
): Record<FileClassification, number> {
  const counts: Record<FileClassification, number> = {
    production: 0,
    "unit-test": 0,
    "integration-test": 0,
    "e2e-test": 0,
    "test-utility": 0,
    generated: 0,
    excluded: 0,
  };
  for (const file of files) counts[file.classification] += 1;
  return counts;
}
