// SPDX-License-Identifier: AGPL-3.0-only
export type MetricsCommand = "metrics" | "loc" | "coverage";

export type ReportFormat = "terminal" | "html" | "json" | "agent" | "csv";

export type WorkspaceKind = "app" | "package" | "root";

export type TestFramework =
  | "node-test"
  | "vitest"
  | "jest"
  | "mocha"
  | "playwright"
  | "unknown"
  | "none";

export type CoverageFormat = "lcov" | "istanbul";

export type FileClassification =
  | "production"
  | "unit-test"
  | "integration-test"
  | "e2e-test"
  | "test-utility"
  | "generated"
  | "excluded";

export type SourceLanguage = "typescript" | "tsx" | "javascript" | "jsx";

export type LocStats = {
  physicalLines: number;
  codeLines: number;
  commentLines: number;
  blankLines: number;
  mixedLines: number;
  logicalStatements: number;
};

export type CoverageMetric = {
  total: number;
  covered: number;
  uncovered: number;
  percentage: number | null;
};

export type CoverageSet = {
  lines: CoverageMetric;
  statements: CoverageMetric;
  functions: CoverageMetric;
  branches: CoverageMetric;
};

export type StatementCoverageDetail = {
  id: string;
  startLine: number;
  endLine: number;
  hits: number;
};

export type FunctionCoverageDetail = {
  id: string;
  name: string;
  startLine: number;
  hits: number;
};

export type BranchCoverageDetail = {
  id: string;
  type: string;
  startLine: number | null;
  outcomes: Array<{ index: number; line: number | null; hits: number }>;
};

export type FileCoverage = CoverageSet & {
  format: CoverageFormat;
  reportPath: string;
  uncoveredLines: number[];
  lineHits?: Array<{ line: number; hits: number }> | null;
  lineHitCountsAvailable?: boolean;
  statementDetails?: StatementCoverageDetail[] | null;
  functionDetails?: FunctionCoverageDetail[] | null;
  branchDetails?: BranchCoverageDetail[] | null;
  statementCoverageSource?: StatementCoverageSource;
};

export type FileCounts = {
  production: number;
  unitTests: number;
  integrationTests: number;
  e2eTests: number;
  testUtilities: number;
  generated: number;
  excluded: number;
  total: number;
};

export type CoverageScope = {
  measuredFiles: number;
  productionFiles: number;
  measuredCodeLoc: number;
  productionCodeLoc: number;
  measuredCodePercentage: number | null;
};

export type StatementCoverageSource = "reported" | "line-mapped" | "unavailable";

export type CoverageAvailability = StatementCoverageSource;

export type FileEvidence = "measured" | "direct-test" | "none";

export type EvidenceBreakdown = {
  measured: number;
  directTest: number;
  none: number;
};

export type TestScope = {
  filesWithDirectTests: number;
  productionFiles: number;
  codeLocWithDirectTests: number;
  productionCodeLoc: number;
  codePercentage: number | null;
  filePercentage: number | null;
};

export type AggregateMetrics = {
  loc: LocStats;
  testLoc: LocStats;
  testUtilityLoc: LocStats;
  fileCounts: FileCounts;
  testFileCount: number;
  testToProductionCodeRatio: number | null;
  testToProductionFileRatio: number | null;
  averageProductionFileLoc: number | null;
  averageTestFileLoc: number | null;
  coverage: CoverageSet;
  coverageScope: CoverageScope;
  coverageSources: Record<keyof CoverageSet, CoverageAvailability>;
  testScope: TestScope;
  evidence: EvidenceBreakdown;
};

export type WorkspaceInfo = {
  name: string;
  packageName: string | null;
  version: string | null;
  dir: string;
  relativeDir: string;
  kind: WorkspaceKind;
  testScript: string | null;
  testFramework: TestFramework;
  coverageProviders: string[];
};

export type CoverageReportInfo = {
  path: string;
  absolutePath: string;
  format: CoverageFormat;
  workspace: string;
  records: number;
  warnings: string[];
  modifiedAt: string | null;
  stale: boolean;
  statementCoverageSource: StatementCoverageSource;
};

export type CoverageReportStatus = {
  path: string;
  format: CoverageFormat;
  workspace: string;
  records: number;
  warnings: string[];
};

export type SourceFileRecord = {
  path: string;
  absolutePath: string;
  workspace: string;
  workspaceKind: WorkspaceKind;
  classification: FileClassification;
  language: SourceLanguage;
  loc: LocStats;
  excludedReason: string | null;
  coverage: FileCoverage | null;
  uncoveredLines: number[];
  evidence: FileEvidence | null;
  hasMatchingTestFile: boolean;
  matchingTestFiles: string[];
  directTestFileCount: number;
  directTestCodeLoc: number;
  modifiedAt: string | null;
};

