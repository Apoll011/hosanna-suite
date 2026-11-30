// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";

import { DEFAULT_CONFIG } from "../src/config.js";
import {
  detectTestFramework,
  discoverWorkspaces,
  filterWorkspaces,
  findRepoRoot,
} from "../src/workspaces.js";

let root: string;

function write(path: string, content: string): void {
  const absolute = join(root, path);
  mkdirSync(join(absolute, ".."), { recursive: true });
  writeFileSync(absolute, content, "utf8");
}

before(() => {
  root = mkdtempSync(join(tmpdir(), "hosanna-metrics-workspaces-"));
  write(
    "pnpm-workspace.yaml",
    'packages:\n  - "apps/*"\n  - "packages/*"\n  - "!packages/ignored"\n',
  );
  write("package.json", JSON.stringify({ name: "suite", private: true }));
  write(
    "apps/web/package.json",
    JSON.stringify({
      name: "@hosanna/web",
      version: "1.0.0",
      scripts: { test: "vitest run" },
      devDependencies: { vitest: "^1.0.0", "@vitest/coverage-v8": "^1.0.0" },
    }),
  );
  write(
    "packages/node/package.json",
    JSON.stringify({
      name: "@hosanna/node",
      version: "2.0.0",
      scripts: { test: 'tsx --test "test/**/*.test.ts"' },
    }),
  );
  write(
    "packages/ignored/package.json",
    JSON.stringify({ name: "@hosanna/ignored", scripts: { test: "jest" } }),
  );
  write("tests/auth/login.spec.ts", "export {};\n");
});

after(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("findRepoRoot", () => {
  it("walks up to the pnpm workspace root", () => {
    assert.equal(findRepoRoot(join(root, "apps/web")), root);
  });
});

describe("discoverWorkspaces", () => {
  it("discovers declared workspaces and skips negated patterns", () => {
    const workspaces = discoverWorkspaces(root, DEFAULT_CONFIG);
    const names = workspaces.map((workspace) => workspace.name);
    assert.ok(names.includes("@hosanna/web"));
    assert.ok(names.includes("@hosanna/node"));
    assert.equal(names.includes("@hosanna/ignored"), false);
  });

  it("assigns workspace kinds and test frameworks", () => {
    const workspaces = discoverWorkspaces(root, DEFAULT_CONFIG);
    const web = workspaces.find((workspace) => workspace.name === "@hosanna/web")!;
    const node = workspaces.find((workspace) => workspace.name === "@hosanna/node")!;

    assert.equal(web.kind, "app");
    assert.equal(web.testFramework, "vitest");
    assert.ok(web.coverageProviders.includes("@vitest/coverage-v8"));

    assert.equal(node.kind, "package");
    assert.equal(node.testFramework, "node-test");
    assert.ok(node.coverageProviders.includes("node:test-coverage"));
  });

  it("adds root tooling and e2e virtual workspaces", () => {
    const workspaces = discoverWorkspaces(root, DEFAULT_CONFIG);
    const names = workspaces.map((workspace) => workspace.name);
    assert.ok(names.includes("tooling"));
    assert.ok(names.includes("e2e"));
  });

  it("can skip root workspaces", () => {
    const workspaces = discoverWorkspaces(root, { ...DEFAULT_CONFIG, includeRoot: false });
    const names = workspaces.map((workspace) => workspace.name);
    assert.equal(names.includes("tooling"), false);
    assert.equal(names.includes("e2e"), false);
  });
});

describe("filterWorkspaces", () => {
  it("matches by package name, relative dir, and basename", () => {
    const workspaces = discoverWorkspaces(root, DEFAULT_CONFIG);
    assert.equal(filterWorkspaces(workspaces, ["@hosanna/web"]).length, 1);
    assert.equal(filterWorkspaces(workspaces, ["apps/web"]).length, 1);
    assert.equal(filterWorkspaces(workspaces, ["web"]).length, 1);
    assert.equal(filterWorkspaces(workspaces, ["missing"]).length, 0);
  });

  it("returns everything with no filters", () => {
    const workspaces = discoverWorkspaces(root, DEFAULT_CONFIG);
    assert.equal(filterWorkspaces(workspaces, []).length, workspaces.length);
  });
});

describe("detectTestFramework", () => {
  it("detects the supported frameworks", () => {
    assert.equal(detectTestFramework("playwright test", {}), "playwright");
    assert.equal(detectTestFramework("vitest run", {}), "vitest");
    assert.equal(detectTestFramework("jest --watch", {}), "jest");
    assert.equal(detectTestFramework("mocha test/**/*.ts", {}), "mocha");
    assert.equal(detectTestFramework('tsx --test "test/**/*.test.ts"', {}), "node-test");
    assert.equal(detectTestFramework(null, {}), "none");
    assert.equal(detectTestFramework("custom-runner", {}), "unknown");
  });
});
