// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { detectUiLanguage, sharedUiT } from "../src/utils/i18n.js";

const originalDocument = globalThis.document;

afterEach(() => {
  globalThis.document = originalDocument;
});

describe("shared UI language resolution", () => {
  it("uses an explicit language before document language", () => {
    globalThis.document = {
      documentElement: { lang: "es-MX" },
    } as Document;
    assert.equal(detectUiLanguage("en"), "en");
    assert.equal(detectUiLanguage(), "es");
  });

  it("falls back to the default for unsupported document locales", () => {
    globalThis.document = {
      documentElement: { lang: "fr-FR" },
    } as Document;
    assert.equal(detectUiLanguage(), "pt");
  });

  it("uses the default language when no document exists", () => {
    globalThis.document = undefined as unknown as Document;
    assert.equal(detectUiLanguage(), "pt");
  });

  it("falls back to the default dictionary and then to the key", () => {
    const t = sharedUiT("es");
    assert.notEqual(t("suite.inbox.title"), "suite.inbox.title");
    assert.equal(t("suite.key.that.does.not.exist"), "suite.key.that.does.not.exist");
  });

  it("interpolates values in localized strings and preserves missing placeholders", () => {
    const t = sharedUiT("en");
    assert.match(t("suite.inbox.unreadCount", { count: 5 }), /5/);
    const raw = t("suite.inbox.unreadCount");
    assert.match(raw, /\{count\}/);
  });
});
