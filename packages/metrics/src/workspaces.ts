// SPDX-License-Identifier: AGPL-3.0-only
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { parse as parseYaml } from "yaml";

import { longestPrefixMatch, normalizeRelativePath, relativeTo } from "./paths.js";
import type { MetricsConfig, TestFramework, WorkspaceInfo, WorkspaceKind } from "./types.js";

type PackageJson = {
  name?: string;
  version?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  workspaces?: string[] | { packages?: string[] };
};

export function findRepoRoot(start: string): string {
  let current = resolve(start);
  while (true) {
    if (existsSync(join(current, "pnpm-workspace.yaml"))) return current;
    const packageJsonPath = join(current, "package.json");
    if (existsSync(packageJsonPath)) {
      const packageJson = readJson<PackageJson>(packageJsonPath);
      if (packageJson.workspaces) return current;
    }
    const parent = dirname(current);
    if (parent === current) return resolve(start);
    current = parent;
  }
}

export function discoverWorkspaces(root: string, config: MetricsConfig): WorkspaceInfo[] {
  const rootPackageJson = readJson<PackageJson>(join(root, "package.json"), true) ?? {};
  const patterns = workspacePatterns(root, rootPackageJson);
  const directories = expandWorkspacePatterns(root, patterns);
  const workspaces: WorkspaceInfo[] = [];

  for (const directory of directories) {
    const packageJsonPath = join(directory, "package.json");
    if (!existsSync(packageJsonPath)) continue;
    const packageJson = readJson<PackageJson>(packageJsonPath);
    const relativeDir = normalizeRelativePath(relativeTo(root, directory));
    const kind = workspaceKind(relativeDir);
    const testScript = packageJson.scripts?.test ?? null;

    workspaces.push({
      name: packageJson.name ?? relativeDir,
      packageName: packageJson.name ?? null,
      version: packageJson.version ?? null,
      dir: directory,
      relativeDir,
      kind,
      testScript,
      testFramework: detectTestFramework(testScript, packageJson),
      coverageProviders: detectCoverageProviders(testScript, packageJson),
    });
  }

  if (config.includeRoot) {
    addRootWorkspaces(root, rootPackageJson, workspaces);
  }

  return dedupeWorkspaces(workspaces).sort((a, b) => a.relativeDir.localeCompare(b.relativeDir));
}

function workspacePatterns(root: string, packageJson: PackageJson): string[] {
  const workspacePath = join(root, "pnpm-workspace.yaml");
  if (existsSync(workspacePath)) {
    const parsed = parseYaml(readFileSync(workspacePath, "utf8")) as { packages?: unknown } | null;
    if (parsed && Array.isArray(parsed.packages)) {
      return parsed.packages.filter((pattern): pattern is string => typeof pattern === "string");
    }
  }

  if (Array.isArray(packageJson.workspaces)) return packageJson.workspaces;
  if (packageJson.workspaces && Array.isArray(packageJson.workspaces.packages)) {
    return packageJson.workspaces.packages;
  }
  return [];
}

function expandWorkspacePatterns(root: string, patterns: string[]): string[] {
  const positives = patterns.filter((pattern) => !pattern.startsWith("!"));
  const negatives = patterns
    .filter((pattern) => pattern.startsWith("!"))
    .map((pattern) => pattern.slice(1));
  const directories = new Set<string>();

  for (const pattern of positives) {
    if (!pattern.includes("*") && !pattern.includes("?") && !pattern.includes("[")) {
      const directory = resolve(root, pattern);
      if (existsSync(join(directory, "package.json"))) directories.add(directory);
      continue;
    }

    for (const match of globDirectories(root, pattern)) {
      if (negatives.some((negative) => matchesGlob(match, negative))) continue;
      directories.add(resolve(root, match));
    }
  }

  return [...directories].sort();
}

function globDirectories(root: string, pattern: string): string[] {
  const segments = pattern.split("/").filter(Boolean);
  let current = [""];

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index]!;
    const last = index === segments.length - 1;
    const next: string[] = [];

    if (segment === "**") {
      for (const base of current) {
        const dirs = listDirectories(join(root, base));
        next.push(base);
        for (const dir of dirs) next.push(join(base, dir));
      }
    } else if (segment.includes("*")) {
      const matcher = globSegmentRegex(segment);
      for (const base of current) {
        for (const child of listDirectories(join(root, base))) {
          if (matcher.test(child)) next.push(join(base, child));
        }
      }
    } else {
      for (const base of current) next.push(join(base, segment));
    }

    current = next.filter((candidate) => {
      const absolute = join(root, candidate);
      if (!existsSync(absolute)) return false;
      return last ? existsSync(join(absolute, "package.json")) : true;
    });
  }

  return current;
}

function listDirectories(directory: string): string[] {
  if (!existsSync(directory)) return [];
  try {
    return readdirSync(directory, { withFileTypes: true })
      .filter(
        (entry) => entry.isDirectory() && entry.name !== "node_modules" && entry.name !== ".git",
      )
      .map((entry) => entry.name);
  } catch {
    return [];
  }
}

