// SPDX-License-Identifier: AGPL-3.0-only
import type { MetricsReport } from "../types.js";

export function renderJson(report: MetricsReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export function serializeReport(report: MetricsReport): string {
  return JSON.stringify(report);
}
