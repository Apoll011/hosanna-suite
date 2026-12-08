// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isAppSwitcherOpenable,
  resolveAppSwitcherTarget,
  type AppSwitcherApp,
} from "../src/suite/AppSwitcher.js";

function app(overrides: Partial<AppSwitcherApp> = {}): AppSwitcherApp {
  return {
    id: "music",
    name: "Music",
    shortName: "Music",
    homeUrl: "https://studio.example/org",
    demoUrl: "https://studio.example/demo?keep=1",
    status: "live",
    accessible: true,
    ...overrides,
  };
}

describe("AppSwitcher target resolution", () => {
  it("uses homeUrl outside demo mode and demoUrl inside it", () => {
    const music = app();
    assert.equal(resolveAppSwitcherTarget(music, false), "https://studio.example/org");
    assert.equal(resolveAppSwitcherTarget(music, true), "https://studio.example/demo?keep=1");
  });

  it("treats apps without the target URL as unavailable", () => {
    const noDemo = app({ demoUrl: null });
    assert.equal(resolveAppSwitcherTarget(noDemo, true), null);
    assert.equal(isAppSwitcherOpenable(noDemo, true), false);
    assert.equal(isAppSwitcherOpenable(noDemo, false), true);

    const noHome = app({ homeUrl: null });
    assert.equal(isAppSwitcherOpenable(noHome, false), false);
  });

  it("never opens coming-soon or inaccessible apps", () => {
    assert.equal(isAppSwitcherOpenable(app({ status: "coming_soon" }), false), false);
    assert.equal(isAppSwitcherOpenable(app({ accessible: false }), false), false);
    assert.equal(isAppSwitcherOpenable(app({ accessible: false }), true), false);
  });
});
