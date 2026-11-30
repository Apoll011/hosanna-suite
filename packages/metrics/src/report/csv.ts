// SPDX-License-Identifier: AGPL-3.0-only
import type { CoverageMetric, MetricsReport } from "../types.js";

const HEADERS = [
  "workspace",
  "workspace_kind",
  "path",
  "classification",
  "language",
  "physical_lines",
  "code_lines",
  "comment_lines",
  "blank_lines",
  "mixed_lines",
  "logical_statements",
  "line_total",
  "line_covered",
  "line_percentage",
  "statement_total",
  "statement_covered",
  "statement_percentage",
  "function_total",
  "function_covered",
  "function_percentage",
  "branch_total",
  "branch_covered",
  "branch_percentage",
  "uncovered_line_count",
  "uncovered_lines",
  "has_matching_test_file",
  "matching_test_files",
  "evidence",
  "direct_test_file_count",
  "direct_test_code_loc",
  "statement_coverage_source",
  "coverage_report",
  "line_hit_counts_available",
  "line_hits_json",
  "statement_details_json",
  "function_details_json",
  "branch_details_json",
];

export function renderCsv(report: MetricsReport): string {
  const rows: string[][] = [HEADERS];

  for (const file of report.files) {
    const coverage = file.coverage;
    rows.push([
      file.workspace,
      file.workspaceKind,
      file.path,
      file.classification,
      file.language,
      String(file.loc.physicalLines),
      String(file.loc.codeLines),
      String(file.loc.commentLines),
      String(file.loc.blankLines),
      String(file.loc.mixedLines),
      String(file.loc.logicalStatements),
      metricValue(coverage?.lines, "total"),
      metricValue(coverage?.lines, "covered"),
      metricValue(coverage?.lines, "percentage"),
      metricValue(coverage?.statements, "total"),
      metricValue(coverage?.statements, "covered"),
      metricValue(coverage?.statements, "percentage"),
      metricValue(coverage?.functions, "total"),
      metricValue(coverage?.functions, "covered"),
      metricValue(coverage?.functions, "percentage"),
      metricValue(coverage?.branches, "total"),
      metricValue(coverage?.branches, "covered"),
      metricValue(coverage?.branches, "percentage"),
      String(file.uncoveredLines.length),
      file.uncoveredLines.join(";"),
      file.hasMatchingTestFile ? "true" : "false",
      file.matchingTestFiles.join(";"),
      file.evidence ?? "",
      String(file.directTestFileCount),
      String(file.directTestCodeLoc),
      coverage
        ? coverage.statements.percentage === null
          ? "unavailable"
          : "reported"
        : "unavailable",
      coverage?.reportPath ?? "",
      coverage?.lineHitCountsAvailable === undefined ? "" : String(coverage.lineHitCountsAvailable),
      jsonCell(coverage?.lineHits),
      jsonCell(coverage?.statementDetails),
      jsonCell(coverage?.functionDetails),
      jsonCell(coverage?.branchDetails),
    ]);
  }

  return `${rows.map((row) => row.map(csvCell).join(",")).join("\n")}\n`;
}

function jsonCell(value: unknown): string {
  return value == null ? "" : JSON.stringify(value);
}

function metricValue(
  metric: CoverageMetric | undefined,
  key: "total" | "covered" | "percentage",
): string {
  if (!metric) return "";
  const value = metric[key];
  return value === null ? "" : String(value);
}

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
