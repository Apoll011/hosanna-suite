// SPDX-License-Identifier: AGPL-3.0-only
export { analyze, coveragePercentage } from "./analyze.js";
export type { AnalyzeOptions } from "./analyze.js";
export { buildAggregate, sumLoc, countByClassification } from "./aggregate.js";
export { classifyFile, isGeneratedHeader, isExcludedPath, matchesAny } from "./classify.js";
export {
  DEFAULT_CONFIG,
  configFormat,
  defineConfig,
  findConfigFile,
  loadConfig,
  mergeConfig,
  validateConfig,
} from "./config.js";
export { applyCoverageToFiles } from "./coverage/apply.js";
export {
  aggregateCoverage,
  coverageFromParsed,
  dedupeCoverageRecords,
  emptyCoverageSet,
  emptyMetric,
  metric,
} from "./coverage/aggregate.js";
export { discoverCoverage } from "./coverage/discover.js";
export { parseIstanbulJson } from "./coverage/istanbul.js";
export { parseLcov } from "./coverage/lcov.js";
export {
  COVERAGE_PARSERS,
  detectCoverageFormat,
  parseCoverageReport,
} from "./coverage/parsers.js";
export { addLoc, analyzeLoc, emptyLoc, isSourceExtension, languageForPath } from "./loc.js";
export {
  normalizeCoveragePath,
  normalizeRelativePath,
  relativeTo,
  repoPath,
  resolveCoverageFilePath,
  toPosix,
} from "./paths.js";
export { renderCsv } from "./report/csv.js";
export { renderHtml } from "./report/html.js";
export { renderJson, serializeReport } from "./report/json.js";
export { renderTerminal } from "./report/terminal.js";
export {
  renderReport,
  resolveOutputPath,
  writeReportFile,
} from "./report/write.js";
export { buildCoverageCommand } from "./run/coverage-command.js";
export { runWorkspaceCoverage } from "./run/execute.js";
export { discoverSourceFiles } from "./source.js";
export type {
  AggregateMetrics,
  CoverageFormat,
  CoverageMetric,
  CoverageSet,
  FileClassification,
  FileCoverage,
  FileCounts,
  HistorySnapshot,
  LocStats,
  MetricsCommand,
  MetricsConfig,
  MetricsConfigInput,
  MetricsReport,
  ReportFormat,
  SourceFileRecord,
  SourceLanguage,
  TestFramework,
  ThresholdConfig,
  WorkspaceInfo,
  WorkspaceKind,
  WorkspaceReport,
} from "./types.js";
export { toolVersion } from "./version.js";
export {
  detectTestFramework,
  discoverWorkspaces,
  filterWorkspaces,
  findRepoRoot,
  workspaceForPath,
} from "./workspaces.js";
