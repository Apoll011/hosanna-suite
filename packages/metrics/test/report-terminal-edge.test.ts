// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { renderTerminal } from "../src/report/terminal.js";
import { makeReport } from "./report-fixture.js";

describe("terminal report edges", () => {
  it("styles output with ANSI colors and clamps widths", () => {
    const narrow = renderTerminal(makeReport(), { color: true, width: 10 });
    assert.ok(narrow.includes("\u001b["));
    assert.ok(narrow.includes("\u001b[0m"));

    const wide = renderTerminal(makeReport(), { color: true, width: 500 });
    assert.ok(wide.length > 0);
  });

  it("labels loc and coverage commands and preserves invalid dates", () => {
    const loc = makeReport({ command: "loc", generatedAt: "not-a-date" });
    const locText = renderTerminal(loc, { color: false, width: 100 });
    assert.match(locText, /LOC analysis only/);
    assert.match(locText, /generated not-a-date/);

    const coverage = makeReport({ command: "coverage" });
    assert.match(renderTerminal(coverage, { color: false }), /coverage analysis only/);
  });

  it("renders run results with failures and output tails", () => {
    const report = makeReport({
      run: {
        attempted: true,
        status: "failed",
        results: [
          {
            workspace: "pkg",
            command: "tsx --test",
            status: "passed",
            exitCode: 0,
            durationMs: 12,
            reason: null,
            outputTail: [],
          },
          {
            workspace: "missing",
            command: "tsx --test",
            status: "failed",
            exitCode: 1,
            durationMs: 34,
            reason: "tests failed",
            outputTail: ["one", "two", "three", "four", "five", "six"],
          },
          {
            workspace: "pkg",
            command: "tsx --test",
            status: "skipped",
            exitCode: null,
            durationMs: 0,
            reason: "no test script",
            outputTail: [],
          },
        ],
      },
    });
    report.workspaces[0]!.kind = "root";
    const text = renderTerminal(report, { color: false, width: 100 });
    assert.match(text, /Test run/);
    assert.match(text, /pkg \(root\)/);
    assert.match(text, /missing/);
    assert.match(text, /tests failed/);
    assert.match(text, /six/);
    assert.match(text, /no test script/);
  });

  it("renders passing and failing thresholds", () => {
    const passing = makeReport();
    passing.thresholds = {
      config: { lines: 70, branches: 30 },
      failures: [],
      passed: true,
    };
    const passedText = renderTerminal(passing, { color: false });
    assert.match(passedText, /Thresholds/);
    assert.match(passedText, /lines >= 70\.0%/);
    assert.match(passedText, /branches >= 30\.0%/);

    const failing = makeReport();
    failing.thresholds = {
      config: { lines: 95 },
      failures: [{ metric: "lines", required: 95, actual: 80 }],
      passed: false,
    };
    const failedText = renderTerminal(failing, { color: false });
    assert.match(failedText, /failed/);
    assert.match(failedText, /lines: required 95\.0%, actual 80\.0%/);
  });

  it("summarizes gaps, warnings, and missing coverage data", () => {
    const report = makeReport();
    report.gaps.productionFilesWithoutMatchingTest = Array.from(
      { length: 7 },
      (_, index) => `packages/pkg/src/file-${index}.ts`,
    );
    report.gaps.workspacesWithoutCoverage = Array.from(
      { length: 10 },
      (_, index) => `workspace-${index}`,
    );
    report.coverage.warnings = ["coverage warning"];
    report.warnings = Array.from({ length: 12 }, (_, index) => `warning ${index}`);
    const text = renderTerminal(report, { color: false, width: 100 });
    assert.match(text, /and 2 more/);
    assert.match(text, /and 3 more \(use --format json for the full list\)/);
    assert.match(text, /coverage warning/);
    assert.match(text, /warning 8/);

    report.workspaces[0]!.coverage.lines = {
      total: 0,
      covered: 0,
      uncovered: 0,
      percentage: null,
    };
    report.files = report.files.filter((file) => file.coverage === null);
    const noData = renderTerminal(report, { color: false, width: 100 });
    assert.match(noData, /No workspace has line coverage data/);
    assert.match(noData, /No file-level coverage data/);
  });
});
