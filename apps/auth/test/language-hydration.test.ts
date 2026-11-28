// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveUiLanguage } from "../lib/ui/language";

describe("resolveUiLanguage", () => {
  it("keeps the server and hydration language on the default input even when personalLanguage is set", () => {
    assert.equal(
      resolveUiLanguage({
        hydrated: false,
        personalLanguage: "auto",
        orgLocale: "pt-PT",
        browserLocales: ["pt-PT"],
      }),
      "pt",
    );
    assert.equal(
      resolveUiLanguage({
        hydrated: false,
        personalLanguage: "en",
        orgLocale: "es-ES",
        browserLocales: ["en-US"],
      }),
      "pt",
    );
  });

  it("uses personal, org, and browser language after hydration", () => {
    assert.equal(
      resolveUiLanguage({
        hydrated: true,
        personalLanguage: "en",
        orgLocale: "pt-PT",
        browserLocales: ["es-ES"],
      }),
      "en",
    );
    assert.equal(
      resolveUiLanguage({
        hydrated: true,
        personalLanguage: "auto",
        orgLocale: "pt-PT",
        browserLocales: ["es-ES"],
      }),
      "pt",
    );
  });
});
