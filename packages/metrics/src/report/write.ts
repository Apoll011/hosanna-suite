// SPDX-License-Identifier: AGPL-3.0-only
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";

import type { MetricsReport, ReportFormat } from "../types.js";
import { renderCsv } from "./csv.js";
import { renderAgentJson } from "./agent.js";
import { renderHtml } from "./html.js";
import { renderJson } from "./json.js";
import { renderTerminal } from "./terminal.js";

export function renderReport(
  report: MetricsReport,
  format: ReportFormat,
  options: { color?: boolean; width?: number } = {},
): string {
  switch (format) {
    case "html":
      return renderHtml(report);
    case "json":
      return renderJson(report);
    case "agent":
      return renderAgentJson(report);
    case "csv":
      return renderCsv(report);
    default:
      return renderTerminal(report, options);
  }
}

export function resolveOutputPath(options: {
  root: string;
  cwd: string;
  format: ReportFormat;
  output?: string | null;
  defaultDir: string;
}): string | null {
  const format = options.format;
  if (
    !options.output &&
    (format === "terminal" || format === "json" || format === "agent" || format === "csv")
  ) {
    return null;
  }

  if (format === "html") {
    if (!options.output) return join(options.root, options.defaultDir, "index.html");
    const target = resolve(options.cwd, options.output);
    if (isHtmlFile(target) || (existsSync(target) && !isDirectory(target))) return target;
    return join(target, "index.html");
  }

  const defaultName =
    format === "agent" ? "metrics-agent.json" : format === "json" ? "metrics.json" : "metrics.csv";
  if (!options.output) return join(options.root, options.defaultDir, defaultName);
  const target = resolve(options.cwd, options.output);
  if (existsSync(target) && isDirectory(target)) return join(target, defaultName);
  if (extname(target) === "") return join(target, defaultName);
  return target;
}

export function writeReportFile(path: string, content: string): void {
  const directory = resolve(path, "..");
  mkdirSync(directory, { recursive: true });
  writeFileSync(path, content, "utf8");
}

function isHtmlFile(path: string): boolean {
  const extension = extname(path).toLowerCase();
  return extension === ".html" || extension === ".htm";
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}
