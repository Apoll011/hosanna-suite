// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildCoverageCommand } from "../src/run/coverage-command.js";
import type { WorkspaceInfo } from "../src/types.js";

const nodeWorkspace: WorkspaceInfo = {
  name: "@hosanna/cache",
  packageName: "@hosanna/cache",
  version: "1.0.0",
  dir: "/repo/packages/cache",
  relativeDir: "packages/cache",
  kind: "package",
  testScript: 'tsx --test "test/**/*.test.ts"',
  testFramework: "node-test",
  coverageProviders: ["node:test-coverage"],
};

describe("buildCoverageCommand", () => {
  it("wraps the Node test runner in c8 and writes LCOV plus Istanbul JSON", () => {
    const built = buildCoverageCommand(nodeWorkspace, {
      coverageDir: "/repo/packages/cache/coverage",
      tempDirectory: "/tmp/metrics-test-v8",
    });

    assert.equal(built.skippedReason, null);
    assert.equal(built.cwd, nodeWorkspace.dir);
    assert.ok(built.command.some((token) => token.endsWith("/c8/bin/c8.js")));
    assert.ok(built.command.includes("--reporter=lcov"));
    assert.ok(built.command.includes("--reporter=json"));
    assert.ok(built.command.includes("--reports-dir=/repo/packages/cache/coverage"));
    assert.ok(built.command.includes("--temp-directory=/tmp/metrics-test-v8"));
    assert.ok(built.command.includes("tsx"));
    assert.ok(built.command.includes("--test"));
    assert.ok(built.command.includes("test/**/*.test.ts"));
    assert.equal(built.command.includes("--experimental-test-coverage"), false);
  });

  it("keeps configured Node reporters other than native coverage reporters", () => {
    const built = buildCoverageCommand({
      ...nodeWorkspace,
      testScript: 'tsx --test --test-reporter=spec --test-reporter=lcov "test/**/*.test.ts"',
    });
    assert.equal(built.command.filter((token) => token === "--test-reporter=spec").length, 1);
    assert.equal(built.command.includes("--test-reporter=lcov"), false);
  });

  it("does not run unsupported workspace scripts", () => {
    const built = buildCoverageCommand({ ...nodeWorkspace, testFramework: "unknown" });
    assert.equal(built.command.length, 0);
    assert.match(built.skippedReason ?? "", /unrecognized test runner/);
  });
});
