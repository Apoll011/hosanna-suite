// SPDX-License-Identifier: AGPL-3.0-only
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import type { Dirent } from "node:fs";
import { basename, join, resolve } from "node:path";

import { classifyFile, isGeneratedHeader, matchesAny } from "./classify.js";
import { analyzeLoc, emptyLoc, isSourceExtension, languageForPath } from "./loc.js";
import { longestPrefixMatch, normalizeRelativePath, relativeTo } from "./paths.js";
import type {
  FileClassification,
  LocStats,
  MetricsConfig,
  SourceFileRecord,
  WorkspaceInfo,
} from "./types.js";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

const FALLBACK_SKIP_DIRECTORIES = new Set([
  "node_modules",
  ".git",
  "dist",
  "dist-ssr",
  "build",
  "coverage",
  ".next",
  ".turbo",
  ".output",
  ".vercel",
  ".wrangler",
  ".tanstack",
  "playwright-report",
  "test-results",
  "metrics-report",
  "vendor",
  "third_party",
  "third-party",
]);

export type ExcludedFileRecord = {
  path: string;
  workspace: string;
  classification: FileClassification;
  reason: string;
  loc: LocStats;
};

export type SourceDiscoveryResult = {
  files: SourceFileRecord[];
  excludedFiles: ExcludedFileRecord[];
  warnings: string[];
  usedGit: boolean;
};

export function discoverSourceFiles(options: {
  root: string;
  workspaces: WorkspaceInfo[];
  config: MetricsConfig;
  useGit?: boolean;
}): SourceDiscoveryResult {
  const { files, excludedFiles, warnings, usedGit, testImports } = collectFiles(options);
  const withTests = attachMatchingTests(files, testImports);

  return {
    files: withTests,
    excludedFiles,
    warnings,
    usedGit,
  };
}

