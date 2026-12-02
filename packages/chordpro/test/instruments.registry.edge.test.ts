// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  guitarInstrument,
  InstrumentRegistry,
  instrumentRegistry,
  pianoInstrument,
  ukuleleInstrument,
  type InstrumentProfile,
} from "../src/instruments";

function createProfile(id: string, displayName: string): InstrumentProfile {
  return {
    id,
    displayName,
    category: "other",
    getFingering: () => null,
    renderDiagram: () => null,
  };
}

describe("InstrumentRegistry edge cases", () => {
  it("replaces an existing profile when the id is registered again", () => {
    const registry = new InstrumentRegistry();
    registry.register(createProfile("custom", "First"));
    registry.register(createProfile("custom", "Second"));

    assert.equal(registry.has("custom"), true);
    assert.equal(registry.get("custom")?.displayName, "Second");
    assert.equal(registry.list().length, 1);
  });

  it("returns profiles in insertion order", () => {
    const registry = new InstrumentRegistry();
    registry.register(createProfile("a", "A"));
    registry.register(createProfile("b", "B"));
    registry.register(createProfile("c", "C"));
    assert.deepEqual(
      registry.list().map((profile) => profile.id),
      ["a", "b", "c"],
    );
  });

  it("allows unregistering missing ids without throwing", () => {
    const registry = new InstrumentRegistry();
    assert.doesNotThrow(() => registry.unregister("missing"));
    assert.equal(registry.has("missing"), false);
  });

  it("returns undefined for unknown lookups", () => {
    const registry = new InstrumentRegistry();
    assert.equal(registry.get("missing"), undefined);
    assert.equal(registry.has("missing"), false);
    assert.deepEqual(registry.list(), []);
  });

  it("keeps separate registries independent", () => {
    const first = new InstrumentRegistry();
    const second = new InstrumentRegistry();
    first.register(createProfile("shared", "First"));
    assert.equal(second.has("shared"), false);

    second.register(createProfile("shared", "Second"));
    assert.equal(first.get("shared")?.displayName, "First");
    assert.equal(second.get("shared")?.displayName, "Second");
  });

  it("does not expose internal state through the list snapshot", () => {
    const registry = new InstrumentRegistry();
    registry.register(createProfile("a", "A"));
    const snapshot = registry.list();
    snapshot.pop();
    assert.equal(registry.list().length, 1);
  });
});

describe("built-in instrument registry", () => {
  it("contains guitar, piano, and ukulele with stable ids", () => {
    assert.equal(instrumentRegistry.get("guitar"), guitarInstrument);
    assert.equal(instrumentRegistry.get("piano"), pianoInstrument);
    assert.equal(instrumentRegistry.get("ukulele"), ukuleleInstrument);
    assert.deepEqual(
      instrumentRegistry
        .list()
        .map((profile) => profile.id)
        .sort(),
      ["guitar", "piano", "ukulele"],
    );
  });

  it("exposes categories and capo support", () => {
    assert.equal(instrumentRegistry.get("guitar")?.category, "string");
    assert.equal(instrumentRegistry.get("guitar")?.supportsCapo, true);
    assert.equal(instrumentRegistry.get("piano")?.category, "keyboard");
    assert.equal(instrumentRegistry.get("piano")?.supportsCapo, false);
    assert.equal(instrumentRegistry.get("ukulele")?.category, "string");
    assert.equal(instrumentRegistry.get("ukulele")?.supportsCapo, true);
  });

  it("resolves a chord consistently across built-in instruments", () => {
    for (const instrument of [guitarInstrument, pianoInstrument, ukuleleInstrument]) {
      const fingering = instrument.getFingering("C");
      assert.ok(fingering, instrument.id);
      assert.equal(fingering.chord, "C");
      assert.equal(fingering.qualityId, "major");
      assert.equal(instrument.getFingering("NotAChord"), null);
    }
  });

  it("provides a piano note sub-label and optional labels elsewhere", () => {
    const fingering = pianoInstrument.getFingering("C");
    assert.ok(fingering);
    assert.equal(pianoInstrument.getSubLabel?.(fingering.shape), "C - E - G");
    assert.equal(guitarInstrument.getSubLabel, undefined);
    assert.equal(ukuleleInstrument.getSubLabel, undefined);
  });
});
