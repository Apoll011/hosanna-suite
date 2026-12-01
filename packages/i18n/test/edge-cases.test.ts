// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { localeToLanguage, resolveLanguage } from "../src/resolve";
import { deepMerge } from "../src/merge";
import { interpolate, lookup, resolveString } from "../src/translate";

describe("locale edge cases", () => {
  it("accepts mixed-case and underscore locale tags", () => {
    assert.equal(localeToLanguage("PT_br"), "pt");
    assert.equal(localeToLanguage("eS-419"), "es");
    assert.equal(localeToLanguage("EN"), "en");
  });

  it("rejects blank, whitespace-padded, and unsupported locale tags", () => {
    for (const locale of ["", " ", " pt-BR", "fr-FR", "zh-Hans", "-pt", "_en"]) {
      assert.equal(localeToLanguage(locale), null, locale);
    }
  });

  it("skips unsupported browser locales until it finds a supported one", () => {
    assert.equal(resolveLanguage("auto", null, ["fr-FR", "es-MX", "en-US"]), "es");
    assert.equal(resolveLanguage(undefined, null, "de-DE"), "pt");
    assert.equal(resolveLanguage("en", "pt-BR", ["es"]), "en");
  });
});

describe("translation path and interpolation edge cases", () => {
  it("handles empty paths and empty path segments literally", () => {
    const dictionary = { "": "empty-key", nested: { "": "empty-child" } };
    assert.equal(lookup(dictionary, ""), "empty-key");
    assert.equal(lookup(dictionary, "nested."), "empty-child");
    assert.equal(lookup(dictionary, ".nested"), undefined);
  });

  it("does not treat inherited properties as dictionary entries", () => {
    const dictionary = Object.create({ inherited: "not a message" }) as Record<string, unknown>;
    dictionary.local = "message";
    assert.equal(lookup(dictionary, "local"), "message");
    assert.equal(lookup(dictionary, "inherited"), undefined);
    assert.equal(resolveString(dictionary, "toString"), undefined);
  });

  it("leaves invalid and unknown placeholders untouched", () => {
    assert.equal(interpolate("{known} {unknown} {with-dash} {1}", { known: "ok", "1": 2 }), "ok {unknown} {with-dash} 2");
    assert.equal(interpolate("{x} {x}", { x: 0 }), "0 0");
    assert.equal(interpolate("{x}", { x: Number.NaN }), "NaN");
  });

  it("does not reinterpret replacement metacharacters", () => {
    assert.equal(interpolate("{value}", { value: "$&/$`/$'" }), "$&/$`/$'");
    assert.equal(resolveString({ message: "{x}" }, "message", { x: "🎵" }), "🎵");
  });
});

describe("deepMerge edge cases", () => {
  it("replaces arrays and scalar/object conflicts with the later value", () => {
    const result = deepMerge(
      {
        values: [1, 2],
        settings: { nested: { before: true }, replace: { old: true } },
        value: "text",
      },
      {
        values: [3],
        settings: { nested: { after: true }, replace: null },
        value: { now: true },
      },
    );
    assert.deepEqual(result, {
      values: [3],
      settings: { nested: { before: true, after: true }, replace: null },
      value: { now: true },
    });
  });

  it("returns independent nested objects when dictionaries are merged", () => {
    const source = { nested: { value: 1 }, list: [1] };
    const result = deepMerge(source, { nested: { next: 2 } });
    assert.deepEqual(result, { nested: { value: 1, next: 2 }, list: [1] });
    result.nested.value = 9;
    assert.deepEqual(source, { nested: { value: 1 }, list: [1] });
    assert.deepEqual(deepMerge({}), {});
  });
});
