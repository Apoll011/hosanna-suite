// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  hasInlineServiceNotes,
  plannedServiceWarnings,
  visibleReviewIssues,
} from "../lib/organization/reporting-view";
import type { PlannedService, ReportIssue } from "../lib/services/reporting-api";

const plannedService: PlannedService = {
  id: "service-1",
  name: "Sunday morning",
  date: "2026-12-06",
  songs: [
    { elementId: "a", songId: "song-1", title: "Song one", ccliSongNumber: "123", songFound: true },
    { elementId: "b", songId: "song-2", title: "Song two", ccliSongNumber: null, songFound: true },
    { elementId: "c", songId: null, title: "Song three", ccliSongNumber: null, songFound: false },
  ],
  confirmedCategories: [],
  confirmable: true,
};

describe("reporting view", () => {
  it("keeps global review notes and removes notes already shown on a setlist", () => {
    const issues: ReportIssue[] = [
      {
        code: "missing_ccli_number",
        severity: "warning",
        message: "Service has songs without CCLI numbers.",
        serviceId: "service-1",
      },
      {
        code: "unconfirmed_service",
        severity: "warning",
        message: "Service has no confirmed usage.",
        serviceId: "service-1",
      },
      {
        code: "missing_ccli_number",
        severity: "warning",
        message: "Confirmed row has no CCLI number.",
        title: "Song one",
      },
      {
        code: "draft_service",
        severity: "info",
        message: "Draft service was not counted.",
        serviceId: "service-2",
      },
    ];

    assert.deepEqual(
      visibleReviewIssues(issues, [plannedService]).map((issue) => issue.message),
      ["Confirmed row has no CCLI number.", "Draft service was not counted."],
    );
    assert.equal(hasInlineServiceNotes(issues, [plannedService]), true);
  });

  it("reports no inline notes when only global issues exist", () => {
    const issues: ReportIssue[] = [
      { code: "no_usage_records", severity: "info", message: "No usage records." },
    ];

    assert.deepEqual(visibleReviewIssues(issues, [plannedService]), issues);
    assert.equal(hasInlineServiceNotes(issues, [plannedService]), false);
  });

  it("counts missing and unavailable setlist songs", () => {
    assert.deepEqual(plannedServiceWarnings(plannedService), {
      missingCcli: 2,
      unavailable: 1,
      isConfirmed: false,
    });
  });
});
