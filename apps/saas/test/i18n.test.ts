// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { DEFAULT_LANGUAGE } from "@hosanna/i18n";
import { detectUserLanguage, SUPPORTED_LANGUAGES, translations } from "../src/lib/i18n/index.js";

const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");

afterEach(() => {
  for (const [key, descriptor] of [
    ["window", previousWindow],
    ["localStorage", previousStorage],
    ["navigator", previousNavigator],
  ] as const) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

function installBrowser(options: {
  saved?: string | null;
  languages?: string[];
  language?: string;
  storageThrows?: boolean;
  navigatorThrows?: boolean;
}) {
  const storage = {
    getItem() {
      if (options.storageThrows) throw new Error("storage blocked");
      return options.saved ?? null;
    },
    setItem() {},
  };
  const navigator = options.navigatorThrows
    ? Object.defineProperty({}, "languages", {
        get: () => {
          throw new Error("navigator blocked");
        },
      })
    : {
        languages: options.languages,
        language: options.language ?? "en-US",
      };
  Object.defineProperty(globalThis, "window", { configurable: true, value: {} });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: navigator });
}

function flatten(value: unknown, path = "", result = new Map<string, unknown>()) {
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, path ? `${path}.${key}` : key, result);
    }
  } else {
    result.set(path, value);
  }
  return result;
}

describe("SaaS language catalog", () => {
  it("lists the supported languages in product selector order", () => {
    assert.deepEqual(
      SUPPORTED_LANGUAGES.map(({ code }) => code),
      ["pt", "en", "es"],
    );
    assert.equal(DEFAULT_LANGUAGE, "pt");
  });

  it("keeps every translation key and interpolation token aligned", () => {
    const reference = flatten(translations.pt);
    assert.ok(reference.size > 200);
    for (const [language, dictionary] of Object.entries(translations)) {
      const translated = flatten(dictionary);
      assert.deepEqual([...translated.keys()].sort(), [...reference.keys()].sort(), language);
      for (const [key, value] of reference) {
        assert.equal(typeof translated.get(key), "string", `${language}.${key}`);
        const tokens = (text: unknown) =>
          typeof text === "string"
            ? [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort()
            : [];
        assert.deepEqual(tokens(translated.get(key)), tokens(value), `${language}.${key}`);
      }
    }
  });
});

describe("detectUserLanguage", () => {
  it("uses the default during server rendering", () => {
    assert.equal(detectUserLanguage(), DEFAULT_LANGUAGE);
  });

  it("prefers a supported saved language over browser preferences", () => {
    installBrowser({ saved: "es-MX", languages: ["en-US"] });
    assert.equal(detectUserLanguage(), "es");
  });

  it("skips unsupported saved and browser locales", () => {
    installBrowser({ saved: "fr-FR", languages: ["zh-Hans", "pt-PT", "en-US"] });
    assert.equal(detectUserLanguage(), "pt");
  });

  it("uses navigator.language when languages is empty", () => {
    installBrowser({ languages: [], language: "es-419" });
    assert.equal(detectUserLanguage(), "es");
  });

  it("falls back when storage and navigator access are blocked", () => {
    installBrowser({ storageThrows: true, navigatorThrows: true });
    assert.equal(detectUserLanguage(), DEFAULT_LANGUAGE);
  });
});
