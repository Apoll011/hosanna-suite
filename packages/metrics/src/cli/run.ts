// SPDX-License-Identifier: AGPL-3.0-only
import { analyze } from "../analyze.js";
import { renderReport, resolveOutputPath, writeReportFile } from "../report/write.js";
import { toolVersion } from "../version.js";
import { parseCliArgs, USAGE } from "./args.js";

export type CliIO = {
  cwd: string;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  isTTY?: boolean;
  columns?: number;
};

export async function runCli(argv: string[], io: CliIO): Promise<number> {
  let options;
  try {
    options = parseCliArgs(argv);
  } catch (error) {
    io.stderr(`metrics: ${messageOf(error)}\n\n`);
    io.stderr(USAGE);
    return 2;
  }

  if (options.help) {
    io.stdout(USAGE);
    return 0;
  }

  if (options.version) {
    io.stdout(`Hosanna Metrics ${toolVersion()}\n`);
    return 0;
  }

  const verbose = options.verbose;
  const log = (message: string): void => {
    if (verbose) io.stderr(`[metrics] ${message}\n`);
  };

  try {
    const report = await analyze({
      root: options.root ?? io.cwd,
      command: options.command,
      packages: options.packages,
      include: options.include,
      exclude: options.exclude,
      configPath: options.configPath,
      run: options.run,
      failUnder: options.failUnder,
      verbose,
      onVerbose: log,
      onRunOutput: verbose ? (line) => io.stderr(`${line}\n`) : undefined,
    });

    const format = options.format ?? report.config.output.format;
    const content = renderReport(report, format, {
      color: !options.noColor && (io.isTTY ?? Boolean(process.stdout.isTTY)),
      width: io.columns ?? process.stdout.columns,
    });
    const outputPath = resolveOutputPath({
      root: report.root,
      cwd: io.cwd,
      format,
      output: options.output,
      defaultDir: report.config.output.dir,
    });

    if (outputPath) {
      writeReportFile(outputPath, content);
      io.stderr(`metrics: wrote ${format} report to ${outputPath}\n`);
    } else {
      io.stdout(content);
    }

    if (report.run) {
      for (const result of report.run.results) {
        if (result.status === "failed") {
          io.stderr(`metrics: ${result.workspace} tests failed (exit ${result.exitCode}).\n`);
          for (const line of result.outputTail.slice(-10)) io.stderr(`${line}\n`);
        } else if (result.status === "skipped") {
          log(`${result.workspace} skipped: ${result.reason}`);
        }
      }
      if (report.run.status === "failed") {
        io.stderr(
          "metrics: test run failed; coverage is incomplete and the exit code is non-zero.\n",
        );
        return 1;
      }
    }

    if (report.thresholds.passed === false) {
      io.stderr("metrics: coverage thresholds failed.\n");
      return 1;
    }

    return 0;
  } catch (error) {
    io.stderr(`metrics: ${messageOf(error)}\n`);
    if (verbose && error instanceof Error && error.stack) io.stderr(`${error.stack}\n`);
    return 2;
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
