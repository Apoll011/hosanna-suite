// SPDX-License-Identifier: AGPL-3.0-only
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import type { TestFramework, WorkspaceInfo } from "../types.js";
import { quoteForDisplay, tokenizeShell } from "./tokens.js";

export type CoverageCommand = {
  command: string[];
  display: string;
  skippedReason: string | null;
  cwd?: string;
  configPath?: string;
  configContent?: string;
  preloadPath?: string;
  preloadContent?: string;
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
  tempDirectory = resolve(workspace.dir, ".metrics-coverage"),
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

  const testIndex = tokens.indexOf("--test");
  const testArgs = tokens
    .slice(testIndex + 1)
    .filter(
      (token) =>
        token !== "--experimental-test-coverage" &&
        !token.startsWith("--test-coverage-") &&
        !token.startsWith("--test-reporter"),
    );
  const concurrencyIndex = tokens.findIndex(
    (token) => token === "--test-concurrency" || token.startsWith("--test-concurrency="),
  );
  const concurrencyToken = concurrencyIndex < 0 ? null : tokens[concurrencyIndex]!;
  const configuredConcurrency =
    concurrencyToken === null
      ? null
      : concurrencyToken.includes("=")
        ? concurrencyToken
        : tokens[concurrencyIndex + 1]
          ? `--test-concurrency=${tokens[concurrencyIndex + 1]}`
          : null;
  if (
    !testArgs.some(
      (token) => token === "--test-concurrency" || token.startsWith("--test-concurrency="),
    )
  ) {
    testArgs.unshift(configuredConcurrency ?? "--test-concurrency=1");
  }
  const workspaceRequire = createRequire(join(workspace.dir, "package.json"));
  const monocartPackage = createRequire(import.meta.url).resolve(
    "monocart-coverage-reports/package.json",
  );
  const monocartCli = join(dirname(monocartPackage), "lib/cli.js");
  const usesTsx = tokens
    .slice(0, testIndex)
    .some((token) => token === "tsx" || token.endsWith("/tsx"));
  const preloadModules: string[] = [];
  for (let index = 0; index < testIndex; index += 1) {
    const token = tokens[index]!;
    if (token !== "--import" && token !== "--require") continue;
    const specifier = tokens[index + 1];
    if (!specifier) continue;
    preloadModules.push(
      specifier.startsWith(".") || specifier.startsWith("/")
        ? pathToFileURL(resolve(workspace.dir, specifier)).href
        : pathToFileURL(workspaceRequire.resolve(specifier)).href,
    );
    index += 1;
  }
  if (usesTsx) {
    preloadModules.unshift(pathToFileURL(workspaceRequire.resolve("tsx")).href);
  }
  const configPath = join(tempDirectory, "monocart.config.mjs");
  const preloadPath = join(tempDirectory, "monocart.preload.mjs");
  const preloadContent = preloadModules
    .map((specifier) => `await import(${JSON.stringify(specifier)});`)
    .join("\n");
  const workspaceRoot = `${resolve(workspace.dir)}${process.platform === "win32" ? "\\" : "/"}`;
  const configContent = [
    `import { fileURLToPath } from "node:url";`,
    `export default {`,
    `  outputDir: ${JSON.stringify(coverageDir)},`,
    `  reports: ["json", "lcovonly"],`,
    `  entryFilter: ({ url }) => {`,
    `    try {`,
    `      const path = fileURLToPath(url);`,
    `      const relative = path.slice(${JSON.stringify(workspaceRoot)}.length).replace(/\\\\/g, "/");`,
    `      return path.startsWith(${JSON.stringify(workspaceRoot)}) && !/(^|\\/)(node_modules|test|tests|__tests__|__fixtures__)(\\/|$)|\\.(test|spec)\\.[cm]?[jt]sx?$/.test(relative);`,
    `    } catch { return false; }`,
    `  },`,
    `};`,
    "",
  ].join("\n");
  const command = [
    process.execPath,
    monocartCli,
    ...(preloadModules.length ? ["--import", preloadPath] : []),
    "-c",
    configPath,
    "test",
    ...testArgs,
  ];

  return {
    command,
    display: quoteForDisplay(command),
    skippedReason: null,
    cwd: workspace.dir,
    configPath,
    configContent,
    ...(preloadModules.length ? { preloadPath, preloadContent } : {}),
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
  return pnpmExec(workspace, ["nyc", "--reporter=lcov", `--report-dir=${coverageDir}`, ...tokens]);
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
