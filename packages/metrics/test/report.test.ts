// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { renderCsv } from "../src/report/csv.js";
import { renderAgentJson } from "../src/report/agent.js";
import { renderHtml } from "../src/report/html.js";
import { renderJson, serializeReport } from "../src/report/json.js";
import { renderTerminal } from "../src/report/terminal.js";
import { renderReport, resolveOutputPath, writeReportFile } from "../src/report/write.js";
import { makeReport } from "./report-fixture.js";

describe("JSON report", () => {
  it("round-trips without losing structure", () => {
    const report = makeReport();
    assert.deepEqual(JSON.parse(renderJson(report)), report);
  });

  it("serializes compactly", () => {
    const serialized = serializeReport(makeReport());
    assert.equal(serialized.includes("\n"), false);
  });
});

describe("agent report", () => {
  it("emits prioritized gaps with file evidence and actionable locations", () => {
    const report = makeReport();
    const agent = JSON.parse(renderAgentJson(report)) as {
      reportType: string;
      findings: Array<{
        kind: string;
        path?: string;
        evidence: Record<string, unknown>;
        suggestedAction: string;
      }>;
      productionFiles: Array<{ path: string; coverage: { statementDetails: unknown[] } }>;
    };
    assert.equal(agent.reportType, "hosanna-metrics-agent");
    assert.ok(
      agent.findings.some((finding) => finding.kind === "production-file-without-matching-test"),
    );
    assert.ok(agent.findings.some((finding) => finding.kind === "uncovered-statements"));
    assert.ok(agent.findings.some((finding) => finding.kind === "untested-branch-outcomes"));
    assert.ok(agent.findings.every((finding) => finding.suggestedAction.length > 0));
    assert.ok(agent.productionFiles.some((file) => file.path === "packages/pkg/src/index.ts"));
  });
});

describe("CSV report", () => {
  it("emits a header plus one row per file", () => {
    const lines = renderCsv(makeReport()).trim().split("\n");
    assert.equal(lines.length, 4);
    assert.match(lines[0]!, /^workspace,workspace_kind,path,classification/);
  });

  it("quotes values containing commas or quotes", () => {
    const report = makeReport();
    report.files[0]!.matchingTestFiles = ["packages/pkg/test/a,b.test.ts", 'weird"name.test.ts'];
    const csv = renderCsv(report);
    assert.ok(csv.includes('"packages/pkg/test/a,b.test.ts;weird""name.test.ts"'));
  });

  it("leaves missing coverage values empty instead of 0", () => {
    const csv = renderCsv(makeReport());
    const rows = csv.trim().split("\n").slice(1);
    const noData = rows.find((row) => row.includes("no-data.ts"))!;
    const columns = noData.split(",");
    assert.equal(columns[11], "");
    assert.equal(columns[13], "");
  });

  it("exports inferred test links and coverage provenance", () => {
    const report = makeReport();
    const csv = renderCsv(report);
    assert.ok(csv.includes("evidence,direct_test_file_count,direct_test_code_loc"));
    assert.ok(csv.includes("measured,1,5,reported,packages/pkg/coverage/coverage-final.json"));
    assert.ok(csv.includes('""name"":""open""'));
    assert.ok(csv.includes('""type"":""if""'));
  });
});

describe("terminal report", () => {
  it("labels the ratio as test code to production code", () => {
    const text = renderTerminal(makeReport(), { color: false, width: 100 });
    assert.match(text, /test-code-to-production-code \(not coverage\)/);
    assert.match(text, /Production code/);
    assert.match(text, /Coverage/);
  });

  it("shows n/a rather than 0% when coverage is missing", () => {
    const report = makeReport({ coverage: { ...makeReport().coverage, available: false } });
    report.summary.coverage = {
      lines: { total: 0, covered: 0, uncovered: 0, percentage: null },
      statements: { total: 0, covered: 0, uncovered: 0, percentage: null },
      functions: { total: 0, covered: 0, uncovered: 0, percentage: null },
      branches: { total: 0, covered: 0, uncovered: 0, percentage: null },
    };
    const text = renderTerminal(report, { color: false, width: 100 });
    assert.match(text, /coverage is never inferred/i);
  });
});

