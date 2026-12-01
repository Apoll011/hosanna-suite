// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  navigateAfterOrgReady,
  navigateToRedirectTarget,
  redirectAfterSuccessfulAuth,
} from "../lib/auth/redirect.js";

const originalWindow = globalThis.window;
const originalStorage = globalThis.localStorage;

afterEach(() => {
  globalThis.window = originalWindow;
  globalThis.localStorage = originalStorage;
});

function installBrowser(origin = "https://auth.hosanna.live") {
  const assigned: string[] = [];
  const stored = new Map<string, string>();
  globalThis.window = {
    location: {
      origin,
      assign: (url: string) => assigned.push(url),
    },
  } as unknown as Window & typeof globalThis;
  globalThis.localStorage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => {
      stored.set(key, value);
    },
    removeItem: (key: string) => stored.delete(key),
  } as unknown as Storage;
  return { assigned, stored };
}

describe("redirect navigation actions", () => {
  it("assigns relative and absolute safe destinations", () => {
    const browser = installBrowser();
    navigateToRedirectTarget("/account");
    navigateToRedirectTarget("https://studio.hosanna.live/grace");
    assert.deepEqual(browser.assigned, [
      "/account",
      "https://studio.hosanna.live/grace",
    ]);
  });

  it("stores the active organization before navigating after setup", () => {
    const browser = installBrowser();
    navigateAfterOrgReady(
      "grace",
      new URLSearchParams("returnUrl=https%3A%2F%2Fstudio.hosanna.live%2F"),
    );
    assert.equal(browser.stored.get("active_org_slug"), "grace");
    assert.deepEqual(browser.assigned, ["https://studio.hosanna.live/grace"]);
  });

  it("honors explicit successful-auth redirects without querying organizations", async () => {
    const browser = installBrowser();
    let listCalls = 0;
    const client = {
      organization: {
        list: async () => {
          listCalls += 1;
          return { data: [], error: null };
        },
        setActive: async () => ({ data: null, error: null }),
      },
    };

    await redirectAfterSuccessfulAuth(new URLSearchParams("redirect=%2Faccount"), client);

    assert.deepEqual(browser.assigned, ["/account"]);
    assert.equal(listCalls, 0);
  });

  it("uses a stored organization when it still exists and continues if activation fails", async () => {
    const browser = installBrowser();
    browser.stored.set("active_org_slug", "second");
    let activeSlug: string | undefined;
    const client = {
      organization: {
        list: async () => ({ data: [{ slug: "first" }, { slug: "second" }], error: null }),
        setActive: async ({ organizationSlug }: { organizationSlug: string }) => {
          activeSlug = organizationSlug;
          throw new Error("activation failed");
        },
      },
    };
    await redirectAfterSuccessfulAuth(undefined, client);
    assert.deepEqual(browser.assigned, ["/home"]);
    assert.equal(browser.stored.get("active_org_slug"), "second");
    assert.equal(activeSlug, "second");
  });

  it("chooses the first usable organization when the stored slug is stale", async () => {
    const browser = installBrowser();
    browser.stored.set("active_org_slug", "deleted-org");
    const client = {
      organization: {
        list: async () => ({
          data: [{ slug: "" }, { slug: "first" }, { slug: "second" }],
          error: null,
        }),
        setActive: async () => ({ data: null, error: null }),
      },
    };
    await redirectAfterSuccessfulAuth(undefined, client);
    assert.deepEqual(browser.assigned, ["/home"]);
    assert.equal(browser.stored.get("active_org_slug"), "first");
  });

  it("falls through to onboarding when organizations cannot be loaded or do not exist", async () => {
    const browser = installBrowser();
    const client = {
      organization: {
        list: async () => {
          throw new Error("offline");
        },
        setActive: async () => ({ data: null, error: null }),
      },
    };
    await redirectAfterSuccessfulAuth(undefined, client);
    assert.deepEqual(browser.assigned, ["/onboarding"]);
  });

  it("falls back to onboarding when the organization list is empty", async () => {
    const browser = installBrowser();
    const client = {
      organization: {
        list: async () => ({ data: [], error: null }),
        setActive: async () => ({ data: null, error: null }),
      },
    };
    await redirectAfterSuccessfulAuth(undefined, client);
    assert.deepEqual(browser.assigned, ["/onboarding"]);
  });
});
