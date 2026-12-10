// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { transposeChordProSource } from "../../../src/mcp/lib/transposeSource.js";

describe("transposeChordProSource", () => {
  it("transposes chords and key directives by semitones", () => {
    const result = transposeChordProSource("{key: G}\n[G]Hello [C]world", 2);
    assert.deepEqual(result, {
      content: "{key: A}\n[A]Hello [D]world",
      semitones: 2,
      direction: "up",
      fromKey: "G",
      toKey: "A",
    });
  });

  it("targets an explicit key and forces its spelling", () => {
    const result = transposeChordProSource("{key: G}\n[G]Hello [C]world", { toKey: "Bb" });
    assert.equal(result.semitones, 3);
    assert.equal(result.direction, "up");
    assert.equal(result.fromKey, "G");
    assert.equal(result.toKey, "Bb");
    assert.equal(result.content, "{key: Bb}\n[Bb]Hello [Eb]world");
  });

  it("works without a key directive", () => {
    const transposed = transposeChordProSource("[G]No key", 2);
    assert.equal(transposed.content, "[A]No key");
    assert.equal(transposed.fromKey, null);
    assert.equal(transposed.toKey, null);

    const noFrom = transposeChordProSource("[G]No key", { toKey: "D" });
    assert.equal(noFrom.content, "[G]No key");
    assert.equal(noFrom.semitones, 0);
    assert.equal(noFrom.direction, "none");
    assert.equal(noFrom.toKey, "D");
  });

  it("reads original_key when no key is declared", () => {
    const result = transposeChordProSource("{original_key: G}\n[G]x", { toKey: "A" });
    assert.equal(result.content, "{original_key: A}\n[A]x");
    assert.equal(result.fromKey, "G");
  });

  it("keeps the caller's sign for negative semitone shifts", () => {
    const result = transposeChordProSource("{key: G}\n[G]x", -2);
    assert.equal(result.semitones, -2);
    assert.equal(result.direction, "down");
    assert.equal(result.toKey, "F");
    assert.equal(result.content, "{key: F}\n[F]x");
  });

  it("supports the k alias and minor keys", () => {
    const result = transposeChordProSource("{k: Am}\n[Am]x", 1);
    assert.equal(result.fromKey, "Am");
    assert.equal(result.toKey, "Bbm");
    assert.equal(result.content, "{k: Bbm}\n[Bbm]x");
  });

  it("rewrites every key directive occurrence", () => {
    const result = transposeChordProSource("{key: G}\n{key: G}\n[G]x", 2);
    assert.equal(result.content, "{key: A}\n{key: A}\n[A]x");
  });

  it("handles the {semitones} option object and zero shifts", () => {
    const result = transposeChordProSource("{key: G}", { semitones: 5 });
    assert.equal(result.content, "{key: C}");
    assert.equal(result.semitones, 5);

    const zero = transposeChordProSource("{key: G}\n[G]x", 0);
    assert.equal(zero.content, "{key: G}\n[G]x");
    assert.equal(zero.direction, "none");
    assert.equal(zero.toKey, "G");
  });

  it("leaves unparsable content untouched", () => {
    const result = transposeChordProSource("[H]x {key: G}", 2);
    assert.equal(result.semitones, 2);
    assert.match(result.content, /^\[/);
    assert.match(result.content, /\{key: A\}/);
  });
});
