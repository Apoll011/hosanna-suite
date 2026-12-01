/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  ALL_ACTS,
  ACT_MS,
  CALM_ACTS,
  POKE_REACTIONS,
  isPokeable,
  isResting,
  prefersReducedMotion,
  rand,
} from "../src/mascot/constants.ts";
import type { LogosMood } from "../src/types/index.ts";

const MOODS: LogosMood[] = [
  "idle",
  "thinking",
  "working",
  "listening",
  "singing",
  "happy",
  "excited",
  "celebrating",
  "sleeping",
  "helping",
  "oops",
  "surprised",
  "love",
  "wink",
  "dizzy",
  "giggle",
  "shy",
  "grumpy",
  "cool",
  "dance",
];

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
});

describe("mascot constants", () => {
  it("keeps acts and durations in sync", () => {
    assert.deepEqual(ALL_ACTS, Object.keys(ACT_MS));
    assert.equal(new Set(ALL_ACTS).size, ALL_ACTS.length);
    for (const act of ALL_ACTS) assert.ok(ACT_MS[act] > 0, act);
  });

  it("only lists calm acts that exist", () => {
    for (const act of CALM_ACTS) assert.ok(ALL_ACTS.includes(act), act);
  });

  it("has unique positive poke reactions", () => {
    assert.ok(POKE_REACTIONS.length > 0);
    assert.equal(new Set(POKE_REACTIONS.map((r) => r.mood)).size, POKE_REACTIONS.length);
    for (const reaction of POKE_REACTIONS) assert.ok(reaction.ms > 0, reaction.mood);
  });
});

describe("isResting and isPokeable", () => {
  it("treats idle and helping as resting", () => {
    assert.deepEqual(
      MOODS.filter(isResting),
      ["idle", "helping"],
    );
  });

  it("allows pokes only on resting, happy or sleeping moods", () => {
    assert.deepEqual(
      MOODS.filter(isPokeable),
      ["idle", "happy", "sleeping", "helping"],
    );
    for (const mood of ["thinking", "working", "oops", "celebrating"] as LogosMood[]) {
      assert.equal(isPokeable(mood), false, mood);
    }
  });
});

describe("prefersReducedMotion", () => {
  it("is false without a window", () => {
    assert.equal(prefersReducedMotion(), false);
  });

  it("reads the media query result when available", () => {
    Object.defineProperty(globalThis, "window", {
      value: { matchMedia: () => ({ matches: true }) },
      writable: true,
      configurable: true,
    });
    assert.equal(prefersReducedMotion(), true);

    Object.defineProperty(globalThis, "window", {
      value: { matchMedia: () => ({ matches: false }) },
      writable: true,
      configurable: true,
    });
    assert.equal(prefersReducedMotion(), false);
  });

  it("tolerates a window without matchMedia", () => {
    Object.defineProperty(globalThis, "window", {
      value: {},
      writable: true,
      configurable: true,
    });
    assert.equal(prefersReducedMotion(), false);
  });
});

describe("rand", () => {
  it("stays within the half-open range", () => {
    const original = Math.random;
    try {
      Math.random = () => 0;
      assert.equal(rand(2, 10), 2);
      Math.random = () => 0.5;
      assert.equal(rand(2, 10), 6);
      Math.random = () => 0.999_999;
      const value = rand(2, 10);
      assert.ok(value >= 2 && value < 10);
    } finally {
      Math.random = original;
    }
  });

  it("handles an inverted range without throwing", () => {
    const original = Math.random;
    try {
      Math.random = () => 0.5;
      assert.equal(rand(10, 2), 6);
    } finally {
      Math.random = original;
    }
  });
});
