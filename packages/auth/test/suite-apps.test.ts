/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getSuiteAppBrandTokens } from "../src/suite/accent.js";
import { getSuiteAppUrl, listSuiteApps, SUITE_APP_REGISTRY } from "../src/suite/apps.js";

const env = {
  authOrigin: "https://auth.hosanna.live",
  studioUrl: "https://studio.hosanna.live/",
  planningUrl: "https://planning.hosanna.live/",
  organizationSlug: "grace",
};

describe("listSuiteApps", () => {
  it("returns apps sorted by sortOrder with Account, Music, and Planning live", () => {
    const apps = listSuiteApps(env);
    assert.ok(apps.length >= 6);
    const orders = apps.map((a) => a.sortOrder);
    assert.deepEqual(
      orders,
      [...orders].sort((a, b) => a - b),
    );

    const auth = apps.find((a) => a.id === "auth");
    const music = apps.find((a) => a.id === "music");
    const planning = apps.find((a) => a.id === "planning");

    assert.equal(auth?.status, "live");
    assert.equal(auth?.accessible, true);
    assert.equal(auth?.homeUrl, "https://auth.hosanna.live/account");

    assert.equal(music?.status, "live");
    assert.equal(music?.accessible, true);
    assert.equal(music?.homeUrl, "https://studio.hosanna.live/grace");

    assert.equal(planning?.status, "live");
    assert.equal(planning?.accessible, true);
    assert.equal(planning?.homeUrl, "https://planning.hosanna.live");
  });

  it("resolves logos against each app's logoHost origin", () => {
    const apps = listSuiteApps(env);
    const auth = apps.find((a) => a.id === "auth");
    const music = apps.find((a) => a.id === "music");
    const _planning = apps.find((a) => a.id === "planning");
    assert.equal(auth?.logoUrl, "https://auth.hosanna.live/favicon.png");
    assert.equal(auth?.accent, "#0F766E");
    assert.equal(music?.logoUrl, "https://studio.hosanna.live/favicon.png");
    assert.equal(music?.accent, "#0369a1");
  });

  it("exposes i18n keys for catalog labels", () => {
    const music = listSuiteApps(env).find((a) => a.id === "music");
    assert.equal(music?.nameKey, "suite.apps.music.name");
    assert.equal(music?.descriptionKey, "suite.apps.music.description");
  });

  it("omits studio slug when none is provided", () => {
    const music = listSuiteApps({
      authOrigin: "https://auth.hosanna.live",
      studioUrl: "https://studio.hosanna.live",
    }).find((a) => a.id === "music");
    assert.equal(music?.homeUrl, "https://studio.hosanna.live");
  });

  it("exposes demo entries only for apps that ship a demo workspace", () => {
    const apps = listSuiteApps(env);
    assert.equal(
      apps.find((a) => a.id === "music")?.demoUrl,
      "https://studio.hosanna.live/demo?keep=1",
    );
    assert.equal(
      apps.find((a) => a.id === "planning")?.demoUrl,
      "https://planning.hosanna.live/demo?keep=1",
    );
    assert.equal(apps.find((a) => a.id === "auth")?.demoUrl, null);
    assert.equal(apps.find((a) => a.id === "presenter")?.demoUrl, null);
  });

  it("has no planning demo entry when the planning origin is unset", () => {
    const planning = listSuiteApps({
      authOrigin: "https://auth.hosanna.live",
      studioUrl: "https://studio.hosanna.live",
    }).find((a) => a.id === "planning");
    assert.equal(planning?.demoUrl, null);
  });
});

describe("getSuiteAppUrl", () => {
  it("returns account, music, and planning URLs", () => {
    assert.equal(getSuiteAppUrl("auth", env), "https://auth.hosanna.live/account");
    assert.equal(getSuiteAppUrl("music", env), "https://studio.hosanna.live/grace");
    assert.equal(getSuiteAppUrl("planning", env), "https://planning.hosanna.live");
  });
});

describe("SUITE_APP_REGISTRY", () => {
  it("covers the suite product ids used on home", () => {
    const ids = new Set(SUITE_APP_REGISTRY.map((a) => a.id));
    for (const id of ["auth", "music", "planning", "presenter", "community", "finance"]) {
      assert.ok(ids.has(id as (typeof SUITE_APP_REGISTRY)[number]["id"]));
    }
  });

  it("uses a clear green-teal dark accent for Planning", () => {
    const tokens = getSuiteAppBrandTokens("planning");
    assert.equal(tokens.accentOnDark, "#25836b");
    assert.equal(tokens.accentOnDarkPressed, "#1c705c");
    assert.equal(tokens.accentOnDarkSoft, "#102a24");
    assert.equal(tokens.onDarkText, "#ffffff");
  });
});
