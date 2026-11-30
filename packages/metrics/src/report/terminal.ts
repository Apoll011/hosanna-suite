// SPDX-License-Identifier: AGPL-3.0-only
import type { CoverageMetric, MetricsReport, WorkspaceReport } from "../types.js";

export type TerminalOptions = {
  color?: boolean;
  width?: number;
  verbose?: boolean;
};

type Column = {
  header: string;
  align?: "left" | "right";
  max?: number;
};

export function renderTerminal(report: MetricsReport, options: TerminalOptions = {}): string {
  const color = options.color ?? useColor();
  const width = clamp(options.width ?? process.stdout.columns ?? 100, 78, 120);
  const out: string[] = [];

  out.push(style("Hosanna Metrics", "title", color));
  out.push(
    style(
      `Monorepo code health | generated ${formatDate(report.generatedAt)} | report schema v${report.schemaVersion}`,
      "muted",
      color,
    ),
  );
  out.push(`Root: ${report.root}`);
  out.push(
    `Scope: ${
      report.scope.packages.length > 0
        ? report.scope.packages.join(", ")
        : `all workspaces (${report.workspaces.length})`
    }`,
  );
  out.push(`Command: ${commandLabel(report.command)}`);
  out.push("");

  out.push(style("Overview", "section", color));
  const summary = report.summary;
  out.push(
    `  ${pad("Production code", 20)} ${formatInteger(summary.loc.codeLines).padStart(10)} LOC   ${formatInteger(summary.fileCounts.production).padStart(6)} files`,
  );
  out.push(
    `  ${pad("Test code", 20)} ${formatInteger(summary.testLoc.codeLines).padStart(10)} LOC   ${formatInteger(summary.testFileCount).padStart(6)} files`,
  );
  out.push(
    `  ${pad("Test utility code", 20)} ${formatInteger(summary.testUtilityLoc.codeLines).padStart(10)} LOC   ${formatInteger(summary.fileCounts.testUtilities).padStart(6)} files`,
  );
  out.push(
    `  ${pad("Test/code ratio", 20)} ${formatPercent(summary.testToProductionCodeRatio).padStart(10)}       ${style("test-code-to-production-code (not coverage)", "muted", color)}`,
  );
  out.push(
    `  ${pad("Test/file ratio", 20)} ${formatPercent(summary.testToProductionFileRatio).padStart(10)}       ${style("test files per production file", "muted", color)}`,
  );
  out.push(
    `  ${pad("Average file size", 20)} ${formatDecimal(summary.averageProductionFileLoc).padStart(10)} LOC   production code lines per file`,
  );
  out.push(
    `  ${pad("Comments / blanks", 20)} ${formatInteger(summary.loc.commentLines).padStart(10)} / ${formatInteger(summary.loc.blankLines)}`,
  );
  out.push(
    `  ${pad("Logical statements", 20)} ${formatInteger(summary.loc.logicalStatements).padStart(10)}       AST statements (not physical lines)`,
  );
  out.push(
    `  ${pad("Direct-test scope", 20)} ${formatInteger(summary.testScope.filesWithDirectTests).padStart(10)} / ${formatInteger(summary.testScope.productionFiles)} files   ${formatPercent(summary.testScope.codePercentage)} of production LOC has an import-matched test`,
  );
  out.push(
    `  ${pad("Coverage evidence", 20)} ${formatInteger(summary.evidence.measured).padStart(10)} measured   ${formatInteger(summary.evidence.directTest).padStart(6)} direct-test linked   ${formatInteger(summary.evidence.none).padStart(6)} no direct evidence`,
  );
  out.push("");

  out.push(style("Coverage", "section", color));
  if (!report.coverage.available) {
    out.push(`  ${style("unavailable", "warning", color)}: no coverage reports were found.`);
    out.push(
      style(
        "  Coverage is never inferred from test files. Generate LCOV or Istanbul JSON first.",
        "muted",
        color,
      ),
    );
    out.push(`  Next: pnpm metrics:run   (or ${style("pnpm metrics -- --run", "muted", color)})`);
  } else {
    out.push(
      `  ${pad("Lines", 20)} ${formatCoverage(summary.coverage.lines, color)}   ${formatUnits(summary.coverage.lines)}`,
    );
    out.push(
      `  ${pad("Statements", 20)} ${formatCoverage(summary.coverage.statements, color)}   ${summary.coverageSources.statements === "line-mapped" ? "c8 maps V8 ranges to lines, not independent statements" : formatUnits(summary.coverage.statements)}`,
    );
    out.push(
      `  ${pad("Functions", 20)} ${formatCoverage(summary.coverage.functions, color)}   ${formatUnits(summary.coverage.functions)}`,
    );
    out.push(
      `  ${pad("Branches", 20)} ${formatCoverage(summary.coverage.branches, color)}   ${formatUnits(summary.coverage.branches)}`,
    );
    out.push(
      style(
        `  Weighted by reported units across ${report.coverage.reports.length} report(s), not by averaging percentages.`,
        "muted",
        color,
      ),
    );
    out.push(
      style(
        "  Coverage is suite-wide; reports do not identify which named test produced a hit.",
        "muted",
        color,
      ),
    );
    const scope = summary.coverageScope;
    out.push(
      style(
        `  Measured ${formatInteger(scope.measuredFiles)} of ${formatInteger(scope.productionFiles)} production files (${formatPercent(scope.measuredCodePercentage)} of production LOC). Unmeasured files are not counted as 0%.`,
        "muted",
        color,
      ),
    );
    const details = coverageDetailSummary(report);
    if (details.statementCount + details.functionCount + details.branchOutcomeCount > 0) {
      out.push(
        style(
          `  Detail maps: ${formatInteger(details.statementCount)} statements (${formatInteger(details.uncoveredStatements)} uncovered), ${formatInteger(details.functionCount)} functions (${formatInteger(details.uncoveredFunctions)} uncovered), ${formatInteger(details.branchOutcomeCount)} branch outcomes (${formatInteger(details.uncoveredBranchOutcomes)} uncovered).`,
          "muted",
          color,
        ),
      );
    }
  }
  out.push("");

  out.push(style("Workspaces", "section", color));
  out.push(style("  Sorted by production code lines.", "muted", color));
  const workspaces = [...report.workspaces].sort(
    (a, b) => b.loc.codeLines - a.loc.codeLines || a.name.localeCompare(b.name),
  );
  const workspaceRows = workspaces.map((workspace) => [
    workspaceLabel(workspace),
    formatInteger(workspace.loc.codeLines),
    formatInteger(workspace.testLoc.codeLines),
    formatPercent(workspace.testToProductionCodeRatio),
    formatPercent(workspace.testScope.codePercentage),
    formatCoverage(workspace.coverage.lines, false),
    formatCoverage(workspace.coverage.statements, false),
    formatCoverage(workspace.coverage.functions, false),
    formatCoverage(workspace.coverage.branches, false),
  ]);
  out.push(
    ...renderTable(
      [
        { header: "Workspace", max: 30 },
        { header: "Prod LOC", align: "right" },
        { header: "Test LOC", align: "right" },
        { header: "Test/Code", align: "right" },
        { header: "Direct test", align: "right" },
        { header: "Line", align: "right" },
        { header: "Stmt", align: "right" },
        { header: "Func", align: "right" },
        { header: "Branch", align: "right" },
      ],
      workspaceRows,
      width - 2,
    ).map((line) => `  ${line}`),
  );
  out.push("");

  if (report.coverage.available) {
    out.push(style("Least-covered workspaces", "section", color));
    const coveredWorkspaces = report.workspaces
      .filter((workspace) => workspace.coverage.lines.percentage !== null && workspace.coverage.lines.total > 0)
      .sort(
        (a, b) =>
          (a.coverage.lines.percentage ?? 100) - (b.coverage.lines.percentage ?? 100) ||
          a.name.localeCompare(b.name),
      )
      .slice(0, 5);

    if (coveredWorkspaces.length === 0) {
      out.push(style("  No workspace has line coverage data.", "muted", color));
    } else {
      for (const workspace of coveredWorkspaces) {
        out.push(
          `  ${pad(workspaceLabel(workspace), 30)} ${formatCoverage(workspace.coverage.lines, color).padStart(7)} line   ${formatInteger(workspace.coverage.lines.uncovered).padStart(6)} uncovered`,
        );
      }
    }
    out.push("");

    out.push(style("Worst-covered production files", "section", color));
    const worstFiles = report.files
      .filter(
        (file) =>
          file.classification === "production" &&
          file.coverage !== null &&
          file.coverage.lines.total > 0,
      )
      .sort(
        (a, b) =>
          (a.coverage!.lines.percentage ?? 100) - (b.coverage!.lines.percentage ?? 100) ||
          a.path.localeCompare(b.path),
      )
      .slice(0, 10);

    if (worstFiles.length === 0) {
      out.push(style("  No file-level coverage data.", "muted", color));
    } else {
      for (const file of worstFiles) {
        const uncovered = file.uncoveredLines.length;
        out.push(
          `  ${truncate(file.path, 58).padEnd(58)} ${formatCoverage(file.coverage!.lines, color).padStart(7)} line   ${String(uncovered).padStart(5)} uncovered line(s)`,
        );
      }
    }
    out.push("");
  }

  out.push(style("Testing gaps", "section", color));
  out.push(
    `  ${pad("No matching test file", 32)} ${formatInteger(report.gaps.productionFilesWithoutMatchingTest.length).padStart(6)}   ${style("may still be covered indirectly", "muted", color)}`,
  );
  out.push(
    `  ${pad("Below low-coverage threshold", 32)} ${formatInteger(report.gaps.lowCoverageFiles.length).padStart(6)}   ${style(`< ${formatPercent(report.lowCoverageThreshold)} line coverage`, "muted", color)}`,
  );
  out.push(
    `  ${pad("Zero line coverage", 32)} ${formatInteger(report.gaps.filesWithZeroLineCoverage.length).padStart(6)}`,
  );
  out.push(
    `  ${pad("Workspaces without coverage", 32)} ${formatInteger(report.gaps.workspacesWithoutCoverage.length).padStart(6)}`,
  );
  out.push(
    `  ${pad("Workspaces without tests", 32)} ${formatInteger(report.gaps.workspacesWithoutTests.length).padStart(6)}`,
  );

  if (report.gaps.productionFilesWithoutMatchingTest.length > 0) {
    out.push("");
    out.push(style("  Production files without a matching test file (sample):", "muted", color));
    for (const path of report.gaps.productionFilesWithoutMatchingTest.slice(0, 5)) {
      out.push(`    ${truncate(path, width - 6)}`);
    }
    const remaining = report.gaps.productionFilesWithoutMatchingTest.length - 5;
    if (remaining > 0) out.push(style(`    ...and ${remaining} more`, "muted", color));
  }

  if (report.gaps.workspacesWithoutCoverage.length > 0) {
    out.push("");
    out.push(style("  Workspaces without coverage reports:", "muted", color));
    for (const name of report.gaps.workspacesWithoutCoverage.slice(0, 8)) {
      out.push(`    ${name}`);
    }
    const remaining = report.gaps.workspacesWithoutCoverage.length - 8;
    if (remaining > 0) out.push(style(`    ...and ${remaining} more`, "muted", color));
  }

  if (report.run) {
    out.push("");
    out.push(style("Test run", "section", color));
    out.push(
      `  Status: ${style(report.run.status, report.run.status === "passed" ? "success" : report.run.status === "failed" ? "danger" : "warning", color)}   attempted: ${report.run.attempted ? "yes" : "no"}`,
    );
    for (const result of report.run.results) {
      const status = style(result.status, result.status === "passed" ? "success" : result.status === "failed" ? "danger" : "warning", color);
      out.push(
        `  ${status.padEnd(8)} ${workspaceLabelFromName(result.workspace, report).padEnd(28)} ${result.durationMs} ms ${result.reason ? style(`(${result.reason})`, "muted", color) : ""}`,
      );
      if (result.status === "failed" && result.outputTail.length > 0) {
        for (const line of result.outputTail.slice(-5)) out.push(style(`      ${truncate(line, width - 8)}`, "muted", color));
      }
    }
  }

  if (report.thresholds.passed !== null) {
    out.push("");
    out.push(style("Thresholds", "section", color));
    if (report.thresholds.passed) {
      out.push(`  ${style("passed", "success", color)}: ${formatThresholds(report.thresholds.config)}`);
    } else {
      out.push(`  ${style("failed", "danger", color)}:`);
      for (const failure of report.thresholds.failures) {
        out.push(
          `    ${failure.metric}: required ${formatPercent(failure.required)}, actual ${formatPercent(failure.actual)}`,
        );
      }
    }
  }

  if (report.coverage.warnings.length > 0 || report.warnings.length > 0) {
    out.push("");
    out.push(style("Warnings", "section", color));
    const warnings = [...report.coverage.warnings, ...report.warnings];
    for (const warning of warnings.slice(0, 10)) out.push(`  - ${truncate(warning, width - 4)}`);
    if (warnings.length > 10) {
      out.push(style(`  ...and ${warnings.length - 10} more (use --format json for the full list)`, "muted", color));
    }
  }

  return `${out.join("\n")}\n`;
}

