// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  brandTokensFromAccent,
  getSuiteAppAccent,
  getSuiteAppBrandTokens,
  suiteAppAccentDarkCssVars,
  suiteAppAccentCssVars,
  suiteAppAccentStyle,
} from "../src/suite/accent.js";

describe("suite app accent tokens", () => {
  it("normalizes short, padded, and lowercase hex colors", () => {
    assert.equal(brandTokensFromAccent(" #0Af ").accent, "#00aaff");
    assert.equal(brandTokensFromAccent("#ABCDEF").accent, "#abcdef");
    assert.equal(brandTokensFromAccent("112233").accent, "#112233");
  });

  it("uses the documented fallback for malformed hex values", () => {
    assert.equal(brandTokensFromAccent("#12").accent, "#0284c7");
    assert.equal(brandTokensFromAccent("#gggggg").accent, "#0284c7");
    assert.equal(brandTokensFromAccent("12x456").accent, "#0284c7");
  });

  it("returns stable app tokens and matching light/dark CSS variables", () => {
    assert.equal(getSuiteAppAccent("music"), "#0369a1");
    const tokens = getSuiteAppBrandTokens("music");
    assert.deepEqual(suiteAppAccentCssVars("music"), {
      "--brand-500": tokens.accent,
      "--brand-600": tokens.accentDark,
      "--brand-400": tokens.accentBright,
      "--brand-100": tokens.accentSoft,
      "--m3-primary": tokens.accent,
      "--m3-primary-dark": tokens.accentDark,
      "--m3-primary-light": tokens.accentSoft,
    });
    assert.deepEqual(suiteAppAccentDarkCssVars("music"), {
      "--m3-primary": tokens.accentOnDark,
      "--m3-primary-dark": tokens.accentOnDarkPressed,
      "--m3-primary-light": tokens.accentOnDarkSoft,
    });
    assert.match(suiteAppAccentStyle("music"), /--brand-500:#0369a1/);
  });

  it("uses the registered Planning palette", () => {
    assert.equal(getSuiteAppAccent("planning").toLowerCase(), "#c49a3a");
    const tokens = getSuiteAppBrandTokens("planning");
    assert.equal(tokens.accent, "#c49a3a");
    assert.equal(tokens.accentDark, "#8b6928");
    assert.equal(tokens.accentBright, "#d8b76d");
    assert.equal(tokens.accentSoft, "#f3e8cc");
  });

  it("seeds Planning light and dark CSS variables from the palette", () => {
    assert.deepEqual(suiteAppAccentCssVars("planning"), {
      "--brand-500": "#c49a3a",
      "--brand-600": "#8b6928",
      "--brand-400": "#d8b76d",
      "--brand-100": "#f3e8cc",
      "--m3-primary": "#c49a3a",
      "--m3-primary-dark": "#8b6928",
      "--m3-primary-light": "#f3e8cc",
    });
    assert.deepEqual(suiteAppAccentDarkCssVars("planning"), {
      "--m3-primary": "#d9bd7f",
      "--m3-primary-dark": "#cfac5d",
      "--m3-primary-light": "#372b10",
    });
  });
});
