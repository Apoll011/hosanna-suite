// SPDX-License-Identifier: AGPL-3.0-only
import { resolve } from "node:path";

import { buildAggregate } from "./aggregate.js";
import { DEFAULT_CONFIG, loadConfig, mergeConfig } from "./config.js";
import { applyCoverageToFiles } from "./coverage/apply.js";
import { discoverCoverage } from "./coverage/discover.js";
import { findRepoRoot, discoverWorkspaces, filterWorkspaces } from "./workspaces.js";
import { discoverSourceFiles } from "./source.js";
import { runWorkspaceCoverage } from "./run/execute.js";
import { toolVersion } from "./version.js";
import type {
  AggregateMetrics,
  CoverageMetric,
  CoverageSet,
  HistorySnapshot,
  MetricsCommand,
  MetricsConfig,
  MetricsConfigInput,
  MetricsReport,
  RunSummary,
  SourceFileRecord,
  ThresholdConfig,
  ThresholdFailure,
  WorkspaceInfo,
  WorkspaceReport,
} from "./types.js";

export type AnalyzeOptions = {
  root?: string;
  command?: MetricsCommand;
  packages?: string[];
  include?: string[];
  exclude?: string[];
  configPath?: string | null;
  run?: boolean;
  failUnder?: number | null;
  verbose?: boolean;
  onVerbose?: (message: string) => void;
  onRunOutput?: (line: string) => void;
};

export async function analyze(options: AnalyzeOptions = {}): Promise<MetricsReport> {
  const command = options.command ?? "metrics";
  const root = findRepoRoot(resolve(options.root ?? process.cwd()));
  const { config: loadedConfig, configPath } = await loadConfig({
    root,
    configPath: options.configPath,
  });

  const cliConfig: MetricsConfigInput = {};
  if (options.include?.length) cliConfig.include = options.include;
  if (options.exclude?.length) cliConfig.exclude = options.exclude;
  if (options.failUnder !== undefined && options.failUnder !== null) {
    cliConfig.thresholds = { lines: options.failUnder };
  }
  const config = mergeConfig(loadedConfig, cliConfig);

  if (options.run && command === "loc") {
    throw new Error("--run cannot be combined with the loc command; LOC analysis never runs tests.");
  }

  options.onVerbose?.(`Repository root: ${root}`);
  if (configPath) options.onVerbose?.(`Config: ${configPath}`);

  const allWorkspaces = discoverWorkspaces(root, config);
  const workspaces = filterWorkspaces(allWorkspaces, options.packages ?? []);
  if (workspaces.length === 0) {
    const available = allWorkspaces.map((workspace) => workspace.name).join(", ");
    throw new Error(
      `No workspaces matched ${(options.packages ?? []).join(", ") || "the requested filter"}. Available: ${available}`,
    );
  }
  options.onVerbose?.(`Workspaces: ${workspaces.map((workspace) => workspace.name).join(", ")}`);

  let run: RunSummary | null = null;
  if (options.run) {
    options.onVerbose?.("Running workspace tests with coverage enabled (explicit --run).");
    run = await runWorkspaceCoverage({
      root,
      workspaces,
      verbose: options.verbose,
      onWorkspaceStart: (workspace, display) => {
        options.onVerbose?.(`Running ${workspace.name}: ${display}`);
      },
      onWorkspaceFinish: (result) => {
        if (result.status === "failed") {
          options.onVerbose?.(`${result.workspace} failed with exit code ${result.exitCode}.`);
        }
      },
      onOutput: options.onRunOutput,
    });
  }

  const source = discoverSourceFiles({ root, workspaces, config });
  options.onVerbose?.(
    `Source files: ${source.files.length} analyzed, ${source.excludedFiles.length} generated/excluded.`,
  );
  for (const warning of source.warnings) options.onVerbose?.(warning);

  let coverageResult = {
    reports: [],
    records: [],
    warnings: [],
    unmatchedRecords: 0,
    duplicateRecords: 0,
  } as Awaited<ReturnType<typeof discoverCoverage>>;

  if (command !== "loc") {
    coverageResult = discoverCoverage({ root, workspaces, config });
    options.onVerbose?.(
      `Coverage reports: ${coverageResult.reports.length} report(s), ${coverageResult.records.length} file record(s).`,
    );
    markStaleReports(coverageResult.reports, source.files, coverageResult.warnings);
  }

  const applied = applyCoverageToFiles(source.files, coverageResult.records);
  const includedRecords = applied.includedRecords;
  for (const file of applied.files) {
    file.evidence =
      file.classification !== "production"
        ? null
        : file.coverage
          ? "measured"
          : file.hasMatchingTestFile
            ? "direct-test"
            : "none";
  }
  if (applied.derivedStatementFiles > 0) {
    options.onVerbose?.(
      `Derived statement coverage from line hits for ${applied.derivedStatementFiles} file(s); LCOV has no statement counters.`,
    );
  }

  const workspaceReports: WorkspaceReport[] = workspaces.map((workspace) => {
    const files = applied.files.filter((file) => file.workspace === workspace.name);
    const excluded = source.excludedFiles.filter((file) => file.workspace === workspace.name);
    const records = includedRecords.filter((record) => record.workspace === workspace.name);
    return {
      ...workspace,
      ...buildAggregate(files, records, excluded),
    };
  });

  const summary = buildAggregate(applied.files, includedRecords, source.excludedFiles);
  const coverageWarnings = [
    ...coverageResult.warnings,
    ...applied.warnings,
  ];
  const reportWarnings = uniqueWarnings([
    ...source.warnings,
    ...(command === "loc" ? ["LOC-only analysis: coverage reports were not read."] : []),
  ]);

  const gaps = buildGaps(applied.files, workspaceReports, config.lowCoverageThreshold);
  const thresholds = evaluateThresholds(summary.coverage, config.thresholds);

  const report: MetricsReport = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    tool: {
      name: "Hosanna Metrics",
      version: toolVersion(),
    },
    root,
    command,
    config,
    scope: {
      packages: options.packages ?? [],
      include: config.include,
      exclude: config.exclude,
    },
    summary,
    workspaces: workspaceReports,
    files: applied.files.sort((a, b) => a.path.localeCompare(b.path)),
    excludedFiles: source.excludedFiles.sort((a, b) => a.path.localeCompare(b.path)),
    coverage: {
      available: command !== "loc" && coverageResult.reports.length > 0,
      reports: coverageResult.reports,
      warnings: uniqueWarnings(coverageWarnings),
      unmatchedRecords: coverageResult.unmatchedRecords + applied.ignoredRecords,
      duplicateRecords: coverageResult.duplicateRecords,
    },
    warnings: reportWarnings,
    gaps,
    lowCoverageThreshold: config.lowCoverageThreshold,
    thresholds,
    run,
    history: {
      snapshots: [snapshot(summary, workspaceReports.length)],
    },
    trends: {
      available: false,
      note: "Only one report snapshot exists. Historical trends require comparing at least two generated reports.",
    },
  };

  return report;
}

