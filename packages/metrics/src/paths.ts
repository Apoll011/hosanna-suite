// SPDX-License-Identifier: AGPL-3.0-only
import { existsSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export function toPosix(value: string): string {
  return value.split(sep).join("/");
}

export function normalizeRelativePath(value: string): string {
  return toPosix(value).replace(/^\.\//, "").replace(/\/+/g, "/");
}

export function relativeTo(root: string, absolutePath: string): string {
  return normalizeRelativePath(relative(root, absolutePath));
}

export function isInside(parent: string, child: string): boolean {
  const rel = relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

export function stripFileUrl(value: string): string {
  if (!value.startsWith("file://")) return value;
  try {
    return fileURLToPath(value);
  } catch {
    return value.replace(/^file:\/\//, "");
  }
}

export function normalizeCoveragePath(value: string): string {
  let path = stripFileUrl(value.trim());
  path = path.replace(/\?.*$/, "").replace(/#.*$/, "");

  if (path.startsWith("webpack://")) {
    path = path
      .replace(/^webpack:\/\/[^/]*\/?/, "")
      .replace(/^\.\//, "")
      .replace(/^\/+/, "");
  }

  if (/^[A-Za-z]:[\\/]/.test(path)) {
    path = path.replace(/\\/g, "/");
  }

  return path;
}

export function resolveCoverageFilePath(options: {
  rawPath: string;
  reportPath: string;
  workspaceDir: string;
  root: string;
}): { absolutePath: string; exists: boolean } {
  const raw = normalizeCoveragePath(options.rawPath);
  const reportDir = resolve(options.reportPath, "..");
  const candidates: string[] = [];

  if (isAbsolute(raw)) {
    candidates.push(raw);
  } else {
    const withoutLeadingSlash = raw.replace(/^\/+/, "");
    candidates.push(
      resolve(reportDir, raw),
      resolve(options.workspaceDir, raw),
      resolve(options.root, raw),
      resolve(options.root, withoutLeadingSlash),
    );
  }

  for (const candidate of candidates) {
    const absolutePath = resolve(candidate);
    if (existsSync(absolutePath)) {
      return { absolutePath, exists: true };
    }
  }

  const fallback = isAbsolute(raw)
    ? resolve(raw)
    : raw.startsWith("src/") || raw.startsWith("app/") || raw.startsWith("test/")
      ? resolve(options.workspaceDir, raw)
      : resolve(options.root, raw.replace(/^\/+/, ""));

  return { absolutePath: resolve(fallback), exists: false };
}

export function repoPath(root: string, absolutePath: string): string {
  return isInside(root, absolutePath) ? relativeTo(root, absolutePath) : toPosix(absolutePath);
}

export function longestPrefixMatch<T extends { dir: string }>(
  absolutePath: string,
  candidates: T[],
): T | null {
  let match: T | null = null;
  for (const candidate of candidates) {
    if (isInside(candidate.dir, absolutePath)) {
      if (!match || candidate.dir.length > match.dir.length) match = candidate;
    }
  }
  return match;
}
