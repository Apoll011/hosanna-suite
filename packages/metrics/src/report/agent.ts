// SPDX-License-Identifier: AGPL-3.0-only
import type { MetricsReport, SourceFileRecord } from "../types.js";

type AgentFinding = {
  priority: "high" | "medium" | "low";
  kind: string;
  workspace: string;
  path?: string;
  message: string;
  evidence: Record<string, unknown>;
  suggestedAction: string;
};

export function renderAgentJson(report: MetricsReport): string {
  const findings: AgentFinding[] = [];
  const productionFiles = report.files.filter((file) => file.classification === "production");

  for (const file of productionFiles) {
    addFileFindings(file, report.lowCoverageThreshold, findings);
  }

  for (const workspace of report.workspaces) {
    if (workspace.testFileCount === 0) {
      findings.push({
        priority: "high",
        kind: "workspace-without-tests",
        workspace: workspace.name,
        message: "Workspace has no test files.",
        evidence: {
          productionFiles: workspace.fileCounts.production,
          productionCodeLoc: workspace.loc.codeLines,
        },
        suggestedAction: "Add focused tests for the workspace's production modules.",
      });
    } else if (
      workspace.coverage.lines.percentage === null &&
      workspace.fileCounts.production > 0
    ) {
      findings.push({
        priority: "medium",
        kind: "workspace-without-coverage",
        workspace: workspace.name,
        message: "Workspace has tests but no line coverage report.",
        evidence: {
          testFiles: workspace.testFileCount,
          productionFiles: workspace.fileCounts.production,
        },
        suggestedAction: "Configure a supported coverage provider and regenerate coverage.",
      });
    }
  }

  findings.sort(
    (a, b) =>
      priorityRank(a.priority) - priorityRank(b.priority) ||
      a.workspace.localeCompare(b.workspace) ||
      (a.path ?? "").localeCompare(b.path ?? "") ||
      a.kind.localeCompare(b.kind),
  );

  return `${JSON.stringify(
    {
      schemaVersion: 1,
      reportType: "hosanna-metrics-agent",
      generatedAt: report.generatedAt,
      repository: report.root,
      scope: report.scope,
      thresholds: {
        lowCoveragePercent: report.lowCoverageThreshold,
        configured: report.thresholds.config,
        passed: report.thresholds.passed,
        failures: report.thresholds.failures,
      },
      summary: {
        loc: report.summary.loc,
        testLoc: report.summary.testLoc,
        testUtilityLoc: report.summary.testUtilityLoc,
        fileCounts: report.summary.fileCounts,
        testFileCount: report.summary.testFileCount,
        testToProductionCodeRatio: report.summary.testToProductionCodeRatio,
        coverage: report.summary.coverage,
        coverageSources: report.summary.coverageSources,
        coverageScope: report.summary.coverageScope,
      },
      workspaces: report.workspaces.map((workspace) => ({
        name: workspace.name,
        path: workspace.relativeDir,
        kind: workspace.kind,
        testFramework: workspace.testFramework,
        production: workspace.loc,
        tests: workspace.testLoc,
        productionFileCount: workspace.fileCounts.production,
        testToProductionCodeRatio: workspace.testToProductionCodeRatio,
        coverage: workspace.coverage,
        coverageScope: workspace.testScope,
        coverageSources: workspace.coverageSources,
      })),
      testFiles: report.files
        .filter(
          (file) =>
            file.classification === "unit-test" ||
            file.classification === "integration-test" ||
            file.classification === "e2e-test",
        )
        .map((file) => ({
          path: file.path,
          workspace: file.workspace,
          classification: file.classification,
          loc: file.loc,
        })),
      productionFiles: productionFiles.map((file) => ({
        path: file.path,
        workspace: file.workspace,
        language: file.language,
        loc: file.loc,
        hasMatchingTestFile: file.hasMatchingTestFile,
        matchingTestFiles: file.matchingTestFiles,
        evidence: file.evidence,
        coverage: file.coverage,
        uncoveredLines: file.uncoveredLines,
      })),
      gaps: report.gaps,
      coverageReports: report.coverage,
      warnings: report.warnings,
      findings,
      interpretation: {
        testToProductionCodeRatio: "Test code volume is not test coverage.",
        matchingTestFiles:
          "Filename or import matching is evidence only, not proof that a test asserts behavior.",
        coverage:
          "Counters are provider-reported. Null percentages mean the provider did not supply that counter.",
      },
    },
    null,
    2,
  )}\n`;
}

