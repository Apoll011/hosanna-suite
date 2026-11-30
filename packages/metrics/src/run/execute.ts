// SPDX-License-Identifier: AGPL-3.0-only
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

import type { RunSummary, WorkspaceInfo, WorkspaceRunResult } from "../types.js";
import { buildCoverageCommand } from "./coverage-command.js";

const COVERAGE_FILES = [
  "coverage/lcov.info",
  "coverage/coverage-final.json",
  "coverage/coverage-summary.json",
  "coverage/.metrics-provider.json",
];

export type RunCoverageOptions = {
  root: string;
  workspaces: WorkspaceInfo[];
  verbose?: boolean;
  onWorkspaceStart?: (workspace: WorkspaceInfo, display: string) => void;
  onWorkspaceFinish?: (result: WorkspaceRunResult) => void;
  onOutput?: (line: string) => void;
};

export async function runWorkspaceCoverage(options: RunCoverageOptions): Promise<RunSummary> {
  const results: WorkspaceRunResult[] = [];

  for (const workspace of options.workspaces) {
    const tempDirectory = join(tmpdir(), `hosanna-metrics-v8-${randomUUID()}`);
    try {
      const built = buildCoverageCommand(workspace, {
        coverageDir: join(workspace.dir, "coverage"),
        tempDirectory,
      });
      if (built.skippedReason) {
        const result: WorkspaceRunResult = {
          workspace: workspace.name,
          command: "",
          status: "skipped",
          exitCode: null,
          durationMs: 0,
          reason: built.skippedReason,
          outputTail: [],
        };
        results.push(result);
        options.onWorkspaceFinish?.(result);
        continue;
      }

      options.onWorkspaceStart?.(workspace, built.display);
      for (const coverageFile of COVERAGE_FILES) {
        rmSync(join(workspace.dir, coverageFile), { force: true });
      }
      mkdirSync(join(workspace.dir, "coverage"), { recursive: true });

      const started = Date.now();
      const execution = await execute(built.command, built.cwd ?? options.root, options.onOutput);
      if (built.statementCoverageSource === "line-mapped") {
        const reportPath = join(workspace.dir, "coverage/coverage-final.json");
        if (existsSync(reportPath)) {
          writeFileSync(
            join(workspace.dir, "coverage/.metrics-provider.json"),
            JSON.stringify({
              version: 1,
              reportPath: "coverage/coverage-final.json",
              reportModifiedAt: statSync(reportPath).mtimeMs,
              statementCoverageSource: "line-mapped",
            }),
          );
        }
      }
      const result: WorkspaceRunResult = {
        workspace: workspace.name,
        command: built.display,
        status: execution.exitCode === 0 ? "passed" : "failed",
        exitCode: execution.exitCode,
        durationMs: Date.now() - started,
        reason: execution.exitCode === 0 ? null : "test command exited with a non-zero status",
        outputTail: execution.tail,
      };
      results.push(result);
      options.onWorkspaceFinish?.(result);
    } finally {
      rmSync(tempDirectory, { recursive: true, force: true });
    }
  }

  const failed = results.some((result) => result.status === "failed");
  const passed = results.some((result) => result.status === "passed");

  return {
    attempted: true,
    status: failed ? "failed" : passed ? "passed" : "skipped",
    results,
  };
}

function execute(
  command: string[],
  cwd: string,
  onOutput?: (line: string) => void,
): Promise<{ exitCode: number | null; tail: string[] }> {
  return new Promise((resolve) => {
    const child = spawn(command[0]!, command.slice(1), {
      cwd,
      env: { ...process.env, FORCE_COLOR: process.env.FORCE_COLOR ?? "0" },
      stdio: ["ignore", "pipe", "pipe"],
    });

    const tail: string[] = [];
    const push = (chunk: Buffer): void => {
      const text = chunk.toString();
      for (const line of text.split(/\r?\n/)) {
        if (line.length === 0) continue;
        onOutput?.(line);
        tail.push(line);
        if (tail.length > 200) tail.shift();
      }
    };

    child.stdout?.on("data", push);
    child.stderr?.on("data", push);

    child.on("error", (error) => {
      tail.push(error.message);
      resolve({ exitCode: null, tail });
    });
    child.on("close", (code) => resolve({ exitCode: code, tail }));
  });
}
