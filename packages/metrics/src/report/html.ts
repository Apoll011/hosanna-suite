// SPDX-License-Identifier: AGPL-3.0-only
import type { MetricsReport } from "../types.js";

export function renderHtml(report: MetricsReport): string {
  const data = safeJson(report);
  const title = `Hosanna Metrics | ${report.scope.packages.length > 0 ? report.scope.packages.join(", ") : "Monorepo"}`;

  return `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<title>${escapeHtml(title)}</title>
<style>
:root {
  --bg: #f4f6f8;
  --card: #ffffff;
  --sidebar: #eef1f4;
  --text: #1a1d24;
  --muted: #5c6570;
  --border: #d0d7e0;
  --hover: #e8ecf0;
  --accent: #0284c7;
  --accent-dark: #0369a1;
  --accent-tint: #e0f2fe;
  --success: #059669;
  --success-tint: #d1fae5;
  --warning: #d97706;
  --warning-tint: #fef3c7;
  --danger: #e11d48;
  --danger-tint: #ffe4e6;
  --shadow-sm: 0 1px 2px rgba(16, 24, 40, .04);
  --shadow-md: 0 10px 24px rgba(16, 24, 40, .08);
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
  --radius-xl: 20px;
  --font-sans: "Figtree", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
html[data-theme="dark"] {
  --bg: #0b0d12;
  --card: #12151c;
  --sidebar: #181b23;
  --text: #eceef2;
  --muted: #9aa0b0;
  --border: #2d3244;
  --hover: #1f2330;
  --accent: #5babdb;
  --accent-dark: #3d8ab8;
  --accent-tint: #0f2d40;
  --success: #34d399;
  --success-tint: #0d2f26;
  --warning: #fbbf24;
  --warning-tint: #3a2a08;
  --danger: #fb7185;
  --danger-tint: #3c1420;
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, .3);
  --shadow-md: 0 12px 30px rgba(0, 0, 0, .45);
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--accent); }
a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible, tr:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.skip { position: absolute; left: -9999px; top: 8px; background: var(--card); padding: 8px 12px; border-radius: var(--radius-sm); }
.skip:focus { left: 12px; z-index: 100; }
.top {
  position: relative;
  display: flex; align-items: flex-start; justify-content: space-between; gap: 24px;
  padding: 28px clamp(16px, 4vw, 40px) 20px;
  border-bottom: 1px solid var(--border);
  background: var(--card);
}
.top::before { content: ""; position: absolute; inset: 0 0 auto; height: 3px; background: var(--accent); }
.brand { display: flex; gap: 14px; align-items: flex-start; }
.mark {
  width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center;
  background: var(--accent-tint); color: var(--accent-dark); font-weight: 700; font-size: 20px;
  border: 1px solid var(--border);
}
h1 { margin: 0; font-size: 24px; line-height: 1.2; letter-spacing: -.02em; font-weight: 650; }
.subtitle { margin: 4px 0 0; color: var(--muted); font-size: 13px; }
.meta { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; text-align: right; }
.meta code, .mono { font-family: var(--font-mono); font-size: 12px; }
.meta-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
.tabs {
  position: sticky; top: 0; z-index: 20; display: flex; gap: 4px; overflow-x: auto;
  padding: 10px clamp(16px, 4vw, 40px); background: color-mix(in srgb, var(--card) 94%, transparent);
  border-bottom: 1px solid var(--border); backdrop-filter: blur(10px);
}
.tabs a {
  text-decoration: none; color: var(--muted); font-weight: 600; font-size: 13px;
  padding: 8px 10px; border-radius: var(--radius-sm); white-space: nowrap;
}
.tabs a:hover { color: var(--text); background: var(--hover); }
main { padding: 24px clamp(16px, 4vw, 40px) 60px; max-width: 1400px; margin: 0 auto; }
section { margin-top: 36px; }
section:first-of-type { margin-top: 0; }
h2 { margin: 0 0 14px; font-size: 17px; font-weight: 650; letter-spacing: -.015em; }
h3 { margin: 0 0 12px; font-size: 15px; font-weight: 650; letter-spacing: -.01em; }
p { margin: 0 0 12px; }
.muted { color: var(--muted); }
.good { color: var(--success); }
.warning { color: var(--warning); }
.danger { color: var(--danger); }
.na { color: var(--muted); }
.small { font-size: 12px; }
.tabular { font-variant-numeric: tabular-nums; }
.hero { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; flex-wrap: wrap; margin-bottom: 18px; }
.hero p { max-width: 760px; }
.callout {
  border: 1px solid var(--border); border-left: 3px solid var(--accent);
  background: var(--card); border-radius: var(--radius-md); padding: 12px 14px; margin: 14px 0;
}
.callout.warning { border-left-color: var(--warning); background: var(--warning-tint); }
.callout.danger { border-left-color: var(--danger); background: var(--danger-tint); }
.callout.success { border-left-color: var(--success); background: var(--success-tint); }
.callout strong { display: block; margin-bottom: 2px; }
.card-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
.stat {
  background: var(--card); border: 1px solid var(--border); border-radius: var(--radius-lg);
  padding: 16px; box-shadow: var(--shadow-sm); transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
}
.stat:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); border-color: color-mix(in srgb, var(--accent) 45%, var(--border)); }
.stat .label { color: var(--muted); font-size: 12px; font-weight: 600; letter-spacing: .01em; }
.stat .value { margin-top: 6px; font-size: 28px; line-height: 1.1; font-weight: 650; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.stat .value.good { color: var(--success); }
.stat .value.warning { color: var(--warning); }
.stat .value.danger { color: var(--danger); }
.stat .value.na { color: var(--muted); font-size: 22px; }
.stat .sub { margin-top: 6px; color: var(--muted); font-size: 12px; }
.panel { background: var(--card); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 16px; box-shadow: var(--shadow-sm); }
.panel h3 { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.chart-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 12px; }
.chart { display: flex; flex-direction: column; gap: 2px; }
.chart-row {
  display: grid; grid-template-columns: minmax(120px, 220px) minmax(120px, 1fr) 58px;
  align-items: center; gap: 12px; padding: 7px 0; border-bottom: 1px solid var(--border);
}
.chart-row:last-child { border-bottom: 0; }
.chart-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.chart-value { text-align: right; font-size: 12px; font-variant-numeric: tabular-nums; }
.track { height: 9px; border-radius: 999px; background: var(--sidebar); overflow: hidden; }
.track + .track { margin-top: 3px; }
.fill { height: 100%; border-radius: 999px; background: var(--accent); min-width: 0; }
.fill.good { background: var(--success); }
.fill.mid { background: var(--warning); }
.fill.low { background: var(--danger); }
.fill.no-data { background: var(--border); }
.fill.test { background: var(--accent); opacity: .55; }
.legend { display: flex; gap: 16px; flex-wrap: wrap; color: var(--muted); font-size: 12px; margin-top: 10px; }
.legend span { display: inline-flex; align-items: center; gap: 6px; }
.swatch { width: 10px; height: 10px; border-radius: 3px; display: inline-block; background: var(--accent); }
.swatch.test { opacity: .55; }
.toolbar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 0 0 12px; }
.toolbar label { color: var(--muted); font-size: 12px; font-weight: 600; }
input, select, button {
  font: inherit; color: var(--text); background: var(--card);
  border: 1px solid var(--border); border-radius: var(--radius-md); min-height: 38px; padding: 7px 10px;
}
input { min-width: 220px; }
button { cursor: pointer; }
button:hover { background: var(--hover); }
.table-wrap {
  overflow: auto; max-height: 640px; border: 1px solid var(--border); border-radius: var(--radius-lg);
  background: var(--card); box-shadow: var(--shadow-sm);
}
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { padding: 9px 12px; border-bottom: 1px solid var(--border); text-align: left; vertical-align: top; }
thead th { position: sticky; top: 0; z-index: 2; background: var(--card); font-size: 12px; color: var(--muted); font-weight: 650; }
tbody tr:hover { background: var(--hover); }
tbody tr { cursor: default; }
tbody tr[data-workspace] { cursor: pointer; }
th button { all: unset; cursor: pointer; display: inline-flex; gap: 4px; align-items: center; font: inherit; color: inherit; }
th button:hover { color: var(--text); }
th button:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 3px; }
th[aria-sort="ascending"] button::after { content: " ^"; color: var(--accent); }
th[aria-sort="descending"] button::after { content: " v"; color: var(--accent); }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.path { font-family: var(--font-mono); font-size: 12px; word-break: break-word; }
.badge {
  display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: var(--radius-sm);
  font-size: 11px; font-weight: 600; border: 1px solid var(--border); background: var(--sidebar); color: var(--muted);
  white-space: nowrap;
}
.badge.accent { color: var(--accent-dark); background: var(--accent-tint); border-color: var(--accent); }
.badge.success { color: var(--success); background: var(--success-tint); border-color: var(--success); }
.badge.warning { color: var(--warning); background: var(--warning-tint); border-color: var(--warning); }
.badge.danger { color: var(--danger); background: var(--danger-tint); border-color: var(--danger); }
.badge.na { color: var(--muted); }
tr.low td { background: color-mix(in srgb, var(--warning-tint) 55%, transparent); }
tr.zero td { background: color-mix(in srgb, var(--danger-tint) 65%, transparent); }
tr.no-data td { color: var(--muted); }
.detail { margin-top: 14px; }
.detail-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; flex-wrap: wrap; }
.detail h3 { margin: 0; }
.detail-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; margin: 14px 0; }
.detail-item { border: 1px solid var(--border); border-radius: var(--radius-md); padding: 10px 12px; }
.detail-item .k { color: var(--muted); font-size: 11px; font-weight: 600; }
.detail-item .v { font-size: 18px; font-weight: 650; font-variant-numeric: tabular-nums; }
.detail-list { margin: 8px 0 0; padding-left: 18px; }
.detail-list li { margin: 4px 0; }
.detail-line-list { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 14px; padding: 0; list-style: none; }
.detail-line-list li { border: 1px solid var(--border); border-radius: 6px; padding: 2px 7px; background: var(--sidebar); font: 11px var(--font-mono); }
.file-link { all: unset; color: var(--accent-dark); cursor: pointer; font: 12px var(--font-mono); word-break: break-word; }
.file-link:hover { text-decoration: underline; }
.file-evidence { display: grid; gap: 4px; min-width: 128px; }
.file-evidence .track { height: 6px; }
.evidence-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; margin-top: 12px; }
.evidence-card { display: flex; align-items: center; gap: 12px; background: var(--card); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 12px 14px; }
.evidence-card .count { font-size: 24px; font-weight: 700; font-variant-numeric: tabular-nums; }
.evidence-card .label { font-weight: 650; }
.evidence-card .sub { font-size: 11px; color: var(--muted); }
.file-detail { margin-top: 14px; }
.file-detail .line-columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
.file-detail .source-callout { border-left: 3px solid var(--accent); background: var(--accent-tint); padding: 10px 12px; border-radius: var(--radius-sm); }
.inventory { margin-top: 14px; }
.inventory td { vertical-align: middle; }
.status-dot { display: inline-flex; align-items: center; gap: 7px; }
.status-dot::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--success); }
.status-dot.stale::before { background: var(--warning); }
.empty { border: 1px dashed var(--border); background: var(--sidebar); border-radius: var(--radius-lg); padding: 18px; color: var(--muted); text-align: center; }
.gap-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px; }
.gap-list { margin: 8px 0 0; padding-left: 18px; }
.gap-list li { margin: 4px 0; }
footer { padding: 20px clamp(16px, 4vw, 40px) 40px; color: var(--muted); font-size: 12px; border-top: 1px solid var(--border); }
@media (max-width: 720px) {
  .top { flex-direction: column; }
  .meta { align-items: flex-start; text-align: left; }
  .chart-row { grid-template-columns: minmax(100px, 140px) minmax(80px, 1fr) 52px; gap: 8px; }
  input { min-width: 0; flex: 1 1 100%; }
}
@media print {
  .tabs, .toolbar, .theme-toggle { display: none; }
  .table-wrap { max-height: none; overflow: visible; }
  body { background: #fff; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { scroll-behavior: auto !important; transition-duration: 0.01ms !important; }
}
</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="brand">
    <div class="mark" aria-hidden="true">H</div>
    <div>
      <h1>Hosanna Metrics</h1>
      <p class="subtitle">Monorepo code health | generated ${escapeHtml(formatDate(report.generatedAt))}</p>
      <p class="subtitle mono">${escapeHtml(report.root)}</p>
    </div>
  </div>
  <div class="meta">
    <div class="meta-row">
      <span class="badge accent">${escapeHtml(report.scope.packages.length > 0 ? report.scope.packages.join(", ") : "all workspaces")}</span>
      <span class="badge">${escapeHtml(report.command === "loc" ? "LOC only" : report.command === "coverage" ? "coverage only" : "full report")}</span>
      <button type="button" class="theme-toggle" id="theme-toggle" aria-label="Toggle color theme">Theme</button>
    </div>
    <div class="meta-row muted small">Tool v${escapeHtml(report.tool.version)} | schema v${report.schemaVersion}</div>
  </div>
</header>
<nav class="tabs" aria-label="Report sections">
  <a href="#overview">Overview</a>
  <a href="#coverage">Coverage</a>
  <a href="#workspaces">Workspaces</a>
  <a href="#files">Files</a>
  <a href="#gaps">Gaps</a>
  <a href="#trends">Trends</a>
</nav>
<main id="main">
  <section id="overview">
    <div class="hero">
      <div>
        <h2 style="margin-bottom:6px">Monorepo overview</h2>
        <p class="muted">Production code, test-code ratio, and actual coverage from existing reports. The test/code ratio is not coverage.</p>
      </div>
      <p class="muted small">Generated ${escapeHtml(formatDate(report.generatedAt))}</p>
    </div>
    <div class="card-grid" id="cards"></div>
    <h3 style="margin:20px 0 0">How production files are evidenced</h3>
    <p class="muted small">Coverage is measured by the test run. Direct test links are inferred from imports, they do not prove which test produced a hit.</p>
    <div class="evidence-grid" id="evidence-cards"></div>
    <div id="overview-notes"></div>
  </section>

  <section id="coverage">
    <h2>Coverage visualization</h2>
    <p class="muted small">Bars show weighted execution coverage from reports. A coverage report confirms that code ran in the test run, but standard LCOV does not identify the individual test responsible for each hit. Missing reports are <strong>n/a</strong>, not 0%.</p>
    <div class="chart-grid">
      <article class="panel"><h3>Line coverage</h3><div class="chart" id="chart-lines"></div></article>
      <article class="panel"><h3>Function coverage</h3><div class="chart" id="chart-functions"></div></article>
      <article class="panel"><h3>Branch coverage</h3><div class="chart" id="chart-branches"></div></article>
      <article class="panel"><h3>Production LOC vs test LOC</h3><div class="chart" id="chart-loc"></div>
        <div class="legend"><span><i class="swatch"></i>Production code</span><span><i class="swatch test"></i>Test code</span></div>
      </article>
    </div>
    <article class="panel inventory">
      <h3>Coverage report inventory <span class="badge" id="report-count"></span></h3>
      <p class="muted small">Reports discovered for this analysis, including their age and whether source changes appear newer than the report.</p>
      <div class="table-wrap" style="max-height:360px">
        <table aria-label="Coverage report inventory">
          <thead><tr><th>Workspace</th><th>Report</th><th>Format</th><th class="num">File records</th><th>Last written</th><th>Status</th></tr></thead>
          <tbody id="coverage-report-rows"></tbody>
        </table>
      </div>
      <div id="coverage-report-empty" class="empty" hidden>No coverage reports were discovered. Generate coverage first, then rebuild the report.</div>
    </article>
  </section>

  <section id="workspaces">
    <h2>Workspace explorer</h2>
    <div class="toolbar">
      <label for="workspace-search">Search</label>
      <input id="workspace-search" type="search" placeholder="Filter by workspace name or path" />
      <label for="workspace-kind">Kind</label>
      <select id="workspace-kind">
        <option value="all">All</option>
        <option value="app">Applications</option>
        <option value="package">Packages</option>
        <option value="root">Root tooling</option>
      </select>
    </div>
    <div class="table-wrap">
      <table id="workspace-table">
        <thead>
          <tr>
            <th><button data-table="workspace" data-key="name">Workspace</button></th>
            <th><button data-table="workspace" data-key="kind">Kind</button></th>
            <th class="num"><button data-table="workspace" data-key="production">Production LOC</button></th>
            <th class="num"><button data-table="workspace" data-key="test">Test LOC</button></th>
            <th class="num"><button data-table="workspace" data-key="ratio">Test/code</button></th>
            <th class="num"><button data-table="workspace" data-key="testScope">Direct test scope</button></th>
            <th class="num"><button data-table="workspace" data-key="measured">Measured files</button></th>
            <th class="num"><button data-table="workspace" data-key="lines">Lines</button></th>
            <th class="num"><button data-table="workspace" data-key="statements">Statements</button></th>
            <th class="num"><button data-table="workspace" data-key="functions">Functions</button></th>
            <th class="num"><button data-table="workspace" data-key="branches">Branches</button></th>
          </tr>
        </thead>
        <tbody id="workspace-rows"></tbody>
      </table>
    </div>
    <div id="workspace-detail" class="panel detail" hidden></div>
  </section>

  <section id="files">
    <h2>Production file explorer</h2>
    <div class="toolbar">
      <label for="file-search">Search</label>
      <input id="file-search" type="search" placeholder="Filter by file path" />
      <label for="file-workspace">Workspace</label>
      <select id="file-workspace"><option value="all">All</option></select>
      <label for="file-coverage">Coverage</label>
      <select id="file-coverage">
        <option value="all">All</option>
        <option value="low">Below 50%</option>
        <option value="zero">0%</option>
        <option value="none">No coverage data</option>
        <option value="missing-test">No matching test</option>
      </select>
      <label for="file-evidence">Evidence</label>
      <select id="file-evidence">
        <option value="all">All evidence</option>
        <option value="measured">Measured by test run</option>
        <option value="direct-test">Has import-matched test</option>
        <option value="none">No direct evidence</option>
      </select>
    </div>
    <div class="table-wrap">
      <table id="file-table">
        <thead>
          <tr>
            <th><button data-table="file" data-key="path">File</button></th>
            <th><button data-table="file" data-key="workspace">Workspace</button></th>
            <th class="num"><button data-table="file" data-key="loc">Code LOC</button></th>
            <th class="num"><button data-table="file" data-key="lines">Lines</button></th>
            <th class="num"><button data-table="file" data-key="statements">Statements</button></th>
            <th class="num"><button data-table="file" data-key="functions">Functions</button></th>
            <th class="num"><button data-table="file" data-key="branches">Branches</button></th>
            <th><button data-table="file" data-key="evidence">Evidence</button></th>
            <th class="num"><button data-table="file" data-key="test">Direct tests</button></th>
          </tr>
        </thead>
        <tbody id="file-rows"></tbody>
      </table>
    </div>
    <p class="muted small" style="margin-top:10px">Select a file to inspect covered/uncovered line numbers, hit counts, and import-matched test files. Aggregate coverage cannot attribute a hit to an individual test. No direct test link does not mean untested.</p>
    <div id="file-detail" class="panel file-detail" hidden aria-live="polite"></div>
  </section>

  <section id="gaps">
    <h2>Testing gaps</h2>
    <div class="gap-grid" id="gap-cards"></div>
  </section>

  <section id="trends">
    <h2>Trends</h2>
    <div id="trends-body"></div>
  </section>
</main>
<footer>
  Generated by ${escapeHtml(report.tool.name)} v${escapeHtml(report.tool.version)}. Coverage is weighted by executable units, never averaged from package percentages. Missing reports are shown as n/a. This file is self-contained and makes no network requests.
</footer>
<script>window.__HOSANNA_METRICS__ = ${data};</script>
<script>
(function () {
  "use strict";
  var DATA = window.__HOSANNA_METRICS__;
  if (!DATA) return;

  var fmt = new Intl.NumberFormat("en-US");
  var workspaceState = { key: "production", dir: "desc", query: "", kind: "all" };
  var fileState = { key: "path", dir: "asc", query: "", workspace: "all", coverage: "all", evidence: "all" };

  function $(id) { return document.getElementById(id); }
  function n(value) { return value === null || value === undefined ? "n/a" : fmt.format(value); }
  function pct(value) { return value === null || value === undefined ? "n/a" : value.toFixed(1) + "%"; }
  function esc(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function metricClass(value) {
    if (value === null || value === undefined) return "na";
    if (value >= 80) return "good";
    if (value >= 50) return "warning";
    return "danger";
  }
  function fillClass(value) {
    if (value === null || value === undefined) return "no-data";
    if (value >= 80) return "good";
    if (value >= 50) return "mid";
    return "low";
  }
  function metricCell(metric) {
    if (!metric || metric.percentage === null || metric.percentage === undefined) {
      return '<span class="muted">n/a</span>';
    }
    return '<span class="' + metricClass(metric.percentage) + ' tabular">' + pct(metric.percentage) + "</span>";
  }
  function coverageValue(workspace, key) {
    return workspace.coverage && workspace.coverage[key] ? workspace.coverage[key].percentage : null;
  }
  function productionLoc(workspace) { return workspace.loc ? workspace.loc.codeLines : 0; }
  function testLoc(workspace) { return workspace.testLoc ? workspace.testLoc.codeLines : 0; }
  function workspaceKindLabel(kind) {
    return kind === "app" ? "app" : kind === "package" ? "package" : "root";
  }
  function sortRows(rows, key, dir, accessors) {
    var accessor = accessors[key] || accessors.name;
    return rows.slice().sort(function (a, b) {
      var av = accessor(a);
      var bv = accessor(b);
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === "number" && typeof bv === "number") return dir === "asc" ? av - bv : bv - av;
      return dir === "asc" ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
  }

  function renderOverview() {
    var summary = DATA.summary;
    var apps = DATA.workspaces.filter(function (w) { return w.kind === "app"; }).length;
    var packages = DATA.workspaces.filter(function (w) { return w.kind === "package"; }).length;
    var cards = [
      ["Production LOC", n(summary.loc.codeLines), n(summary.fileCounts.production) + " production files", null],
      ["Test LOC", n(summary.testLoc.codeLines), n(summary.testFileCount) + " test files", null],
      ["Test/code ratio", pct(summary.testToProductionCodeRatio), "test code / production code, not coverage", null],
      ["Line coverage", pct(summary.coverage.lines.percentage), summary.coverage.lines.percentage === null ? "no report data" : n(summary.coverage.lines.covered) + " / " + n(summary.coverage.lines.total) + " units in " + n(summary.coverageScope.measuredFiles) + " of " + n(summary.coverageScope.productionFiles) + " files", summary.coverage.lines.percentage],
      ["Branch coverage", pct(summary.coverage.branches.percentage), summary.coverage.branches.percentage === null ? "no report data" : n(summary.coverage.branches.covered) + " / " + n(summary.coverage.branches.total) + " branches", summary.coverage.branches.percentage],
      ["Workspaces", n(DATA.workspaces.length), apps + " apps | " + packages + " packages | " + (DATA.workspaces.length - apps - packages) + " root", null]
    ];
    $("cards").innerHTML = cards.map(function (card) {
      var cls = card[3] === null ? "" : " " + metricClass(card[3]);
      var na = card[3] === null ? "" : (card[1] === "n/a" ? " na" : "");
      return '<article class="stat"><div class="label">' + esc(card[0]) + '</div><div class="value' + cls + na + '">' + esc(card[1]) + '</div><div class="sub">' + esc(card[2]) + '</div></article>';
    }).join("");

    var evidence = summary.evidence || { measured: 0, directTest: 0, none: summary.fileCounts.production };
    var evidenceCards = [
      ["Measured by test run", evidence.measured, "Coverage counters exist for this file", "good"],
      ["Direct test link", evidence.directTest, "No coverage report, but a test imports this file", "accent"],
      ["No direct evidence", evidence.none, "No report record or import-matched test", "warning"]
    ];
    $("evidence-cards").innerHTML = evidenceCards.map(function (item) {
      return '<article class="evidence-card"><div class="count ' + item[3] + '">' + n(item[1]) + '</div><div><div class="label">' + esc(item[0]) + '</div><div class="sub">' + esc(item[2]) + '</div></div></article>';
    }).join("");

    var notes = "";
    if (!DATA.coverage.available) {
      notes += '<div class="callout warning"><strong>Coverage unavailable</strong>No LCOV or Istanbul JSON reports were found. Tests were not inferred as coverage. Run <code class="mono">pnpm metrics:run</code> or <code class="mono">pnpm metrics -- --run</code>, then regenerate this report.</div>';
    } else {
      var scope = DATA.summary.coverageScope;
      if (scope && scope.measuredCodePercentage !== null && scope.measuredCodePercentage < 100) {
        notes += '<div class="callout"><strong>Partial coverage data</strong>' +
          n(scope.measuredFiles) + " of " + n(scope.productionFiles) + " production files are measured (" +
          pct(scope.measuredCodePercentage) + " of production LOC). Percentages describe only measured code; unmeasured files are not counted as 0%.</div>";
      }
      if (DATA.summary.coverageSources && DATA.summary.coverageSources.statements === "derived") {
        notes += '<div class="callout warning"><strong>Estimated statement coverage</strong>Statement counts are derived from statement start lines and aggregate line hits. Prefer a runner that reports statement counters when exact statement coverage is important.</div>';
      }
      notes += '<div class="callout"><strong>What coverage can and cannot tell you</strong>Line/function/branch counters show what executed during the test run. Typical LCOV/Istanbul reports aggregate all tests and do not identify which named test caused each hit. The direct-test list is an import-based relationship, not per-test proof.</div>';
    }
    if (DATA.run && DATA.run.status === "failed") {
      notes += '<div class="callout danger"><strong>Test run failed</strong>At least one workspace exited with a non-zero status. Coverage below may be incomplete and must not be treated as a successful run.</div>';
    }
    if (DATA.run && DATA.run.status !== "failed") {
      var runPassed = DATA.run.results.filter(function (result) { return result.status === "passed"; }).length;
      var runSkipped = DATA.run.results.filter(function (result) { return result.status === "skipped"; }).length;
      notes += '<div class="callout success"><strong>Test run: ' + esc(DATA.run.status) + '</strong>' + n(runPassed) + ' workspace(s) passed, ' + n(runSkipped) + ' skipped. Review skipped workspaces before treating coverage as suite-wide.</div>';
    }
    if (DATA.coverage.warnings && DATA.coverage.warnings.length) {
      notes += '<div class="callout warning"><strong>Coverage report warnings</strong><ul class="gap-list">' + DATA.coverage.warnings.slice(0, 8).map(function (warning) { return '<li>' + esc(warning) + '</li>'; }).join("") + '</ul>' + (DATA.coverage.warnings.length > 8 ? '<p class="muted small">' + n(DATA.coverage.warnings.length - 8) + ' additional warnings are in the JSON report.</p>' : '') + '</div>';
    }
    if (DATA.warnings && DATA.warnings.length) {
      notes += '<div class="callout"><strong>Analysis notes</strong><ul class="gap-list">' + DATA.warnings.slice(0, 6).map(function (warning) { return '<li>' + esc(warning) + '</li>'; }).join("") + '</ul>' + (DATA.warnings.length > 6 ? '<p class="muted small">' + n(DATA.warnings.length - 6) + ' additional notes are in the JSON report.</p>' : '') + '</div>';
    }
    if (DATA.thresholds && DATA.thresholds.passed === false) {
      notes += '<div class="callout danger"><strong>Coverage threshold failed</strong>' + DATA.thresholds.failures.map(function (f) {
        return esc(f.metric) + ": required " + pct(f.required) + ", actual " + pct(f.actual);
      }).join(" | ") + "</div>";
    }
    if (DATA.thresholds && DATA.thresholds.passed === true) {
      notes += '<div class="callout success"><strong>Coverage thresholds passed</strong>All configured thresholds were met.</div>';
    }
    if (DATA.coverage.duplicateRecords > 0) {
      notes += '<div class="callout"><strong>Duplicate reports merged</strong>' + n(DATA.coverage.duplicateRecords) + " overlapping file record(s) were merged without double counting.</div>";
    }
    $("overview-notes").innerHTML = notes;
  }

  function renderCoverageChart(id, key) {
    var workspaces = DATA.workspaces.slice().sort(function (a, b) {
      var av = coverageValue(a, key);
      var bv = coverageValue(b, key);
      if (av === null && bv !== null) return 1;
      if (bv === null && av !== null) return -1;
      if (av !== null && bv !== null && av !== bv) return bv - av;
      return productionLoc(b) - productionLoc(a) || a.name.localeCompare(b.name);
    });
    var rows = workspaces.map(function (workspace) {
      var metric = workspace.coverage ? workspace.coverage[key] : null;
      var value = metric ? metric.percentage : null;
      var title = metric && metric.percentage !== null ? n(metric.covered) + " / " + n(metric.total) + " covered" : "No coverage data";
      return '<div class="chart-row" title="' + esc(title) + '">' +
        '<span class="chart-name" title="' + esc(workspace.name) + '">' + esc(workspace.name) + '</span>' +
        '<span class="track"><span class="fill ' + fillClass(value) + '" style="width:' + (value === null ? 0 : Math.max(0, Math.min(100, value))) + '%"></span></span>' +
        '<span class="chart-value">' + pct(value) + '</span></div>';
    }).join("");
    $(id).innerHTML = rows || '<div class="empty">No workspaces in scope.</div>';
  }

  function renderLocChart() {
    var workspaces = DATA.workspaces.slice().sort(function (a, b) { return productionLoc(b) - productionLoc(a) || a.name.localeCompare(b.name); });
    var max = 1;
    workspaces.forEach(function (workspace) {
      max = Math.max(max, productionLoc(workspace), testLoc(workspace));
    });
    var rows = workspaces.map(function (workspace) {
      var prod = productionLoc(workspace);
      var test = testLoc(workspace);
      return '<div class="chart-row" title="' + esc(workspace.name) + ': ' + n(prod) + ' production LOC, ' + n(test) + ' test LOC">' +
        '<span class="chart-name" title="' + esc(workspace.name) + '">' + esc(workspace.name) + '</span>' +
        '<span><span class="track"><span class="fill" style="width:' + (prod / max * 100) + '%"></span></span>' +
        '<span class="track"><span class="fill test" style="width:' + (test / max * 100) + '%"></span></span></span>' +
        '<span class="chart-value">' + n(prod) + ' / ' + n(test) + '</span></div>';
    }).join("");
    $("chart-loc").innerHTML = rows || '<div class="empty">No workspaces in scope.</div>';
  }

  function renderReportInventory() {
    var reports = DATA.coverage.reports || [];
    $("report-count").textContent = n(reports.length) + " reports";
    $("coverage-report-empty").hidden = reports.length > 0;
    var rows = reports.slice().sort(function (a, b) { return a.workspace.localeCompare(b.workspace) || a.path.localeCompare(b.path); });
    $("coverage-report-rows").innerHTML = rows.map(function (report) {
      var stale = Boolean(report.stale);
      return '<tr><td>' + esc(report.workspace) + '</td>' +
        '<td class="path">' + esc(report.path) + '</td>' +
        '<td><span class="badge">' + esc(report.format) + '</span></td>' +
        '<td class="num">' + n(report.records) + '</td>' +
        '<td class="mono small">' + esc(report.modifiedAt || "unknown") + '</td>' +
        '<td><span class="status-dot ' + (stale ? "stale" : "") + '">' + (stale ? "older than source" : "no newer source detected") + '</span></td></tr>';
    }).join("");
  }

  function workspaceAccessors() {
    return {
      name: function (w) { return w.name; },
      kind: function (w) { return w.kind; },
      production: function (w) { return productionLoc(w); },
      test: function (w) { return testLoc(w); },
      ratio: function (w) { return w.testToProductionCodeRatio; },
      lines: function (w) { return coverageValue(w, "lines"); },
      statements: function (w) { return coverageValue(w, "statements"); },
      functions: function (w) { return coverageValue(w, "functions"); },
      branches: function (w) { return coverageValue(w, "branches"); },
      testScope: function (w) { return w.testScope ? w.testScope.codePercentage : null; },
      measured: function (w) { return w.coverageScope ? w.coverageScope.measuredFiles : 0; }
    };
  }

  function renderWorkspaces() {
    var rows = DATA.workspaces.filter(function (workspace) {
      if (workspaceState.kind !== "all" && workspace.kind !== workspaceState.kind) return false;
      if (!workspaceState.query) return true;
      var haystack = (workspace.name + " " + workspace.relativeDir + " " + (workspace.packageName || "")).toLowerCase();
      return haystack.indexOf(workspaceState.query.toLowerCase()) !== -1;
    });
    rows = sortRows(rows, workspaceState.key, workspaceState.dir, workspaceAccessors());
    $("workspace-rows").innerHTML = rows.map(function (workspace) {
      return '<tr data-workspace="' + esc(workspace.name) + '" tabindex="0">' +
        '<td><strong>' + esc(workspace.name) + '</strong><div class="muted small mono">' + esc(workspace.relativeDir) + '</div></td>' +
        '<td><span class="badge">' + workspaceKindLabel(workspace.kind) + '</span></td>' +
        '<td class="num">' + n(productionLoc(workspace)) + '</td>' +
        '<td class="num">' + n(testLoc(workspace)) + '</td>' +
        '<td class="num">' + pct(workspace.testToProductionCodeRatio) + '</td>' +
        '<td class="num">' + (workspace.testScope ? pct(workspace.testScope.codePercentage) : 'n/a') + '</td>' +
        '<td class="num">' + n(workspace.coverageScope.measuredFiles) + ' / ' + n(workspace.coverageScope.productionFiles) + '</td>' +
        '<td class="num">' + metricCell(workspace.coverage && workspace.coverage.lines) + '</td>' +
        '<td class="num">' + metricCell(workspace.coverage && workspace.coverage.statements) + '</td>' +
        '<td class="num">' + metricCell(workspace.coverage && workspace.coverage.functions) + '</td>' +
        '<td class="num">' + metricCell(workspace.coverage && workspace.coverage.branches) + '</td></tr>';
    }).join("") || '<tr><td colspan="11" class="muted">No workspaces match the filter.</td></tr>';
    updateSortIndicators("workspace", workspaceState);
  }

  function updateSortIndicators(table, state) {
    var headers = document.querySelectorAll('th [data-table="' + table + '"]');
    for (var i = 0; i < headers.length; i += 1) {
      var th = headers[i].parentNode;
      th.setAttribute("aria-sort", headers[i].getAttribute("data-key") === state.key ? (state.dir === "asc" ? "ascending" : "descending") : "none");
    }
  }

  function showWorkspace(name) {
    var workspace = DATA.workspaces.filter(function (candidate) { return candidate.name === name; })[0];
    if (!workspace) return;
    var files = DATA.files.filter(function (file) { return file.workspace === name && file.classification === "production"; });
    var worst = files.filter(function (file) {
      return file.coverage && file.coverage.lines && file.coverage.lines.total > 0;
    }).sort(function (a, b) {
      return (a.coverage.lines.percentage || 0) - (b.coverage.lines.percentage || 0);
    }).slice(0, 5);
    var reports = DATA.coverage.reports.filter(function (report) { return report.workspace === name; });
    var missingTests = files.filter(function (file) { return !file.hasMatchingTestFile; }).length;
    var detail = $("workspace-detail");
    detail.hidden = false;
    detail.innerHTML =
      '<div class="detail-head"><div><h3>' + esc(workspace.name) + '</h3><div class="muted small mono">' + esc(workspace.relativeDir) + '</div></div><div class="meta-row"><span class="badge">' + workspaceKindLabel(workspace.kind) + '</span>' + (workspace.testFramework ? '<span class="badge">' + esc(workspace.testFramework) + '</span>' : '') + '</div></div>' +
      '<div class="detail-grid">' +
        '<div class="detail-item"><div class="k">Production LOC</div><div class="v">' + n(productionLoc(workspace)) + '</div></div>' +
        '<div class="detail-item"><div class="k">Test LOC</div><div class="v">' + n(testLoc(workspace)) + '</div></div>' +
        '<div class="detail-item"><div class="k">Test/code</div><div class="v">' + pct(workspace.testToProductionCodeRatio) + '</div></div>' +
        '<div class="detail-item"><div class="k">Production LOC with direct test link</div><div class="v">' + pct(workspace.testScope.codePercentage) + '</div><div class="muted small">' + n(workspace.testScope.filesWithDirectTests) + ' / ' + n(workspace.testScope.productionFiles) + ' production files</div></div>' +
        '<div class="detail-item"><div class="k">Measured production files</div><div class="v">' + n(workspace.coverageScope.measuredFiles) + ' / ' + n(workspace.coverageScope.productionFiles) + '</div><div class="muted small">' + pct(workspace.coverageScope.measuredCodePercentage) + ' of production LOC</div></div>' +
        '<div class="detail-item"><div class="k">Line coverage</div><div class="v ' + metricClass(coverageValue(workspace, "lines")) + '">' + pct(coverageValue(workspace, "lines")) + '</div></div>' +
        '<div class="detail-item"><div class="k">Function coverage</div><div class="v ' + metricClass(coverageValue(workspace, "functions")) + '">' + pct(coverageValue(workspace, "functions")) + '</div></div>' +
        '<div class="detail-item"><div class="k">Branch coverage</div><div class="v ' + metricClass(coverageValue(workspace, "branches")) + '">' + pct(coverageValue(workspace, "branches")) + '</div></div>' +
        '<div class="detail-item"><div class="k">No matching test</div><div class="v">' + n(missingTests) + '</div></div>' +
        '<div class="detail-item"><div class="k">Coverage reports</div><div class="v">' + n(reports.length) + '</div></div>' +
      '</div>' +
      (reports.length ? '<p class="muted small">Reports: ' + reports.map(function (report) { return '<span class="mono">' + esc(report.path) + '</span> (' + esc(report.format) + ')'; }).join(" | ") + '</p>' : '<p class="muted small">No coverage report for this workspace.</p>') +
      (worst.length ? '<h3 style="margin-top:14px">Lowest-covered files</h3><ul class="detail-list">' + worst.map(function (file) {
        return '<li><span class="mono">' + esc(file.path) + '</span> - ' + pct(file.coverage.lines.percentage) + ' line coverage, ' + n(file.uncoveredLines.length) + ' uncovered line(s)</li>';
      }).join("") + '</ul>' : '<p class="muted small">No file-level coverage data for this workspace.</p>');
    detail.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function fileAccessors() {
    return {
      path: function (f) { return f.path; },
      workspace: function (f) { return f.workspace; },
      loc: function (f) { return f.loc.codeLines; },
      lines: function (f) { return f.coverage ? f.coverage.lines.percentage : null; },
      statements: function (f) { return f.coverage ? f.coverage.statements.percentage : null; },
      functions: function (f) { return f.coverage ? f.coverage.functions.percentage : null; },
      branches: function (f) { return f.coverage ? f.coverage.branches.percentage : null; },
      test: function (f) { return f.directTestFileCount; },
      evidence: function (f) { return f.evidence || "none"; }
    };
  }

  function renderFiles() {
    var rows = DATA.files.filter(function (file) { return file.classification === "production"; });
    rows = rows.filter(function (file) {
      if (fileState.workspace !== "all" && file.workspace !== fileState.workspace) return false;
      if (fileState.query && file.path.toLowerCase().indexOf(fileState.query.toLowerCase()) === -1) return false;
      var linePct = file.coverage ? file.coverage.lines.percentage : null;
      if (fileState.coverage === "low" && (linePct === null || linePct >= 50)) return false;
      if (fileState.coverage === "zero" && linePct !== 0) return false;
      if (fileState.coverage === "none" && linePct !== null) return false;
      if (fileState.coverage === "missing-test" && file.hasMatchingTestFile) return false;
      if (fileState.evidence !== "all" && file.evidence !== fileState.evidence) return false;
      return true;
    });
    rows = sortRows(rows, fileState.key, fileState.dir, fileAccessors());
    $("file-rows").innerHTML = rows.map(function (file) {
      var linePct = file.coverage ? file.coverage.lines.percentage : null;
      var rowClass = linePct === 0 ? "zero" : linePct !== null && linePct < 50 ? "low" : linePct === null ? "no-data" : "";
      return '<tr class="' + rowClass + '">' +
        '<td><button class="file-link" data-file="' + esc(file.path) + '">' + esc(file.path) + '</button></td>' +
        '<td><span class="badge">' + esc(file.workspace) + '</span></td>' +
        '<td class="num">' + n(file.loc.codeLines) + '</td>' +
        '<td class="num">' + fileMetricCell(file.coverage && file.coverage.lines) + '</td>' +
        '<td class="num">' + fileMetricCell(file.coverage && file.coverage.statements) + (file.coverage && file.coverage.statementsDerived ? '<div class="muted small">derived</div>' : '') + '</td>' +
        '<td class="num">' + fileMetricCell(file.coverage && file.coverage.functions) + '</td>' +
        '<td class="num">' + fileMetricCell(file.coverage && file.coverage.branches) + '</td>' +
        '<td><span class="badge ' + (file.evidence === "measured" ? "success" : file.evidence === "direct-test" ? "accent" : "warning") + '">' + esc(file.evidence || "none") + '</span></td>' +
        '<td class="num">' + (file.directTestFileCount ? n(file.directTestFileCount) : '<span class="muted">0</span>') + '</td></tr>';
    }).join("") || '<tr><td colspan="9" class="muted">No production files match the filter.</td></tr>';
    updateSortIndicators("file", fileState);
  }

  function fileMetricCell(metric) {
    if (!metric || metric.percentage === null || metric.percentage === undefined) return '<span class="muted">n/a</span>';
    return '<span class="' + metricClass(metric.percentage) + ' tabular">' + pct(metric.percentage) + '</span><div class="muted small tabular">' + n(metric.covered) + ' / ' + n(metric.total) + '</div>';
  }

  function compactLines(lines, limit) {
    if (!lines || lines.length === 0) return '<span class="muted small">No line-level detail in this report.</span>';
    var shown = lines.slice(0, limit);
    return '<ul class="detail-line-list">' + shown.map(function (item) {
      if (typeof item === "number") return '<li>' + n(item) + '</li>';
      return '<li title="' + n(item.hits) + ' hit(s)">' + n(item.line) + ' <span class="muted">×' + n(item.hits) + '</span></li>';
    }).join("") + '</ul>' + (lines.length > limit ? '<p class="muted small">Showing ' + n(limit) + ' of ' + n(lines.length) + ' lines.</p>' : '');
  }

  function showFile(path) {
    var file = DATA.files.filter(function (candidate) { return candidate.path === path; })[0];
    if (!file) return;
    var detail = $("file-detail");
    var coverage = file.coverage;
    var lineHits = coverage && coverage.lineHits ? coverage.lineHits : [];
    var covered = lineHits.filter(function (entry) { return entry.hits > 0; });
    var directTests = file.matchingTestFiles || [];
    var statementsSource = !coverage || coverage.statements.percentage === null ? "not available in report" : coverage.statementsDerived ? "estimated from aggregate line hits" : "reported by coverage provider";
    detail.hidden = false;
    detail.innerHTML =
      '<div class="detail-head"><div><h3>' + esc(file.path) + '</h3><div class="muted small">' + esc(file.workspace) + ' · ' + n(file.loc.codeLines) + ' code lines · ' + (file.modifiedAt ? 'modified ' + esc(file.modifiedAt) : 'modification time unavailable') + '</div></div><span class="badge ' + (file.evidence === "measured" ? "success" : file.evidence === "direct-test" ? "accent" : "warning") + '">' + esc(file.evidence || "no direct evidence") + '</span></div>' +
      '<div class="detail-grid">' +
        '<div class="detail-item"><div class="k">Lines</div><div class="v">' + (coverage ? pct(coverage.lines.percentage) : "n/a") + '</div><div class="muted small">' + (coverage ? n(coverage.lines.covered) + ' / ' + n(coverage.lines.total) + ' covered' : 'No coverage record') + '</div></div>' +
        '<div class="detail-item"><div class="k">Statements</div><div class="v">' + (coverage ? pct(coverage.statements.percentage) : "n/a") + '</div><div class="muted small">' + esc(statementsSource) + '</div></div>' +
        '<div class="detail-item"><div class="k">Functions</div><div class="v">' + (coverage ? pct(coverage.functions.percentage) : "n/a") + '</div><div class="muted small">' + (coverage ? n(coverage.functions.covered) + ' / ' + n(coverage.functions.total) + ' covered' : 'No coverage record') + '</div></div>' +
        '<div class="detail-item"><div class="k">Branches</div><div class="v">' + (coverage ? pct(coverage.branches.percentage) : "n/a") + '</div><div class="muted small">' + (coverage ? n(coverage.branches.covered) + ' / ' + n(coverage.branches.total) + ' covered' : 'No coverage record') + '</div></div>' +
        '<div class="detail-item"><div class="k">Import-matched tests</div><div class="v">' + n(file.directTestFileCount) + '</div><div class="muted small">' + n(file.directTestCodeLoc) + ' test LOC across matches</div></div>' +
      '</div>' +
      (coverage ? '<div class="source-callout small">Measured during the run represented by <span class="mono">' + esc(coverage.reportPath) + '</span> (' + esc(coverage.format) + '). These are aggregate hits, not per-test attribution.</div>' : '<div class="source-callout small">No coverage report record matched this file. If you have not run coverage, use <code>pnpm metrics:run</code>, then regenerate the report.</div>') +
      '<div class="line-columns"><div><h3 style="margin-top:16px">Executed lines and hit counts</h3>' + compactLines(covered, 100) + '</div><div><h3 style="margin-top:16px">Uncovered lines</h3>' + compactLines(file.uncoveredLines || [], 100) + '</div></div>' +
      '<h3>Import-matched test files</h3>' + (directTests.length ? '<ul class="detail-list">' + directTests.map(function (testPath) { return '<li class="mono">' + esc(testPath) + '</li>'; }).join("") + '</ul>' : '<p class="muted small">No test file was linked by relative import resolution or filename matching. This does not rule out indirect testing.</p>');
    detail.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderGaps() {
    var gaps = DATA.gaps;
    function list(items, render, empty) {
      if (!items || items.length === 0) return '<p class="muted small">' + esc(empty) + '</p>';
      return '<ul class="gap-list">' + items.slice(0, 10).map(function (item) { return "<li>" + render(item) + "</li>"; }).join("") + "</ul>" +
        (items.length > 10 ? '<p class="muted small">...and ' + n(items.length - 10) + ' more. Use JSON/CSV for the full list.</p>' : "");
    }
    var cards = [
      ["No matching test file", gaps.productionFilesWithoutMatchingTest.length, list(gaps.productionFilesWithoutMatchingTest, function (path) { return '<span class="mono">' + esc(path) + '</span>'; }, "No production files without a matching test name."), "Coverage may still show indirect coverage."],
      ["Zero line coverage", gaps.filesWithZeroLineCoverage.length, list(gaps.filesWithZeroLineCoverage, function (file) { return '<span class="mono">' + esc(file.path) + '</span> (' + esc(file.workspace) + ")"; }, "No file with measured 0% line coverage."), "Only files present in a coverage report."],
      ["Low line coverage", gaps.lowCoverageFiles.length, list(gaps.lowCoverageFiles, function (file) { return '<span class="mono">' + esc(file.path) + '</span> - ' + pct(file.linePercentage); }, "No files below the configured threshold."), "Threshold: " + pct(DATA.lowCoverageThreshold) + " line coverage."],
      ["Workspaces without coverage", gaps.workspacesWithoutCoverage.length, list(gaps.workspacesWithoutCoverage, function (name) { return '<span class="mono">' + esc(name) + '</span>'; }, "Every workspace with production code has coverage data."), "Missing data, not zero coverage."],
      ["Workspaces without tests", gaps.workspacesWithoutTests.length, list(gaps.workspacesWithoutTests, function (name) { return '<span class="mono">' + esc(name) + '</span>'; }, "Every workspace with production code declares tests."), "No test script and no test files."]
    ];
    $("gap-cards").innerHTML = cards.map(function (card) {
      return '<article class="panel"><h3>' + esc(card[0]) + ' <span class="badge">' + n(card[1]) + '</span></h3><p class="muted small">' + esc(card[3]) + '</p>' + card[2] + '</article>';
    }).join("");
  }

  function renderTrends() {
    var snapshots = DATA.history && DATA.history.snapshots ? DATA.history.snapshots : [];
    if (snapshots.length < 2) {
      $("trends-body").innerHTML = '<div class="empty"><strong>No trend claimed.</strong><br />This report contains a single snapshot. Historical comparisons need at least two generated reports.</div>';
      return;
    }
    var latest = snapshots[snapshots.length - 1];
    var previous = snapshots[snapshots.length - 2];
    function delta(key, suffix) {
      var a = previous[key];
      var b = latest[key];
      if (a === null || b === null) return "n/a";
      var diff = b - a;
      return (diff >= 0 ? "+" : "") + diff.toFixed(1) + (suffix || "");
    }
    $("trends-body").innerHTML = '<div class="panel"><h3>Latest snapshot vs previous</h3><div class="detail-grid">' +
      '<div class="detail-item"><div class="k">Production LOC</div><div class="v">' + delta("productionCodeLoc") + '</div></div>' +
      '<div class="detail-item"><div class="k">Test LOC</div><div class="v">' + delta("testCodeLoc") + '</div></div>' +
      '<div class="detail-item"><div class="k">Test/code</div><div class="v">' + delta("testToProductionCodeRatio", " pp") + '</div></div>' +
      '<div class="detail-item"><div class="k">Line coverage</div><div class="v">' + delta("lineCoverage", " pp") + '</div></div>' +
      '<div class="detail-item"><div class="k">Branch coverage</div><div class="v">' + delta("branchCoverage", " pp") + '</div></div>' +
      '</div></div>';
  }

  function wireSorting() {
    var buttons = document.querySelectorAll("th [data-table]");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        var button = event.currentTarget;
        var table = button.getAttribute("data-table");
        var key = button.getAttribute("data-key");
        var state = table === "workspace" ? workspaceState : fileState;
        if (state.key === key) state.dir = state.dir === "asc" ? "desc" : "asc";
        else { state.key = key; state.dir = key === "path" || key === "name" || key === "workspace" || key === "kind" ? "asc" : "desc"; }
        if (table === "workspace") renderWorkspaces(); else renderFiles();
      });
    }
  }

  function wireFilters() {
    $("workspace-search").addEventListener("input", function (event) { workspaceState.query = event.target.value; renderWorkspaces(); });
    $("workspace-kind").addEventListener("change", function (event) { workspaceState.kind = event.target.value; renderWorkspaces(); });
    $("workspace-rows").addEventListener("click", function (event) {
      var row = event.target.closest("tr[data-workspace]");
      if (row) showWorkspace(row.getAttribute("data-workspace"));
    });
    $("workspace-rows").addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " ") return;
      var row = event.target.closest("tr[data-workspace]");
      if (!row) return;
      event.preventDefault();
      showWorkspace(row.getAttribute("data-workspace"));
    });
    $("file-search").addEventListener("input", function (event) { fileState.query = event.target.value; renderFiles(); });
    $("file-workspace").addEventListener("change", function (event) { fileState.workspace = event.target.value; renderFiles(); });
    $("file-coverage").addEventListener("change", function (event) { fileState.coverage = event.target.value; renderFiles(); });
    $("file-evidence").addEventListener("change", function (event) { fileState.evidence = event.target.value; renderFiles(); });
    $("file-rows").addEventListener("click", function (event) {
      var button = event.target.closest("button[data-file]");
      if (button) showFile(button.getAttribute("data-file"));
    });
  }

  function wireTheme() {
    var stored = null;
    try { stored = localStorage.getItem("hosanna-metrics-theme"); } catch (error) { stored = null; }
    var theme = stored || (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", theme);
    $("theme-toggle").addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("hosanna-metrics-theme", next); } catch (error) { /* local file storage can be unavailable */ }
    });
  }

  function populateWorkspaceFilter() {
    var select = $("file-workspace");
    var names = DATA.workspaces.map(function (workspace) { return workspace.name; }).sort();
    names.forEach(function (name) {
      var option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    });
  }

  renderOverview();
  renderCoverageChart("chart-lines", "lines");
  renderCoverageChart("chart-functions", "functions");
  renderCoverageChart("chart-branches", "branches");
  renderLocChart();
  renderReportInventory();
  renderWorkspaces();
  renderFiles();
  renderGaps();
  renderTrends();
  populateWorkspaceFilter();
  wireSorting();
  wireFilters();
  wireTheme();
})();
</script>
</body>
</html>
`;
}

function safeJson(report: MetricsReport): string {
  return JSON.stringify(report)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC");
}