export type WorkspaceReport = WorkspaceInfo & AggregateMetrics;

export type ThresholdConfig = {
  lines?: number;
  statements?: number;
  functions?: number;
  branches?: number;
};

export type ThresholdFailure = {
  metric: keyof ThresholdConfig;
  required: number;
  actual: number | null;
};

export type RunStatus = "passed" | "failed" | "skipped";

export type WorkspaceRunResult = {
  workspace: string;
  command: string;
  status: RunStatus;
  exitCode: number | null;
  durationMs: number;
  reason: string | null;
  outputTail: string[];
};

export type RunSummary = {
  attempted: boolean;
  status: RunStatus;
  results: WorkspaceRunResult[];
};

export type CoverageGapFile = {
  path: string;
  workspace: string;
  linePercentage: number;
  uncoveredLines: number;
};

export type TestingGaps = {
  productionFilesWithoutMatchingTest: string[];
  filesWithZeroLineCoverage: CoverageGapFile[];
  lowCoverageFiles: CoverageGapFile[];
  workspacesWithoutCoverage: string[];
  workspacesWithoutTests: string[];
};

export type HistorySnapshot = {
  generatedAt: string;
  productionCodeLoc: number;
  testCodeLoc: number;
  testToProductionCodeRatio: number | null;
  lineCoverage: number | null;
  branchCoverage: number | null;
  workspaces: number;
};

export type TrendInfo = {
  available: boolean;
  note: string;
};

export type MetricsReport = {
  schemaVersion: 1;
  generatedAt: string;
  tool: {
    name: string;
    version: string;
  };
  root: string;
  command: MetricsCommand;
  config: MetricsConfig;
  scope: {
    packages: string[];
    include: string[];
    exclude: string[];
  };
  summary: AggregateMetrics;
  workspaces: WorkspaceReport[];
  files: SourceFileRecord[];
  excludedFiles: Array<{
    path: string;
    workspace: string;
    classification: FileClassification;
    reason: string;
    loc: LocStats;
  }>;
  coverage: {
    available: boolean;
    reports: CoverageReportInfo[];
    warnings: string[];
    unmatchedRecords: number;
    duplicateRecords: number;
  };
  warnings: string[];
  gaps: TestingGaps;
  lowCoverageThreshold: number;
  thresholds: {
    config: ThresholdConfig;
    failures: ThresholdFailure[];
    passed: boolean | null;
  };
  run: RunSummary | null;
  history: {
    snapshots: HistorySnapshot[];
  };
  trends: TrendInfo;
};

export type MetricsConfig = {
  include: string[];
  exclude: string[];
  testPatterns: string[];
  integrationPatterns: string[];
  e2ePatterns: string[];
  testUtilityPatterns: string[];
  generatedPatterns: string[];
  coverage: {
    formats: CoverageFormat[];
    paths: string[];
    workspaces: Record<string, { paths: string[]; formats: CoverageFormat[] }>;
  };
  output: {
    dir: string;
    format: ReportFormat;
  };
  thresholds: ThresholdConfig;
  lowCoverageThreshold: number;
  includeRoot: boolean;
};

export type MetricsConfigInput = {
  include?: string[];
  exclude?: string[];
  testPatterns?: string[];
  integrationPatterns?: string[];
  e2ePatterns?: string[];
  testUtilityPatterns?: string[];
  generatedPatterns?: string[];
  coverage?: {
    formats?: CoverageFormat[];
    paths?: string[];
    workspaces?: Record<string, { paths?: string[]; formats?: CoverageFormat[] }>;
  };
  output?: {
    dir?: string;
    format?: ReportFormat;
  };
  thresholds?: ThresholdConfig;
  lowCoverageThreshold?: number;
  includeRoot?: boolean;
};

export type ParsedCoverageRecord = {
  rawPath: string;
  lines: { total: number; covered: number; uncoveredLines: number[] } | null;
  statements: { total: number; covered: number } | null;
  functions: { total: number; covered: number } | null;
  branches: { total: number; covered: number } | null;
  lineHits?: Map<number, number> | null;
  lineHitCountsAvailable?: boolean;
  statementDetails?: StatementCoverageDetail[] | null;
  functionDetails?: FunctionCoverageDetail[] | null;
  branchDetails?: BranchCoverageDetail[] | null;
  statementCoverageSource?: StatementCoverageSource;
};

export type ParsedCoverageReport = {
  format: CoverageFormat;
  records: ParsedCoverageRecord[];
  warnings: string[];
};
