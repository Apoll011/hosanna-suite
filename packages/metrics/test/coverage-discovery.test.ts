// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";

import { applyCoverageToFiles } from "../src/coverage/apply.js";
import { discoverCoverage } from "../src/coverage/discover.js";
import { DEFAULT_CONFIG } from "../src/config.js";
import type { MetricsConfig, SourceFileRecord, WorkspaceInfo } from "../src/types.js";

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

function write(path: string, content: string): void {
  const absolute = join(root, path);
  mkdirSync(join(absolute, ".."), { recursive: true });
  writeFileSync(absolute, content, "utf8");
}

before(() => {
  root = mkdtempSync(join(tmpdir(), "hosanna-metrics-coverage-"));

  write("pkg-a/src/index.ts", "export const a = 1;\n");
  write("pkg-a/src/partial.ts", "export const b = 1;\n");
  write(
    "pkg-a/coverage/lcov.info",
    [
      "SF:src/index.ts",
      "DA:1,1",
      "DA:2,1",
      "LF:2",
      "LH:2",
      "FNF:1",
      "FNH:1",
      "BRF:2",
      "BRH:2",
      "end_of_record",
      "SF:src/partial.ts",
      "DA:1,0",
      "DA:2,1",
      "LF:2",
      "LH:1",
      "end_of_record",
      "",
    ].join("\n"),
  );

  write("pkg-b/src/index.ts", "export const c = 1;\n");
  write(
    "pkg-b/coverage/coverage-final.json",
    JSON.stringify({
      [`${root}/pkg-b/src/index.ts`]: {
        path: `${root}/pkg-b/src/index.ts`,
        statementMap: { "0": { start: { line: 1 } }, "1": { start: { line: 2 } } },
        s: { "0": 0, "1": 0 },
        b: {},
        f: {},
      },
    }),
  );

  write("pkg-c/package.json", '{"name":"pkg-c"}\n');
  write("pkg-c/src/index.ts", "export const d = 1;\n");
});