function formatCoverage(metric: CoverageMetric, color: boolean): string {
  if (metric.percentage === null) return style("n/a", "muted", color);
  const formatted = `${metric.percentage.toFixed(1)}%`;
  if (!color) return formatted;
  if (metric.percentage >= 80) return style(formatted, "success", color);
  if (metric.percentage >= 50) return style(formatted, "warning", color);
  return style(formatted, "danger", color);
}

function formatUnits(metric: CoverageMetric): string {
  if (metric.percentage === null) return "not reported in coverage data";
  return `${formatInteger(metric.covered)} / ${formatInteger(metric.total)} covered`;
}

function coverageDetailSummary(report: MetricsReport): {
  statementCount: number;
  uncoveredStatements: number;
  functionCount: number;
  uncoveredFunctions: number;
  branchOutcomeCount: number;
  uncoveredBranchOutcomes: number;
} {
  const statements = report.files.flatMap((file) => file.coverage?.statementDetails ?? []);
  const functions = report.files.flatMap((file) => file.coverage?.functionDetails ?? []);
  const branchOutcomes = report.files.flatMap((file) =>
    (file.coverage?.branchDetails ?? []).flatMap((branch) => branch.outcomes),
  );

  return {
    statementCount: statements.length,
    uncoveredStatements: statements.filter((statement) => statement.hits === 0).length,
    functionCount: functions.length,
    uncoveredFunctions: functions.filter((fn) => fn.hits === 0).length,
    branchOutcomeCount: branchOutcomes.length,
    uncoveredBranchOutcomes: branchOutcomes.filter((outcome) => outcome.hits === 0).length,
  };
}

