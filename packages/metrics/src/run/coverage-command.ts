// SPDX-License-Identifier: AGPL-3.0-only
import { createRequire } from "node:module";
import { resolve } from "node:path";

import type { TestFramework, WorkspaceInfo } from "../types.js";
import { quoteForDisplay, tokenizeShell } from "./tokens.js";

export type CoverageCommand = {
  command: string[];
  display: string;
  skippedReason: string | null;
  cwd?: string;
  statementCoverageSource?: "line-mapped";
};

export function buildCoverageCommand(
  workspace: WorkspaceInfo,
  options: { coverageDir?: string; tempDirectory?: string } = {},
): CoverageCommand {
  const coverageDir = resolve(workspace.dir, options.coverageDir ?? "coverage");
  if (!workspace.packageName) {
    return skipped(`Workspace ${workspace.name} has no package.json, so --run cannot invoke it.`);
  }
  if (!workspace.testScript) {
    return skipped(`Workspace ${workspace.name} has no test script.`);
  }

  const framework: TestFramework = workspace.testFramework;
  switch (framework) {
    case "node-test":
      return buildNodeTestCommand(workspace, coverageDir, options.tempDirectory);
    case "vitest":
      return buildVitestCommand(workspace, coverageDir);
    case "jest":
      return buildJestCommand(workspace, coverageDir);
    case "mocha":
      return buildMochaCommand(workspace, coverageDir);
    case "playwright":
      return skipped(
        `Workspace ${workspace.name} uses Playwright. E2E coverage needs app instrumentation, so --run does not synthesize it.`,
      );
    default:
      return skipped(
        `Workspace ${workspace.name} uses an unrecognized test runner; --run will not guess coverage flags.`,
      );
  }
}

function buildNodeTestCommand(
  workspace: WorkspaceInfo,
  coverageDir: string,
  tempDirectory = resolve(workspace.dir, ".metrics-v8-coverage"),
): CoverageCommand {
  const tokens = tokenizeShell(workspace.testScript!);
  if (tokens.length === 0) return skipped(`Workspace ${workspace.name} has an empty test script.`);
  if (["pnpm", "npm", "yarn", "bun"].includes(tokens[0]!)) {
    return skipped(
      `Workspace ${workspace.name} test script delegates to another package manager; --run avoids recursive execution.`,
    );
  }
  if (!tokens.includes("--test")) {
    return skipped(`Workspace ${workspace.name} test script does not invoke the Node test runner.`);
  }

  const { tokens: withoutReporters, reporters, destinations } = extractReporters(tokens);
  const reporterArgs: string[] = [];
  for (let index = 0; index < reporters.length; index += 1) {
    const reporter = reporters[index]!;
    if (reporter === "lcov" || reporter === "v8-coverage") continue;
    const destination = destinations[index] ?? "stdout";
    reporterArgs.push(`--test-reporter=${reporter}`, `--test-reporter-destination=${destination}`);
  }
  if (reporterArgs.length === 0) {
    reporterArgs.push("--test-reporter=spec", "--test-reporter-destination=stdout");
  }
  const testTokens = withoutReporters.filter(
    (token) => token !== "--experimental-test-coverage" && !token.startsWith("--test-coverage-"),
  );
  const testIndex = testTokens.indexOf("--test");
  const runnerTokens = [
    ...testTokens.slice(0, testIndex + 1),
    ...reporterArgs,
    ...testTokens.slice(testIndex + 1),
  ];
  const c8Path = createRequire(import.meta.url).resolve("c8/bin/c8.js");
  const command = [
    process.execPath,
    c8Path,
    "--reporter=lcov",
    "--reporter=json",
    `--reports-dir=${coverageDir}`,
    `--temp-directory=${tempDirectory}`,
    "--",
    "pnpm",
    "exec",
    ...runnerTokens,
  ];

  return {
    command,
    display: quoteForDisplay([
      "c8",
      "--reporter=lcov",
      "--reporter=json",
      `--reports-dir=${coverageDir}`,
      "--",
      "pnpm",
      "exec",
      ...runnerTokens,
    ]),
    skippedReason: null,
    cwd: workspace.dir,
    statementCoverageSource: "line-mapped",
  };
}