function globSegmentRegex(segment: string): RegExp {
  const escaped = segment
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]");
  return new RegExp(`^${escaped}$`);
}

function matchesGlob(path: string, pattern: string): boolean {
  const matcher = new RegExp(
    `^${pattern
      .replace(/[.+^${}()|[\]\\]/g, "\\$&")
      .replace(/\*\*/g, ".*")
      .replace(/\*/g, "[^/]*")
      .replace(/\?/g, ".")}$`,
  );
  return matcher.test(path);
}

function workspaceKind(relativeDir: string): WorkspaceKind {
  if (relativeDir.startsWith("apps/") || relativeDir === "apps") return "app";
  if (relativeDir.startsWith("packages/") || relativeDir === "packages") return "package";
  return "root";
}

function addRootWorkspaces(
  root: string,
  rootPackageJson: PackageJson,
  workspaces: WorkspaceInfo[],
): void {
  const names = new Set(workspaces.map((workspace) => workspace.name));

  if (existsSync(join(root, "tests")) && !names.has("e2e")) {
    workspaces.push({
      name: "e2e",
      packageName: null,
      version: null,
      dir: join(root, "tests"),
      relativeDir: "tests",
      kind: "root",
      testScript: rootPackageJson.scripts?.["test:e2e"] ?? null,
      testFramework: "playwright",
      coverageProviders: ["playwright"],
    });
  }

  if (!names.has("tooling")) {
    workspaces.push({
      name: "tooling",
      packageName: null,
      version: null,
      dir: root,
      relativeDir: ".",
      kind: "root",
      testScript: null,
      testFramework: "none",
      coverageProviders: [],
    });
  }
}

function dedupeWorkspaces(workspaces: WorkspaceInfo[]): WorkspaceInfo[] {
  const byName = new Map<string, WorkspaceInfo>();
  for (const workspace of workspaces) {
    const existing = byName.get(workspace.name);
    if (!existing || workspace.relativeDir.length < existing.relativeDir.length) {
      byName.set(workspace.name, workspace);
    }
  }
  return [...byName.values()];
}

export function filterWorkspaces(workspaces: WorkspaceInfo[], filters: string[]): WorkspaceInfo[] {
  if (filters.length === 0) return workspaces;

  return workspaces.filter((workspace) => {
    const basename =
      workspace.relativeDir.split("/").filter(Boolean).pop() ?? workspace.relativeDir;
    return filters.some(
      (filter) =>
        workspace.name === filter ||
        workspace.packageName === filter ||
        workspace.relativeDir === filter ||
        basename === filter,
    );
  });
}

export function workspaceForPath<T extends WorkspaceInfo>(
  absolutePath: string,
  workspaces: T[],
): T | null {
  return longestPrefixMatch(absolutePath, workspaces);
}

export function detectTestFramework(
  testScript: string | null,
  packageJson: PackageJson,
): TestFramework {
  const dependencies = allDependencies(packageJson);
  const script = testScript ?? "";

  if (/\bplaywright\s+test\b/.test(script) || dependencies.has("@playwright/test")) {
    return "playwright";
  }
  if (/\bvitest\b/.test(script) || dependencies.has("vitest")) return "vitest";
  if (/\bjest\b/.test(script) || dependencies.has("jest")) return "jest";
  if (/\bmocha\b/.test(script) || dependencies.has("mocha")) return "mocha";
  if (/\b(tsx|node)\b[^\n]*\s--test\b/.test(script) || /--test\//.test(script)) {
    return "node-test";
  }
  if (testScript) return "unknown";
  return "none";
}

function detectCoverageProviders(testScript: string | null, packageJson: PackageJson): string[] {
  const dependencies = allDependencies(packageJson);
  const providers: string[] = [];

  for (const name of ["@vitest/coverage-v8", "@vitest/coverage-istanbul", "nyc", "c8"]) {
    if (dependencies.has(name)) providers.push(name);
  }
  if (dependencies.has("jest")) providers.push("jest");
  if (dependencies.has("@playwright/test")) providers.push("playwright");
  if (providers.length === 0 && testScript && /\b(tsx|node)\b[^\n]*\s--test\b/.test(testScript)) {
    providers.push("node:test-coverage");
  }

  return providers;
}

function allDependencies(packageJson: PackageJson): Set<string> {
  return new Set([
    ...Object.keys(packageJson.dependencies ?? {}),
    ...Object.keys(packageJson.devDependencies ?? {}),
    ...Object.keys(packageJson.optionalDependencies ?? {}),
    ...Object.keys(packageJson.peerDependencies ?? {}),
  ]);
}

function readJson<T>(path: string, optional = false): T {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch (error) {
    if (optional) return {} as T;
    throw new Error(
      `Cannot read ${path}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
