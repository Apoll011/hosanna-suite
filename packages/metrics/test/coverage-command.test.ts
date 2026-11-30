// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolve } from "node:path";

import { buildCoverageCommand } from "../src/run/coverage-command.js";
import type { WorkspaceInfo } from "../src/types.js";

const nodeWorkspace: WorkspaceInfo = {
  name: "@hosanna/cache",
  packageName: "@hosanna/cache",
  version: "1.0.0",
  dir: resolve(import.meta.dirname, "../../cache"),
  relativeDir: "packages/cache",
  kind: "package",
  testScript: 'tsx --test "test/**/*.test.ts"',
  testFramework: "node-test",
  coverageProviders: ["node:test-coverage"],
};

describe("buildCoverageCommand", () => {
  it("runs Node tests through Monocart with source-mapped Istanbul reports", () => {
    const built = buildCoverageCommand(nodeWorkspace, {
      coverageDir: "/repo/packages/cache/coverage",
      tempDirectory: "/tmp/metrics-test-v8",
    });

    assert.equal(built.skippedReason, null);
    assert.equal(built.cwd, nodeWorkspace.dir);
    assert.ok(
      built.command.some((token) => token.endsWith("/monocart-coverage-reports/lib/cli.js")),
    );
    assert.ok(built.command.includes("test"));
    assert.ok(built.command.includes("--import"));
    assert.ok(built.command.includes("-c"));
    assert.ok(built.command.includes("test/**/*.test.ts"));
    assert.ok(built.command.includes("--test-concurrency=1"));
    assert.equal(built.configPath, "/tmp/metrics-test-v8/monocart.config.mjs");
    assert.match(built.configContent ?? "", /reports: \["json", "lcovonly"\]/);
    assert.match(built.configContent ?? "", /entryFilter/);
  });

  it("does not pass Node-native coverage flags into Monocart", () => {
    const built = buildCoverageCommand({
      ...nodeWorkspace,
      testScript: 'tsx --test --experimental-test-coverage "test/**/*.test.ts"',
    });
    assert.equal(built.command.includes("--experimental-test-coverage"), false);
  });

  it("preserves an explicitly configured test concurrency", () => {
    const built = buildCoverageCommand({
      ...nodeWorkspace,
      testScript: "tsx --test-concurrency 3 --test test/*.test.ts",
    });
    assert.ok(built.command.includes("--test-concurrency=3"));
    assert.equal(built.command.includes("--test-concurrency=1"), false);
  });

  it("preserves workspace preloads required by the test script", () => {
    const built = buildCoverageCommand({
      ...nodeWorkspace,
      testScript: 'tsx --import ./test/setup-env.ts --test "test/**/*.test.ts"',
    });
    assert.ok(built.preloadContent?.includes("tsx/dist/loader.mjs"));
    assert.ok(built.preloadContent?.includes("/test/setup-env.ts"));
  });

  it("does not run unsupported workspace scripts", () => {
    const built = buildCoverageCommand({ ...nodeWorkspace, testFramework: "unknown" });
    assert.equal(built.command.length, 0);
    assert.match(built.skippedReason ?? "", /unrecognized test runner/);
  });
});