function collectFiles(options: {
  root: string;
  workspaces: WorkspaceInfo[];
  config: MetricsConfig;
  useGit?: boolean;
}): {
  files: SourceFileRecord[];
  excludedFiles: ExcludedFileRecord[];
  warnings: string[];
  usedGit: boolean;
  testImports: Map<string, string[]>;
} {
  const warnings: string[] = [];
  let usedGit = false;
  let relativePaths: string[];

  if (options.useGit === false) {
    relativePaths = walkSourceFiles(options.root, options.config);
  } else {
    try {
      const output = execFileSync(
        "git",
        ["ls-files", "-co", "--exclude-standard", "-z"],
        { cwd: options.root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
      );
      relativePaths = output
        .split("\0")
        .filter(Boolean)
        .map((path) => normalizeRelativePath(path))
        .filter((path) => isSourceExtension(path));
      usedGit = true;
    } catch {
      warnings.push("git ls-files failed; falling back to a filesystem walk (nested .gitignore files are not applied).");
      relativePaths = walkSourceFiles(options.root, options.config);
    }
  }

  const seen = new Set<string>();
  const files: SourceFileRecord[] = [];
  const excludedFiles: ExcludedFileRecord[] = [];
  const testImports = new Map<string, string[]>();

  for (const relativePath of relativePaths.sort()) {
    if (seen.has(relativePath)) continue;
    seen.add(relativePath);
    if (!isSourceExtension(relativePath)) continue;
    if (!matchesAny(relativePath, options.config.include)) continue;

    const absolutePath = resolve(options.root, relativePath);
    if (!existsSync(absolutePath)) continue;

    const workspace = longestPrefixMatch(absolutePath, options.workspaces);
    if (!workspace) continue;

    let stat: ReturnType<typeof statSync>;
    try {
      stat = statSync(absolutePath);
    } catch {
      warnings.push(`Cannot stat ${relativePath}; skipped.`);
      continue;
    }

    const generatedReason = generatedPatternReason(relativePath, options.config);
    const excludeReason = excludePatternReason(relativePath, options.config);

    if (stat.size > MAX_FILE_SIZE_BYTES) {
      excludedFiles.push({
        path: relativePath,
        workspace: workspace.name,
        classification: "excluded",
        reason: `file is larger than ${MAX_FILE_SIZE_BYTES} bytes`,
        loc: emptyLoc(),
      });
      continue;
    }

    if (generatedReason || excludeReason) {
      const text = safeRead(absolutePath);
      const loc = text === null ? emptyLoc() : analyzeLoc(text, languageForPath(relativePath), relativePath);
      const generated = generatedReason !== null || (text !== null && isGeneratedHeader(text));
      excludedFiles.push({
        path: relativePath,
        workspace: workspace.name,
        classification: generated ? "generated" : "excluded",
        reason: generated
          ? generatedReason ?? "generated file header"
          : excludeReason ?? "excluded by configuration",
        loc,
      });
      continue;
    }

    const text = safeRead(absolutePath);
    if (text === null) {
      warnings.push(`Cannot read ${relativePath}; skipped.`);
      continue;
    }

    if (isGeneratedHeader(text)) {
      excludedFiles.push({
        path: relativePath,
        workspace: workspace.name,
        classification: "generated",
        reason: "generated file header",
        loc: analyzeLoc(text, languageForPath(relativePath), relativePath),
      });
      continue;
    }

    let classification: FileClassification;
    try {
      classification = classifyFile(relativePath, options.config);
    } catch (error) {
      warnings.push(
        `Cannot classify ${relativePath}: ${error instanceof Error ? error.message : String(error)}; treated as production.`,
      );
      classification = "production";
    }

    const loc = analyzeLoc(text, languageForPath(relativePath), relativePath);
    if (isExecutableTest(classification)) {
      const specifiers = extractModuleSpecifiers(text);
      if (specifiers.length > 0) testImports.set(absolutePath, specifiers);
    }
    files.push({
      path: relativePath,
      absolutePath,
      workspace: workspace.name,
      workspaceKind: workspace.kind,
      classification,
      language: languageForPath(relativePath),
      loc,
      excludedReason: null,
      coverage: null,
      uncoveredLines: [],
      hasMatchingTestFile: false,
      matchingTestFiles: [],
    });
  }

  return { files, excludedFiles, warnings, usedGit, testImports };
}

function attachMatchingTests(files: SourceFileRecord[]): SourceFileRecord[] {
  const testsByWorkspace = new Map<string, string[]>();

  for (const file of files) {
    if (!isExecutableTest(file.classification)) continue;
    const list = testsByWorkspace.get(file.workspace) ?? [];
    list.push(file.path);
    testsByWorkspace.set(file.workspace, list);
  }

  return files.map((file) => {
    if (file.classification !== "production") return file;
    const base = stripSourceExtension(basename(file.path));
    const candidates = (testsByWorkspace.get(file.workspace) ?? []).filter((testPath) => {
      const testBase = stripTestExtension(basename(testPath));
      return testBase === base;
    });

    return {
      ...file,
      hasMatchingTestFile: candidates.length > 0,
      matchingTestFiles: candidates.sort(),
    };
  });
}

function isExecutableTest(classification: FileClassification): boolean {
  return (
    classification === "unit-test" ||
    classification === "integration-test" ||
    classification === "e2e-test"
  );
}

function stripSourceExtension(fileName: string): string {
  return fileName.replace(/\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/i, "");
}

function stripTestExtension(fileName: string): string {
  return fileName.replace(
    /\.(integration\.|e2e\.)?(test|spec)\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/i,
    "",
  );
}

function generatedPatternReason(path: string, config: MetricsConfig): string | null {
  if (matchesAny(path, config.generatedPatterns)) {
    if (/\.d\.ts$/i.test(path)) return "TypeScript declaration file";
    if (/\.min\.(js|mjs|cjs)$/i.test(path)) return "minified bundle";
    return "generated file pattern";
  }
  return null;
}

function excludePatternReason(path: string, config: MetricsConfig): string | null {
  for (const pattern of config.exclude) {
    try {
      if (matchesAny(path, [pattern])) return `excluded by pattern ${pattern}`;
    } catch {
      continue;
    }
  }
  return null;
}

function safeRead(path: string): string | null {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

function walkSourceFiles(root: string, config: MetricsConfig): string[] {
  const results: string[] = [];

  const walk = (directory: string): void => {
    let entries: Dirent[];
    try {
      entries = readdirSync(directory, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (FALLBACK_SKIP_DIRECTORIES.has(entry.name)) continue;
        const relative = normalizeRelativePath(relativeTo(root, join(directory, entry.name)));
        if (matchesAny(`${relative}/`, config.exclude)) continue;
        walk(join(directory, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      const absolute = join(directory, entry.name);
      const relative = normalizeRelativePath(relativeTo(root, absolute));
      if (!isSourceExtension(relative)) continue;
      results.push(relative);
    }
  };

  walk(root);
  return results;
}

export { MAX_FILE_SIZE_BYTES };