function addFileFindings(
  file: SourceFileRecord,
  lowCoverageThreshold: number,
  findings: AgentFinding[],
): void {
  const coverage = file.coverage;
  if (!file.hasMatchingTestFile) {
    findings.push({
      priority: "high",
      kind: "production-file-without-matching-test",
      workspace: file.workspace,
      path: file.path,
      message: "No test file was linked by filename or relative import matching.",
      evidence: { loc: file.loc, evidence: file.evidence },
      suggestedAction: "Add a focused test file and verify it exercises this module's behavior.",
    });
  }

  if (!coverage) {
    findings.push({
      priority: "high",
      kind: "production-file-without-coverage",
      workspace: file.workspace,
      path: file.path,
      message: "No coverage record was found for this production file.",
      evidence: { loc: file.loc, hasMatchingTestFile: file.hasMatchingTestFile },
      suggestedAction:
        "Check provider include/exclude configuration, then add tests for uncovered behavior.",
    });
    return;
  }

  const linePercentage = coverage.lines.percentage;
  if (linePercentage === 0) {
    findings.push({
      priority: "high",
      kind: "zero-line-coverage",
      workspace: file.workspace,
      path: file.path,
      message: "The file has zero reported line coverage.",
      evidence: { lines: coverage.lines, uncoveredLines: file.uncoveredLines },
      suggestedAction: "Add tests that execute this module and assert its important behavior.",
    });
  } else if (linePercentage !== null && linePercentage < lowCoverageThreshold) {
    findings.push({
      priority: "medium",
      kind: "low-line-coverage",
      workspace: file.workspace,
      path: file.path,
      message: `Line coverage is below the ${lowCoverageThreshold}% project threshold.`,
      evidence: { lines: coverage.lines, uncoveredLines: file.uncoveredLines },
      suggestedAction:
        "Prioritize uncovered lines that represent meaningful behavior or error paths.",
    });
  }

  const uncoveredStatements = coverage.statementDetails?.filter((item) => item.hits === 0) ?? [];
  const uncoveredFunctions = coverage.functionDetails?.filter((item) => item.hits === 0) ?? [];
  const uncoveredBranches =
    coverage.branchDetails?.flatMap((branch) =>
      branch.outcomes
        .filter((outcome) => outcome.hits === 0)
        .map((outcome) => ({
          type: branch.type,
          branchId: branch.id,
          line: outcome.line ?? branch.startLine,
          outcome: outcome.index,
        })),
    ) ?? [];

  if (uncoveredStatements.length > 0) {
    findings.push({
      priority: "medium",
      kind: "uncovered-statements",
      workspace: file.workspace,
      path: file.path,
      message: `${uncoveredStatements.length} reported statements were not executed.`,
      evidence: { statements: uncoveredStatements },
      suggestedAction:
        "Add tests for uncovered statements, especially branches that encode distinct outcomes.",
    });
  }
  if (uncoveredFunctions.length > 0) {
    findings.push({
      priority: "medium",
      kind: "untested-functions",
      workspace: file.workspace,
      path: file.path,
      message: `${uncoveredFunctions.length} reported functions were not executed.`,
      evidence: { functions: uncoveredFunctions },
      suggestedAction:
        "Add direct behavior tests for unexecuted functions where they are part of the supported API.",
    });
  }
  if (uncoveredBranches.length > 0) {
    findings.push({
      priority: "medium",
      kind: "untested-branch-outcomes",
      workspace: file.workspace,
      path: file.path,
      message: `${uncoveredBranches.length} reported branch outcomes were not executed.`,
      evidence: { branches: uncoveredBranches },
      suggestedAction:
        "Add cases for the missing true/false, switch, or conditional-expression outcomes.",
    });
  }
}

function priorityRank(priority: AgentFinding["priority"]): number {
  return priority === "high" ? 0 : priority === "medium" ? 1 : 2;
}