function buildVitestCommand(workspace: WorkspaceInfo, coverageDir: string): CoverageCommand {
  if (!workspace.coverageProviders.some((provider) => provider.startsWith("@vitest/coverage"))) {
    return skipped(
      `Workspace ${workspace.name} uses Vitest but has no @vitest/coverage-v8 or @vitest/coverage-istanbul provider installed.`,
    );
  }

  const tokens = removeFlags(tokenizeShell(workspace.testScript!), [
    "--coverage.reporter",
    "--coverage.reportsDirectory",
  ]);
  if (tokens.length === 0) return skipped(`Workspace ${workspace.name} has an empty test script.`);
  if (["pnpm", "npm", "yarn", "bun"].includes(tokens[0]!)) {
    return skipped(`Workspace ${workspace.name} test script delegates to another package manager.`);
  }

  const vitestIndex = tokens.findIndex((token) => token === "vitest" || token.endsWith("/vitest"));
  if (vitestIndex === -1) return skipped(`Cannot find vitest in ${workspace.name} test script.`);
  if (!tokens.includes("run") && !tokens.includes("--run")) {
    tokens.splice(vitestIndex + 1, 0, "run");
  }

  tokens.push(
    "--coverage",
    "--coverage.reporter=lcov",
    "--coverage.reporter=json",
    `--coverage.reportsDirectory=${coverageDir}`,
  );

  return pnpmExec(workspace, tokens);
}

function buildJestCommand(workspace: WorkspaceInfo, coverageDir: string): CoverageCommand {
  const tokens = removeFlags(tokenizeShell(workspace.testScript!), [
    "--coverageReporters",
    "--coverageDirectory",
  ]);
  if (tokens.length === 0) return skipped(`Workspace ${workspace.name} has an empty test script.`);
  if (["pnpm", "npm", "yarn", "bun"].includes(tokens[0]!)) {
    return skipped(`Workspace ${workspace.name} test script delegates to another package manager.`);
  }

  tokens.push(
    "--coverage",
    "--coverageReporters=lcov",
    "--coverageReporters=json",
    `--coverageDirectory=${coverageDir}`,
  );

  return pnpmExec(workspace, tokens);
}

function buildMochaCommand(workspace: WorkspaceInfo, coverageDir: string): CoverageCommand {
  if (!workspace.coverageProviders.includes("nyc")) {
    return skipped(
      `Workspace ${workspace.name} uses Mocha without nyc; --run will not invent a coverage pipeline.`,
    );
  }

  const tokens = tokenizeShell(workspace.testScript!);
  return pnpmExec(workspace, [
    "nyc",
    "--reporter=lcov",
    `--report-dir=${coverageDir}`,
    ...tokens,
  ]);
}

function extractReporters(tokens: string[]): {
  tokens: string[];
  reporters: string[];
  destinations: string[];
} {
  const reporters: string[] = [];
  const destinations: string[] = [];
  const kept: string[] = [];

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (token === "--test-reporter") {
      const value = tokens[index + 1];
      if (value) {
        reporters.push(value);
        index += 1;
      }
      continue;
    }
    if (token.startsWith("--test-reporter=")) {
      reporters.push(token.slice("--test-reporter=".length));
      continue;
    }
    if (token === "--test-reporter-destination") {
      const value = tokens[index + 1];
      if (value) {
        destinations.push(value);
        index += 1;
      }
      continue;
    }
    if (token.startsWith("--test-reporter-destination=")) {
      destinations.push(token.slice("--test-reporter-destination=".length));
      continue;
    }
    kept.push(token);
  }

  return { tokens: kept, reporters, destinations };
}

function removeFlags(tokens: string[], prefixes: string[]): string[] {
  const kept: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (prefixes.some((prefix) => token === prefix)) {
      index += 1;
      continue;
    }
    if (prefixes.some((prefix) => token.startsWith(`${prefix}=`))) continue;
    kept.push(token);
  }
  return kept;
}

function pnpmExec(workspace: WorkspaceInfo, tokens: string[]): CoverageCommand {
  const command = ["pnpm", "--filter", workspace.packageName!, "exec", ...tokens];
  return {
    command,
    display: quoteForDisplay(command),
    skippedReason: null,
  };
}

function skipped(reason: string): CoverageCommand {
  return { command: [], display: "", skippedReason: reason };
}