after(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("discoverCoverage", () => {
  it("discovers LCOV and Istanbul reports per workspace", () => {
    const result = discoverCoverage({
      root,
      workspaces: [workspace("pkg-a", "pkg-a"), workspace("pkg-b", "pkg-b")],
      config: DEFAULT_CONFIG,
    });

    assert.equal(result.reports.length, 2);
    const formats = result.reports.map((report) => report.format).sort();
    assert.deepEqual(formats, ["istanbul", "lcov"]);
    assert.equal(result.records.length, 3);
  });

  it("merges complementary LCOV and Istanbul records for the same source file", () => {
    write(
      "pkg-a/coverage/coverage-final.json",
      JSON.stringify({
        [`${root}/pkg-a/src/index.ts`]: {
          path: `${root}/pkg-a/src/index.ts`,
          statementMap: { "0": { start: { line: 1 }, end: { line: 1 } } },
          s: { "0": 1 },
          fnMap: { "0": { name: "a", decl: { start: { line: 1 } } } },
          f: { "0": 1 },
          branchMap: {
            "0": {
              type: "if",
              line: 1,
              locations: [{ start: { line: 1 } }, { start: { line: 2 } }],
            },
          },
          b: { "0": [1, 0] },
        },
      }),
    );

    const result = discoverCoverage({
      root,
      workspaces: [workspace("pkg-a", "pkg-a")],
      config: DEFAULT_CONFIG,
    });

    const index = result.records.find((record) =>
      record.absolutePath.endsWith("pkg-a/src/index.ts"),
    );
    assert.equal(result.reports.length, 2);
    assert.equal(result.records.length, 2);
    assert.equal(result.duplicateRecords, 1);
    assert.equal(index?.coverage.statements.total, 1);
    assert.equal(index?.coverage.statements.covered, 1);
    assert.equal(index?.coverage.statementDetails?.[0]?.hits, 1);
    assert.equal(index?.coverage.functionDetails?.[0]?.name, "a");
    assert.equal(index?.coverage.branchDetails?.[0]?.outcomes[1]?.hits, 0);
  });

  it("does not present c8 line-mapped counters as independent statement coverage", () => {
    write(
      "pkg-a/coverage/coverage-final.json",
      JSON.stringify({
        [`${root}/pkg-a/src/index.ts`]: {
          path: `${root}/pkg-a/src/index.ts`,
          statementMap: { "0": { start: { line: 1 }, end: { line: 1 } } },
          s: { "0": 1 },
        },
      }),
    );
    const reportPath = join(root, "pkg-a/coverage/coverage-final.json");
    write(
      "pkg-a/coverage/.metrics-provider.json",
      JSON.stringify({
        version: 1,
        reportPath: "coverage/coverage-final.json",
        reportModifiedAt: statSync(reportPath).mtimeMs,
        statementCoverageSource: "line-mapped",
      }),
    );

    const config: MetricsConfig = {
      ...DEFAULT_CONFIG,
      coverage: { ...DEFAULT_CONFIG.coverage, formats: ["istanbul"] },
    };
    const result = discoverCoverage({
      root,
      workspaces: [workspace("pkg-a", "pkg-a")],
      config,
    });

    assert.equal(result.reports[0]?.statementCoverageSource, "line-mapped");
    assert.equal(result.records[0]?.coverage.statements.percentage, null);
    assert.equal(result.records[0]?.coverage.statementDetails, null);
  });

  it("keeps workspaces without reports distinguishable from zero coverage", () => {
    const result = discoverCoverage({
      root,
      workspaces: [workspace("pkg-c", "pkg-c")],
      config: DEFAULT_CONFIG,
    });
    assert.equal(result.reports.length, 0);
    assert.equal(result.records.length, 0);
  });

  it("honors the configured coverage formats per workspace", () => {
    write(
      "pkg-a/coverage/coverage-final.json",
      JSON.stringify({
        [`${root}/pkg-a/src/index.ts`]: {
          s: { "0": 1 },
          statementMap: { "0": { start: { line: 1 } } },
          b: {},
          f: {},
        },
      }),
    );

    const config: MetricsConfig = {
      ...DEFAULT_CONFIG,
      coverage: { ...DEFAULT_CONFIG.coverage, formats: ["istanbul"] },
    };
    const result = discoverCoverage({
      root,
      workspaces: [workspace("pkg-a", "pkg-a")],
      config,
    });

    assert.equal(result.reports.length, 1);
    assert.equal(result.reports[0]!.format, "istanbul");
  });

  it("maps coverage to the nested workspace that owns the file", () => {
    const result = discoverCoverage({
      root,
      workspaces: [{ ...workspace("root", "."), kind: "root" }, workspace("pkg-a", "pkg-a")],
      config: DEFAULT_CONFIG,
    });
    const record = result.records.find((entry) =>
      entry.absolutePath.endsWith("pkg-a/src/index.ts"),
    )!;
    assert.equal(record.workspace, "pkg-a");
  });
});

describe("applyCoverageToFiles", () => {
  it("attaches coverage only to matching production files", () => {
    const files: SourceFileRecord[] = [
      {
        path: "pkg-a/src/index.ts",
        absolutePath: join(root, "pkg-a/src/index.ts"),
        workspace: "pkg-a",
        workspaceKind: "package",
        classification: "production",
        language: "typescript",
        loc: {
          physicalLines: 2,
          codeLines: 1,
          commentLines: 0,
          blankLines: 0,
          mixedLines: 0,
          logicalStatements: 1,
        },
        excludedReason: null,
        coverage: null,
        uncoveredLines: [],
        evidence: null,
        hasMatchingTestFile: true,
        matchingTestFiles: [],
        directTestFileCount: 0,
        directTestCodeLoc: 0,
        modifiedAt: null,
      },
    ];

    const config: MetricsConfig = {
      ...DEFAULT_CONFIG,
      coverage: { ...DEFAULT_CONFIG.coverage, formats: ["lcov"] },
    };
    const coverage = discoverCoverage({
      root,
      workspaces: [workspace("pkg-a", "pkg-a")],
      config,
    });

    const applied = applyCoverageToFiles(files, coverage.records);
    assert.equal(applied.files[0]!.coverage?.lines.percentage, 100);
    assert.equal(applied.files[0]!.coverage?.statements.percentage, null);
    assert.equal(applied.files[0]!.coverage?.lineHitCountsAvailable, true);
    assert.deepEqual(applied.files[0]!.coverage?.lineHits, [
      { line: 1, hits: 1 },
      { line: 2, hits: 1 },
    ]);
    assert.equal(applied.includedRecords.length, 1);
    assert.equal(applied.ignoredRecords, 1);
  });

  it("ignores records for files outside the analyzed set", () => {
    const applied = applyCoverageToFiles(
      [],
      [
        {
          absolutePath: join(root, "pkg-a/src/index.ts"),
          path: "pkg-a/src/index.ts",
          workspace: "pkg-a",
          coverage: {
            lines: { total: 1, covered: 1, uncovered: 0, percentage: 100 },
            statements: { total: 0, covered: 0, uncovered: 0, percentage: null },
            functions: { total: 0, covered: 0, uncovered: 0, percentage: null },
            branches: { total: 0, covered: 0, uncovered: 0, percentage: null },
            format: "lcov",
            reportPath: "pkg-a/coverage/lcov.info",
            uncoveredLines: [],
            lineHitCountsAvailable: true,
          },
          lineHits: null,
          lineHitCountsAvailable: true,
        },
      ],
    );
    assert.equal(applied.ignoredRecords, 1);
    assert.ok(applied.warnings[0]!.includes("did not match"));
  });
});