function buildGaps(
  files: SourceFileRecord[],
  workspaces: WorkspaceReport[],
  lowCoverageThreshold: number,
): MetricsReport["gaps"] {
  const production = files.filter((file) => file.classification === "production");

  const productionFilesWithoutMatchingTest = production
    .filter((file) => !file.hasMatchingTestFile)
    .map((file) => file.path)
    .sort();

  const lowCoverageFiles = production
    .filter((file) => {
      const percentage = file.coverage?.lines.percentage;
      return percentage !== null && percentage !== undefined && percentage < lowCoverageThreshold;
    })
    .map((file) => ({
      path: file.path,
      workspace: file.workspace,
      linePercentage: file.coverage!.lines.percentage!,
      uncoveredLines: file.uncoveredLines.length,
    }))
    .sort((a, b) => a.linePercentage - b.linePercentage || a.path.localeCompare(b.path));

  const filesWithZeroLineCoverage = lowCoverageFiles.filter((file) => file.linePercentage === 0);

  const workspacesWithoutCoverage = workspaces
    .filter(
      (workspace) =>
        workspace.fileCounts.production > 0 && workspace.coverageScope.measuredFiles === 0,
    )
    .map((workspace) => workspace.name);

  const workspacesWithoutTests = workspaces
    .filter(
      (workspace) =>
        workspace.fileCounts.production > 0 &&
        workspace.testFileCount === 0 &&
        !workspace.testScript,
    )
    .map((workspace) => workspace.name);

  return {
    productionFilesWithoutMatchingTest,
    filesWithZeroLineCoverage,
    lowCoverageFiles,
    workspacesWithoutCoverage,
    workspacesWithoutTests,
  };
}

function evaluateThresholds(
  coverage: CoverageSet,
  thresholds: ThresholdConfig,
): MetricsReport["thresholds"] {
  const entries = Object.entries(thresholds).filter(([, value]) => typeof value === "number") as Array<
    [keyof ThresholdConfig, number]
  >;
  if (entries.length === 0) {
    return { config: thresholds, failures: [], passed: null };
  }

  const failures: ThresholdFailure[] = [];
  for (const [metric, required] of entries) {
    const actual = coverage[metric].percentage;
    if (actual === null || actual < required) {
      failures.push({ metric, required, actual });
    }
  }

  return { config: thresholds, failures, passed: failures.length === 0 };
}

function snapshot(summary: AggregateMetrics, workspaceCount: number): HistorySnapshot {
  return {
    generatedAt: new Date().toISOString(),
    productionCodeLoc: summary.loc.codeLines,
    testCodeLoc: summary.testLoc.codeLines,
    testToProductionCodeRatio: summary.testToProductionCodeRatio,
    lineCoverage: summary.coverage.lines.percentage,
    branchCoverage: summary.coverage.branches.percentage,
    workspaces: workspaceCount,
  };
}

function uniqueWarnings(warnings: string[]): string[] {
  return [...new Set(warnings.filter((warning) => warning.length > 0))];
}

function markStaleReports(
  reports: MetricsReport["coverage"]["reports"],
  files: SourceFileRecord[],
  warnings: string[],
): void {
  for (const report of reports) {
    if (!report.modifiedAt) continue;
    const reportTime = Date.parse(report.modifiedAt);
    if (Number.isNaN(reportTime)) continue;

    const changed = files.filter(
      (file) =>
        file.workspace === report.workspace &&
        file.classification === "production" &&
        file.modifiedAt !== null &&
        Date.parse(file.modifiedAt) > reportTime,
    ).length;

    if (changed === 0) continue;

    report.stale = true;
    warnings.push(
      `${report.path}: older than ${changed} production file(s) in ${report.workspace}; rerun that suite for current coverage.`,
    );
  }
}

export function coveragePercentage(metric: CoverageMetric): number | null {
  return metric.percentage;
}

export { DEFAULT_CONFIG };
