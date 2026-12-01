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
      const output = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {
        cwd: options.root,
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      });
      relativePaths = output
        .split("\0")
        .filter(Boolean)
        .map((path) => normalizeRelativePath(path))
        .filter((path) => isSourceExtension(path));
      usedGit = true;
    } catch {
      warnings.push(
        "git ls-files failed; falling back to a filesystem walk (nested .gitignore files are not applied).",
      );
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
      const loc =
        text === null ? emptyLoc() : analyzeLoc(text, languageForPath(relativePath), relativePath);
      const generated = generatedReason !== null || (text !== null && isGeneratedHeader(text));
      excludedFiles.push({
        path: relativePath,
        workspace: workspace.name,
        classification: generated ? "generated" : "excluded",
        reason: generated
          ? (generatedReason ?? "generated file header")
          : (excludeReason ?? "excluded by configuration"),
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
      evidence: null,
      hasMatchingTestFile: false,
      matchingTestFiles: [],
      directTestFileCount: 0,
      directTestCodeLoc: 0,
      modifiedAt: stat.mtime.toISOString(),
    });
  }

  return { files, excludedFiles, warnings, usedGit, testImports };
}

function attachMatchingTests(
  files: SourceFileRecord[],
  testImports: Map<string, string[]>,
): SourceFileRecord[] {
  const testsByWorkspace = new Map<string, SourceFileRecord[]>();
  const sourceByPath = new Map<string, SourceFileRecord>();
  const byAbsolutePath = new Map<string, SourceFileRecord>();
  const locByPath = new Map<string, SourceFileRecord>();
  for (const file of files) {
    byAbsolutePath.set(file.absolutePath, file);
    locByPath.set(file.path, file);
    if (!isExecutableTest(file.classification)) {
      if (file.classification === "production") sourceByPath.set(file.absolutePath, file);
      continue;
    }
    const list = testsByWorkspace.get(file.workspace) ?? [];
    list.push(file);
    testsByWorkspace.set(file.workspace, list);
  }

  const importedBy = new Map<string, Set<string>>();
  for (const [testPath, specifiers] of testImports) {
    const test = byAbsolutePath.get(testPath);
    if (!test) continue;
    for (const specifier of specifiers) {
      const resolved = resolveImport(specifier, test.absolutePath, sourceByPath);
      if (!resolved) continue;
      const set = importedBy.get(resolved.absolutePath) ?? new Set<string>();
      set.add(test.path);
      importedBy.set(resolved.absolutePath, set);
    }
  }

  return files.map((file) => {
    if (file.classification !== "production") return file;
    const matched = new Set(importedBy.get(file.absolutePath) ?? []);

    const base = stripSourceExtension(basename(file.path));
    for (const test of testsByWorkspace.get(file.workspace) ?? []) {
      if (stripTestExtension(basename(test.path)) === base) matched.add(test.path);
    }

    if (isBarrel(file.path)) {
      const directory = resolve(file.absolutePath, "..");
      for (const [path, importers] of importedBy) {
        const owner = byAbsolutePath.get(path);
        if (!owner) continue;
        if (resolve(owner.absolutePath, "..") !== directory) continue;
        for (const importer of importers) matched.add(importer);
      }
    }

    const matchingTestFiles = [...matched].sort();
    const directTestCodeLoc = matchingTestFiles.reduce(
      (total, testPath) => total + (locByPath.get(testPath)?.loc.codeLines ?? 0),
      0,
    );

    return {
      ...file,
      hasMatchingTestFile: matchingTestFiles.length > 0,
      matchingTestFiles,
      directTestFileCount: matchingTestFiles.length,
      directTestCodeLoc,
    };
  });
}

function isBarrel(filePath: string): boolean {
  return /(^|\/)index\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/i.test(filePath);
}

const IMPORT_PATTERNS = [
  /\bfrom\s*["']([^"']+)["']/g,
  /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  /^\s*import\s*["']([^"']+)["']/gm,
];

export function extractModuleSpecifiers(text: string): string[] {
  const specifiers = new Set<string>();
  for (const pattern of IMPORT_PATTERNS) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      const value = match[1];
      if (value && (value.startsWith(".") || value.startsWith("/"))) specifiers.add(value);
    }
  }
  return [...specifiers];
}

function resolveImport(
  specifier: string,
  importerPath: string,
  sourceByPath: Map<string, SourceFileRecord>,
): SourceFileRecord | null {
  if (!specifier.startsWith(".")) return null;
  const base = resolve(importerPath, "..", specifier);

  for (const candidate of importCandidates(base)) {
    const found = sourceByPath.get(candidate);
    if (found) return found;
  }
  return null;
}

function importCandidates(base: string): string[] {
  const withoutExtension = base.replace(/\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/i, "");
  const candidates: string[] = [];
  for (const extension of SOURCE_EXTENSIONS) {
    candidates.push(`${withoutExtension}${extension}`);
    candidates.push(join(withoutExtension, `index${extension}`));
  }
  return candidates;
}

const SOURCE_EXTENSIONS = [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"];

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
