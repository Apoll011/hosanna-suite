// SPDX-License-Identifier: AGPL-3.0-only
import { parseArgs } from "node:util";

import type { MetricsCommand, ReportFormat } from "../types.js";

export type CliOptions = {
  command: MetricsCommand;
  format: ReportFormat | null;
  output: string | null;
  packages: string[];
  include: string[];
  exclude: string[];
  configPath: string | null;
  run: boolean;
  verbose: boolean;
  help: boolean;
  version: boolean;
  root: string | null;
  failUnder: number | null;
  noColor: boolean;
};

const COMMANDS = new Set<MetricsCommand>(["metrics", "loc", "coverage"]);
const FORMATS = new Set<ReportFormat>(["terminal", "html", "json", "csv"]);

export function parseCliArgs(argv: string[]): CliOptions {
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  const parsed = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      format: { type: "string" },
      output: { type: "string" },
      package: { type: "string", multiple: true },
      include: { type: "string", multiple: true },
      exclude: { type: "string", multiple: true },
      config: { type: "string" },
      run: { type: "boolean", default: false },
      verbose: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "v", default: false },
      root: { type: "string" },
      "fail-under": { type: "string" },
      "no-color": { type: "boolean", default: false },
    },
  });

  const positionals = parsed.positionals;
  let command: MetricsCommand = "metrics";
  if (positionals.length > 1) {
    throw new Error(`Unexpected arguments: ${positionals.slice(1).join(" ")}`);
  }
  if (positionals.length === 1) {
    if (!COMMANDS.has(positionals[0] as MetricsCommand)) {
      throw new Error(
        `Unknown command "${positionals[0]}". Use metrics, loc, or coverage. Run metrics --help for usage.`,
      );
    }
    command = positionals[0] as MetricsCommand;
  }

  const format = parsed.values.format ?? null;
  if (format !== null && !FORMATS.has(format as ReportFormat)) {
    throw new Error(`Unsupported format "${format}". Use terminal, html, json, or csv.`);
  }

  const failUnderRaw = parsed.values["fail-under"];
  let failUnder: number | null = null;
  if (failUnderRaw !== undefined) {
    const value = Number.parseFloat(failUnderRaw);
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      throw new Error("--fail-under must be a number from 0 to 100.");
    }
    failUnder = value;
  }

  return {
    command,
    format: format as ReportFormat | null,
    output: parsed.values.output ?? null,
    packages: splitValues(parsed.values.package),
    include: splitValues(parsed.values.include),
    exclude: splitValues(parsed.values.exclude),
    configPath: parsed.values.config ?? null,
    run: parsed.values.run ?? false,
    verbose: parsed.values.verbose ?? false,
    help: parsed.values.help ?? false,
    version: parsed.values.version ?? false,
    root: parsed.values.root ?? null,
    failUnder,
    noColor: parsed.values["no-color"] ?? false,
  };
}

function splitValues(values: string[] | undefined): string[] {
  return (values ?? [])
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);
}

export const USAGE = `Hosanna Metrics - monorepo LOC, test-code, and coverage reports

Usage:
  metrics [command] [options]

Commands:
  metrics              Full report: LOC + existing coverage (default)
  metrics loc          LOC analysis only
  metrics coverage     Coverage analysis only

Options:
  --format <format>    terminal | html | json | csv (default: terminal)
  --output <path>      Write to a file or directory
  --package <name>     Limit to a workspace (repeatable, comma-separated)
  --include <glob>     Add an include pattern (repeatable)
  --exclude <glob>     Add an exclusion pattern (repeatable)
  --config <path>      Config file (JSON, MJS, or TS when run through tsx)
  --run                Run workspace tests with coverage first (never implicit)
  --fail-under <pct>   Exit non-zero when global line coverage is below pct
  --root <dir>         Repository root (default: auto-detect)
  --no-color           Disable ANSI colors
  --verbose            Print discovery and test-run details to stderr
  --help, -h           Show this help
  --version, -v        Show the CLI version

Examples:
  pnpm metrics
  pnpm metrics loc
  pnpm metrics coverage
  pnpm metrics -- --format html
  pnpm metrics -- --format json --output .metrics/report.json
  pnpm metrics -- --package @hosanna/cache --run
  pnpm metrics -- --format csv --output metrics.csv

Coverage:
  Tests never run implicitly. Use --run or generate reports yourself:
    c8 --reporter=lcov --reporter=json --reports-dir=coverage -- \\
      pnpm exec tsx --test "test/**/*.test.ts"

  Supported formats: LCOV (lcov.info) and Istanbul JSON (coverage-final.json,
  coverage-summary.json). --run supports Node's test runner via c8, Vitest, Jest,
  and Mocha via nyc when those providers are installed. c8 statement maps are
  line-based; use an Istanbul-instrumenting provider for independent statements.
`;
