// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  DEMO_ORG_SLUG,
  DEMO_SEEDED_KEY,
  DEMO_SESSION_KEY,
  disableDemoMode,
  enableDemoMode,
  isDemoMode,
  isDemoSeeded,
  markDemoSeeded,
} from "../../src/demo/flags.js";

const originalSessionStorage = globalThis.sessionStorage;

afterEach(() => {
  globalThis.sessionStorage = originalSessionStorage;
});

describe("session-scoped demo flags", () => {
  it("uses stable reserved keys and defaults to non-demo/unseeded", () => {
    const values = new Map<string, string>();
    globalThis.sessionStorage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    } as unknown as Storage;
    assert.equal(DEMO_SESSION_KEY, "isDemo");
    assert.equal(DEMO_SEEDED_KEY, "demo_seeded");
    assert.equal(DEMO_ORG_SLUG, "hosanna-demo");
    assert.equal(isDemoMode(), false);
    assert.equal(isDemoSeeded(), false);
  });

  it("enables, marks seeded, and clears both flags", () => {
    const values = new Map<string, string>();
    globalThis.sessionStorage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    } as unknown as Storage;
    enableDemoMode();
    markDemoSeeded();
    assert.equal(isDemoMode(), true);
    assert.equal(isDemoSeeded(), true);
    disableDemoMode();
    assert.equal(isDemoMode(), false);
    assert.equal(isDemoSeeded(), false);
    assert.equal(values.size, 0);
  });

  it("fails closed when sessionStorage reads are blocked and swallows writes/removals", () => {
    globalThis.sessionStorage = {
      getItem() {
        throw new Error("storage blocked");
      },
      setItem() {
        throw new Error("storage blocked");
      },
      removeItem() {
        throw new Error("storage blocked");
      },
    } as unknown as Storage;
    assert.equal(isDemoMode(), false);
    assert.equal(isDemoSeeded(), false);
    assert.doesNotThrow(enableDemoMode);
    assert.doesNotThrow(markDemoSeeded);
    assert.doesNotThrow(disableDemoMode);
  });
});