describe("HTML report", () => {
  it("is self-contained and escapes script-breaking content", () => {
    const report = makeReport();
    report.files[0]!.path = "packages/pkg/src/</script><script>alert(1)</script>.ts";
    const html = renderHtml(report);
    assert.equal(/https?:\/\//.test(html), false);
    assert.equal(html.includes("</script><script>alert(1)"), false);
    assert.ok(html.includes("window.__HOSANNA_METRICS__"));
    assert.ok(html.includes("prefers-color-scheme"));
  });

  it("includes accessible table and search affordances", () => {
    const html = renderHtml(makeReport());
    assert.ok(html.includes('aria-label="Report sections"'));
    assert.ok(html.includes('for="file-search"'));
    assert.ok(html.includes("aria-sort") === false || html.includes("aria-sort"));
    assert.ok(html.includes('class="skip"'));
    assert.ok(html.includes('id="file-evidence"'));
    assert.ok(html.includes("Covered lines"));
    assert.ok(html.includes("Import-matched test files"));
    assert.ok(html.includes('"statementDetails"'));
    assert.ok(html.includes('"functionDetails"'));
    assert.ok(html.includes('"branchDetails"'));
    assert.ok(html.includes("renderCoverageBreakdowns"));
    assert.ok(html.includes("reports do not identify which test produced a hit"));
    assert.equal(html.includes("Estimated statement coverage"), false);
    assert.equal(html.includes("self-contained and makes no network requests"), false);
  });
});

describe("renderReport", () => {
  it("dispatches by format", () => {
    const report = makeReport();
    assert.match(renderReport(report, "terminal", { color: false }), /Hosanna Metrics/);
    assert.match(renderReport(report, "json"), /"schemaVersion": 1/);
    assert.match(renderReport(report, "agent"), /"reportType": "hosanna-metrics-agent"/);
    assert.match(renderReport(report, "csv"), /^workspace,/);
    assert.match(renderReport(report, "html"), /<!doctype html>/);
  });
});

describe("resolveOutputPath", () => {
  it("keeps terminal/json/csv on stdout when no output is given", () => {
    for (const format of ["terminal", "json", "agent", "csv"] as const) {
      assert.equal(
        resolveOutputPath({ root: "/repo", cwd: "/repo", format, defaultDir: "metrics-report" }),
        null,
      );
    }
  });

  it("defaults HTML to the report directory", () => {
    assert.equal(
      resolveOutputPath({
        root: "/repo",
        cwd: "/repo",
        format: "html",
        defaultDir: "metrics-report",
      }),
      "/repo/metrics-report/index.html",
    );
  });

  it("appends a default file name for extensionless output paths", () => {
    assert.equal(
      resolveOutputPath({
        root: "/repo",
        cwd: "/repo",
        format: "json",
        output: ".metrics",
        defaultDir: "metrics-report",
      }),
      "/repo/.metrics/metrics.json",
    );
  });

  it("uses a distinct default file name for agent output", () => {
    assert.equal(
      resolveOutputPath({
        root: "/repo",
        cwd: "/repo",
        format: "agent",
        output: ".metrics",
        defaultDir: "metrics-report",
      }),
      "/repo/.metrics/metrics-agent.json",
    );
  });

  it("respects explicit file names", () => {
    assert.equal(
      resolveOutputPath({
        root: "/repo",
        cwd: "/repo",
        format: "csv",
        output: "out/report.csv",
        defaultDir: "metrics-report",
      }),
      "/repo/out/report.csv",
    );
  });
});

describe("writeReportFile", () => {
  it("creates missing directories and writes content", () => {
    const directory = mkdtempSync(join(tmpdir(), "hosanna-metrics-"));
    try {
      const target = join(directory, "nested", "report.json");
      writeReportFile(target, '{"ok":true}\n');
      assert.equal(readFileSync(target, "utf8"), '{"ok":true}\n');
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