function workspaceLabel(workspace: WorkspaceReport): string {
  return workspace.kind === "root" ? `${workspace.name} (root)` : workspace.name;
}

function workspaceLabelFromName(name: string, report: MetricsReport): string {
  const workspace = report.workspaces.find((candidate) => candidate.name === name);
  return workspace ? workspaceLabel(workspace) : name;
}

function formatThresholds(config: Partial<Record<string, number>>): string {
  return Object.entries(config)
    .filter((entry): entry is [string, number] => typeof entry[1] === "number")
    .map(([key, value]) => `${key} >= ${formatPercent(value)}`)
    .join(" | ");
}

function commandLabel(command: MetricsReport["command"]): string {
  if (command === "loc") return "LOC analysis only";
  if (command === "coverage") return "coverage analysis only";
  return "full report (LOC + existing coverage)";
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC");
}

function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function formatDecimal(value: number | null): string {
  return value === null ? "n/a" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value);
}

function formatPercent(value: number | null): string {
  return value === null ? "n/a" : `${value.toFixed(1)}%`;
}

function renderTable(columns: Column[], rows: string[][], maxWidth: number): string[] {
  const widths = columns.map((column, index) => {
    const contentWidth = rows.reduce(
      (width, row) => Math.max(width, (row[index] ?? "").length),
      column.header.length,
    );
    return Math.min(contentWidth, column.max ?? Number.POSITIVE_INFINITY);
  });

  const totalWidth = widths.reduce((sum, width) => sum + width, 0) + columns.length * 3 + 1;
  if (totalWidth > maxWidth) {
    let excess = totalWidth - maxWidth;
    while (excess > 0) {
      const widest = widths.indexOf(Math.max(...widths));
      if (widest === -1 || widths[widest]! <= 8) break;
      widths[widest] = widths[widest]! - 1;
      excess -= 1;
    }
  }

  const header = columns
    .map((column, index) => alignCell(column.header, widths[index]!, column.align))
    .join("   ");
  const separator = widths.map((width) => "-".repeat(width)).join("---");
  const lines = [header, separator];

  for (const row of rows) {
    lines.push(
      columns
        .map((column, index) => alignCell(truncate(row[index] ?? "", widths[index]!), widths[index]!, column.align))
        .join("   "),
    );
  }

  return lines;
}

function alignCell(value: string, width: number, align: "left" | "right" = "left"): string {
  return align === "right" ? value.padStart(width) : value.padEnd(width);
}

function truncate(value: string, width: number): string {
  if (value.length <= width) return value;
  if (width <= 1) return value.slice(0, width);
  return `${value.slice(0, Math.max(0, width - 3))}...`;
}

function pad(value: string, width: number): string {
  return value.padEnd(width);
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function useColor(): boolean {
  return Boolean(process.stdout.isTTY) && !("NO_COLOR" in process.env);
}

function style(value: string, kind: "title" | "section" | "muted" | "success" | "warning" | "danger", color: boolean): string {
  if (!color) return value;
  const code: Record<typeof kind, string> = {
    title: "1;36",
    section: "1",
    muted: "2",
    success: "32",
    warning: "33",
    danger: "31",
  };
  return `\u001b[${code[kind]}m${value}\u001b[0m`;
}
