// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";

import { discoverSourceFiles, extractModuleSpecifiers } from "../src/source.js";
import { DEFAULT_CONFIG } from "../src/config.js";
import type { WorkspaceInfo } from "../src/types.js";

let root: string;

function workspace(name: string, relativeDir: string): WorkspaceInfo {
  return {
    name,
    packageName: name,
    version: "1.0.0",
    dir: join(root, relativeDir),
    relativeDir,
    kind: "package",
    testScript: "tsx --test",
    testFramework: "node-test",
    coverageProviders: [],
  };
}

before(() => {
  root = mkdtempSync(join(tmpdir(), "hosanna-metrics-source-"));

  const write = (path: string, content: string): void => {
    const absolute = join(root, path);
    mkdirSync(join(absolute, ".."), { recursive: true });
    writeFileSync(absolute, content, "utf8");
  };

  write("pkg/package.json", '{"name":"pkg"}\n');
  write("pkg/src/index.ts", "export const value = 1;\n");
  write("pkg/src/http/client.ts", "export const client = 1;\n");
  write("pkg/src/http/format.ts", "export const format = 1;\n");
  write(
    "pkg/test/index.test.ts",
    [
      'import assert from "node:assert/strict";',
      'import { it } from "node:test";',
      'import { value } from "../src/index.js";',
      'import { client } from "../src/http/client.js";',
      'it("works", () => assert.equal(value + client, 2));',
      "",
    ].join("\n"),
  );
  write(
    "pkg/test/format.test.ts",
    'import { format } from "../src/http/format.ts";\nvoid format;\n',
  );
  write("pkg/test/helpers/setup-env.ts", 'process.env.TEST = "1";\n');
  write("pkg/test/fixtures/sample.ts", "export const fixture = 1;\n");

  write("pkg2/package.json", '{"name":"pkg2"}\n');
  write(
    "pkg2/src/generated.ts",
    "// This file is auto-generated. Do not edit.\nexport const a = 1;\n",
  );
  write("pkg2/src/decorated.ts", "/** @generated */\nexport const b = 1;\n");
  write("pkg2/src/manual.ts", "export const c = 1;\n");
  write("pkg2/src/manual.test.ts", 'import { c } from "./manual.js";\nexport {};\n');
});

after(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("discoverSourceFiles", () => {
  it("classifies files and keeps production next to tests", () => {
    const result = discoverSourceFiles({
      root,
      workspaces: [workspace("pkg", "pkg"), workspace("pkg2", "pkg2")],
      config: DEFAULT_CONFIG,
      useGit: false,
    });

    const byPath = new Map(result.files.map((file) => [file.path, file]));
    assert.equal(byPath.get("pkg/src/index.ts")?.classification, "production");
    assert.equal(byPath.get("pkg/test/index.test.ts")?.classification, "unit-test");
    assert.equal(byPath.get("pkg/test/helpers/setup-env.ts")?.classification, "test-utility");
    assert.equal(byPath.get("pkg/test/fixtures/sample.ts")?.classification, "test-utility");
    assert.equal(byPath.get("pkg2/src/manual.test.ts")?.classification, "unit-test");
  });

  it("matches tests by resolved import specifiers, not only by file name", () => {
    const result = discoverSourceFiles({
      root,
      workspaces: [workspace("pkg", "pkg")],
      config: DEFAULT_CONFIG,
      useGit: false,
    });

    const byPath = new Map(result.files.map((file) => [file.path, file]));
    const index = byPath.get("pkg/src/index.ts")!;
    const client = byPath.get("pkg/src/http/client.ts")!;
    const format = byPath.get("pkg/src/http/format.ts")!;
    const formatTest = byPath.get("pkg/test/format.test.ts")!;

    assert.equal(index.hasMatchingTestFile, true);
    assert.deepEqual(index.matchingTestFiles, ["pkg/test/index.test.ts"]);
    assert.equal(client.hasMatchingTestFile, true);
    assert.equal(format.hasMatchingTestFile, true);
    assert.deepEqual(format.matchingTestFiles, ["pkg/test/format.test.ts"]);
    assert.equal(formatTest.classification, "unit-test");
  });

  it("moves generated files out of production totals", () => {
    const result = discoverSourceFiles({
      root,
      workspaces: [workspace("pkg2", "pkg2")],
      config: DEFAULT_CONFIG,
      useGit: false,
    });

    const paths = result.files.map((file) => file.path);
    assert.equal(paths.includes("pkg2/src/generated.ts"), false);
    assert.equal(paths.includes("pkg2/src/decorated.ts"), false);

    const excluded = result.excludedFiles.map((file) => file.path);
    assert.ok(excluded.includes("pkg2/src/generated.ts"));
    assert.ok(excluded.includes("pkg2/src/decorated.ts"));
  });

  it("never returns duplicate file paths", () => {
    const result = discoverSourceFiles({
      root,
      workspaces: [workspace("pkg", "pkg"), workspace("pkg2", "pkg2")],
      config: DEFAULT_CONFIG,
      useGit: false,
    });
    const paths = result.files.map((file) => file.path);
    assert.equal(paths.length, new Set(paths).size);
  });

  it("does not claim a parent workspace when a nested one owns the file", () => {
    const parent: WorkspaceInfo = { ...workspace("root", "."), kind: "root" };
    const nested = workspace("pkg", "pkg");
    const result = discoverSourceFiles({
      root,
      workspaces: [parent, nested],
      config: DEFAULT_CONFIG,
      useGit: false,
    });

    const index = result.files.find((file) => file.path === "pkg/src/index.ts")!;
    assert.equal(index.workspace, "pkg");
  });
});

describe("extractModuleSpecifiers", () => {
  it("finds static, dynamic, and require imports", () => {
    const specifiers = extractModuleSpecifiers(
      [
        'import a from "./a.js";',
        'import "./side-effect.css";',
        'const b = await import("../b.js");',
        'const c = require("./c");',
        'import type { T } from "./types.js";',
        'import external from "lodash";',
      ].join("\n"),
    );
    assert.deepEqual(specifiers.sort(), [
      "../b.js",
      "./a.js",
      "./c",
      "./side-effect.css",
      "./types.js",
    ]);
  });
});
