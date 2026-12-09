// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveSuiteAppHref } from "../src/suite/suiteAppHref.js";

describe("resolveSuiteAppHref", () => {
  it("moves Hosanna app origins to the current dev stage", () => {
    assert.equal(
      resolveSuiteAppHref("https://studio.hosanna.live/grace", "dev.planning.hosanna.live"),
      "https://dev.studio.hosanna.live/grace",
    );
    assert.equal(
      resolveSuiteAppHref("https://auth.hosanna.live/account", "dev.studio.hosanna.live"),
      "https://dev.auth.hosanna.live/account",
    );
    assert.equal(
      resolveSuiteAppHref("https://api.hosanna.live/mcp", "dev.studio.hosanna.live"),
      "https://dev-api.hosanna.live/mcp",
    );
  });

  it("leaves production, dev, and external targets alone", () => {
    const prod = "https://studio.hosanna.live/grace";
    assert.equal(resolveSuiteAppHref(prod, "planning.hosanna.live"), prod);
    assert.equal(
      resolveSuiteAppHref("https://dev.studio.hosanna.live/grace", "dev.planning.hosanna.live"),
      "https://dev.studio.hosanna.live/grace",
    );
    assert.equal(
      resolveSuiteAppHref("https://studio.example/grace", "dev.planning.hosanna.live"),
      "https://studio.example/grace",
    );
    assert.equal(resolveSuiteAppHref(prod, "localhost"), prod);
  });

  it("does not rewrite the apex domain or relative paths", () => {
    assert.equal(
      resolveSuiteAppHref("https://hosanna.live/", "dev.planning.hosanna.live"),
      "https://hosanna.live/",
    );
    assert.equal(resolveSuiteAppHref("/home", "dev.planning.hosanna.live"), "/home");
  });
});
