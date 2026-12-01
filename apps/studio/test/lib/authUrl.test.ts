// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { authAppHref, getAuthAppUrl, redirectToAuthApp } from "../../src/lib/authUrl.js";

const originalWindow = globalThis.window;

afterEach(() => {
  globalThis.window = originalWindow;
});

describe("Studio auth app URLs", () => {
  it("uses the canonical auth host by default and normalizes relative paths", () => {
    assert.equal(getAuthAppUrl(), "https://auth.hosanna.live");
    assert.equal(authAppHref("login"), "https://auth.hosanna.live/login");
    assert.equal(authAppHref("/account/settings"), "https://auth.hosanna.live/account/settings");
  });

  it("preserves current query parameters without replacing explicit route values", () => {
    globalThis.window = {
      location: { search: "?from=studio&tab=services&keep=yes" },
    } as unknown as Window & typeof globalThis;
    const url = new URL(
      authAppHref("/login?tab=account", {
        preserveSearch: true,
        returnUrl: "https://studio.hosanna.live/grace",
      }),
    );
    assert.equal(url.origin, "https://auth.hosanna.live");
    assert.equal(url.pathname, "/login");
    assert.equal(url.searchParams.get("from"), "studio");
    assert.equal(url.searchParams.get("tab"), "account");
    assert.equal(url.searchParams.get("keep"), "yes");
    assert.equal(url.searchParams.get("returnUrl"), "https://studio.hosanna.live/grace");
  });

  it("does not read window search unless preservation is requested", () => {
    globalThis.window = {
      location: { search: "?secret=private" },
    } as unknown as Window & typeof globalThis;
    assert.equal(authAppHref("/login"), "https://auth.hosanna.live/login");
  });

  it("hard navigates to the built auth URL", () => {
    const calls: string[] = [];
    globalThis.window = {
      location: {
        search: "?source=studio",
        replace: (url: string) => calls.push(url),
      },
    } as unknown as Window & typeof globalThis;
    redirectToAuthApp("/login", { preserveSearch: true });
    assert.deepEqual(calls, ["https://auth.hosanna.live/login?source=studio"]);
  });
});
