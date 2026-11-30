// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isInside,
  longestPrefixMatch,
  normalizeCoveragePath,
  normalizeRelativePath,
  repoPath,
  resolveCoverageFilePath,
  toPosix,
} from "../src/paths.js";

describe("normalizeRelativePath", () => {
  it("removes leading ./ and collapses separators", () => {
    assert.equal(normalizeRelativePath("./packages/ui//src/index.ts"), "packages/ui/src/index.ts");
    assert.equal(normalizeRelativePath("packages\\ui\\src\\index.ts"), "packages/ui/src/index.ts");
  });
});

describe("normalizeCoveragePath", () => {
  it("strips file URLs", () => {
    assert.equal(normalizeCoveragePath("file:///repo/src/a.ts"), "/repo/src/a.ts");
  });

  it("strips webpack prefixes", () => {
    assert.equal(normalizeCoveragePath("webpack://app/./src/a.ts"), "src/a.ts");
    assert.equal(normalizeCoveragePath("webpack://app/src/a.ts?abc"), "src/a.ts");
  });

  it("normalizes Windows drive letters", () => {
    assert.equal(normalizeCoveragePath("C:\\repo\\src\\a.ts"), "C:/repo/src/a.ts");
  });

  it("trims query strings and fragments", () => {
    assert.equal(normalizeCoveragePath("src/a.ts?v=1#hash"), "src/a.ts");
  });
});

describe("toPosix", () => {
  it("converts platform separators", () => {
    assert.equal(toPosix("a/b/c"), "a/b/c");
  });
});

describe("isInside", () => {
  it("matches descendants but not siblings", () => {
    assert.equal(isInside("/repo/packages/cache", "/repo/packages/cache/src/a.ts"), true);
    assert.equal(isInside("/repo/packages/cache", "/repo/packages/cache"), true);
    assert.equal(isInside("/repo/packages/cache", "/repo/packages/catalog/src/a.ts"), false);
    assert.equal(isInside("/repo/packages/cache", "/repo/packages/cache-extra/a.ts"), false);
  });
});

describe("longestPrefixMatch", () => {
  it("prefers the deepest workspace", () => {
    const workspaces = [
      { name: "root", dir: "/repo" },
      { name: "packages", dir: "/repo/packages" },
      { name: "cache", dir: "/repo/packages/cache" },
    ];
    assert.equal(longestPrefixMatch("/repo/packages/cache/src/a.ts", workspaces)?.name, "cache");
    assert.equal(longestPrefixMatch("/repo/packages/ui/src/a.ts", workspaces)?.name, "packages");
    assert.equal(longestPrefixMatch("/repo/scripts/a.ts", workspaces)?.name, "root");
    assert.equal(longestPrefixMatch("/elsewhere/a.ts", workspaces), null);
  });
});

describe("repoPath", () => {
  it("returns repo-relative paths inside the root", () => {
    assert.equal(repoPath("/repo", "/repo/packages/cache/src/a.ts"), "packages/cache/src/a.ts");
  });

  it("returns an absolute posix path outside the root", () => {
    assert.equal(repoPath("/repo", "/tmp/a.ts"), "/tmp/a.ts");
  });
});

describe("resolveCoverageFilePath", () => {
  it("resolves an existing path relative to the report directory", () => {
    const result = resolveCoverageFilePath({
      rawPath: "src/config.ts",
      reportPath: "/home/apoll011/coding/Hosanna/suite/packages/metrics/src/paths.ts",
      workspaceDir: "/home/apoll011/coding/Hosanna/suite/packages/metrics",
      root: "/home/apoll011/coding/Hosanna/suite",
    });
    assert.equal(result.exists, true);
    assert.equal(
      result.absolutePath,
      "/home/apoll011/coding/Hosanna/suite/packages/metrics/src/config.ts",
    );
  });

  it("falls back to the workspace for src-prefixed paths that do not exist", () => {
    const result = resolveCoverageFilePath({
      rawPath: "src/does-not-exist.ts",
      reportPath: "/repo/packages/cache/coverage/lcov.info",
      workspaceDir: "/repo/packages/cache",
      root: "/repo",
    });
    assert.equal(result.exists, false);
    assert.equal(result.absolutePath, "/repo/packages/cache/src/does-not-exist.ts");
  });

  it("resolves absolute paths as-is", () => {
    const result = resolveCoverageFilePath({
      rawPath: "/repo/packages/cache/src/index.ts",
      reportPath: "/repo/packages/cache/coverage/lcov.info",
      workspaceDir: "/repo/packages/cache",
      root: "/repo",
    });
    assert.equal(result.absolutePath, "/repo/packages/cache/src/index.ts");
  });
});
