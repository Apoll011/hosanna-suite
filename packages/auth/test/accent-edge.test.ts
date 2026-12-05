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
      "--m3-on-primary": tokens.onDarkText,
    });
    assert.match(suiteAppAccentStyle("music"), /--brand-500:#0369a1/);
  });

  it("uses the registered Planning palette", () => {
    assert.equal(getSuiteAppAccent("planning").toLowerCase(), "#167c62");
    const tokens = getSuiteAppBrandTokens("planning");
    assert.equal(tokens.accent, "#167c62");
    assert.equal(tokens.accentDark, "#104638");
    assert.equal(tokens.accentBright, "#39a889");
    assert.equal(tokens.accentSoft, "#d9eee6");
  });

  it("seeds Planning light and dark CSS variables from the palette", () => {
    assert.deepEqual(suiteAppAccentCssVars("planning"), {
      "--brand-500": "#167c62",
      "--brand-600": "#104638",
      "--brand-400": "#39a889",
      "--brand-100": "#d9eee6",
      "--m3-primary": "#167c62",
      "--m3-primary-dark": "#104638",
      "--m3-primary-light": "#d9eee6",
    });
    assert.deepEqual(suiteAppAccentDarkCssVars("planning"), {
      "--m3-primary": "#25836b",
      "--m3-primary-dark": "#1c705c",
      "--m3-primary-light": "#102a24",
      "--m3-on-primary": "#ffffff",
    });
  });

  it("uses the registered Finance palette", () => {
    assert.equal(getSuiteAppAccent("finance").toLowerCase(), "#c49a3a");
    const tokens = getSuiteAppBrandTokens("finance");
    assert.equal(tokens.accent, "#c49a3a");
    assert.equal(tokens.accentDark, "#8b6928");
    assert.equal(tokens.accentBright, "#d8b76d");
    assert.equal(tokens.accentSoft, "#f3e8cc");
  });
});
