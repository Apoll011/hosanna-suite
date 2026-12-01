// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { localeToLanguage, resolveLanguage } from "../src/resolve";
import { deepMerge } from "../src/merge";
import { interpolate, lookup, resolveString } from "../src/translate";
import { sharedMessages } from "../src/messages";
import { sharedEn } from "../src/messages/en";
import { sharedEs } from "../src/messages/es";
import { sharedPt } from "../src/messages/pt";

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

describe("shared message catalog integrity", () => {
  function flatten(value: unknown, path = "", output = new Map<string, string>()): Map<string, string> {
    if (typeof value === "string") {
      output.set(path, value);
      return output;
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) {
        flatten(child, path ? `${path}.${key}` : key, output);
      }
    }
    return output;
  }

  it("keeps every localized message non-empty and free of leaked undefined values", () => {
    const dictionaries = { pt: sharedPt, en: sharedEn, es: sharedEs };
    for (const [language, dictionary] of Object.entries(dictionaries)) {
      const entries = flatten(dictionary);
      assert.ok(entries.size > 100, `${language} catalog should remain comprehensive`);
      for (const [key, message] of entries) {
        assert.ok(message.trim().length > 0, `${language}.${key} is empty`);
        assert.equal(message.includes("undefined"), false, `${language}.${key}`);
      }
    }
    assert.deepEqual(flatten(sharedPt), flatten(sharedMessages.pt));
    assert.deepEqual(flatten(sharedEn), flatten(sharedMessages.en));
    assert.deepEqual(flatten(sharedEs), flatten(sharedMessages.es));
  });

  it("uses the same interpolation variables for matching message keys in every language", () => {
    const entries = Object.entries(sharedMessages).map(([language, dictionary]) => ({
      language,
      messages: flatten(dictionary),
    }));
    const baseline = entries[0]!;
    for (const [key, baselineText] of baseline.messages) {
      const expected = [...baselineText.matchAll(/\{(\w+)\}/g)]
        .map((match) => match[1]!)
        .sort();
      for (const locale of entries.slice(1)) {
        const translated = locale.messages.get(key);
        assert.notEqual(translated, undefined, `${locale.language}.${key} is missing`);
        const actual = [...translated!.matchAll(/\{(\w+)\}/g)]
          .map((match) => match[1]!)
          .sort();
        assert.deepEqual(actual, expected, `${locale.language}.${key}`);
      }
    }
  });
});
