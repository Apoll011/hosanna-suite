/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chatEn,
  logosAiMessages,
  logosAiMessagesEn,
  settingsEn,
} from "../src/i18n/index.ts";
import { logosAiMessages as sourceEn } from "../src/i18n/en.ts";
import { logosAiMessages as sourceEs } from "../src/i18n/es.ts";
import { logosAiMessages as sourcePt } from "../src/i18n/pt.ts";

const LANGUAGES = ["pt", "en", "es"] as const;

function flatten(value: unknown, prefix = "", out = new Map<string, unknown>()) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else {
    out.set(prefix, value);
  }
  return out;
}

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

describe("Logos i18n dictionaries", () => {
  it("registers pt, en and es", () => {
    assert.deepEqual(Object.keys(logosAiMessages).sort(), ["en", "es", "pt"]);
    for (const language of LANGUAGES) {
      assert.ok(logosAiMessages[language]);
    }
  });

  it("has the same keys in every language", () => {
    const reference = flatten(logosAiMessages.pt);
    assert.ok(reference.size > 300);
    for (const language of LANGUAGES) {
      const keys = [...flatten(logosAiMessages[language]).keys()].sort();
      assert.deepEqual(keys, [...reference.keys()].sort(), language);
    }
  });

  it("has non-empty strings and no nested arrays", () => {
    for (const language of LANGUAGES) {
      for (const [key, value] of flatten(logosAiMessages[language])) {
        assert.equal(typeof value, "string", `${language}.${key}`);
        assert.ok((value as string).trim().length > 0, `${language}.${key} is empty`);
      }
    }
  });

  it("keeps interpolation placeholders in sync", () => {
    const reference = flatten(logosAiMessages.pt);
    for (const [key, ptValue] of reference) {
      const expected = placeholders(ptValue as string);
      for (const language of LANGUAGES) {
        const value = flatten(logosAiMessages[language]).get(key) as string;
        assert.deepEqual(placeholders(value), expected, `${language}.${key}`);
      }
    }
  });

  it("ships the expected chat and settings sections", () => {
    for (const language of LANGUAGES) {
      const dict = logosAiMessages[language];
      assert.equal(typeof dict.ai.chat.title, "string");
      assert.equal(typeof dict.ai.chat.import.cancelReasons.not_a_song, "string");
      assert.equal(typeof dict.ai.settings.title, "string");
    }
    assert.equal(logosAiMessages.en.ai.chat.title, "Logos AI");
    assert.equal(logosAiMessagesEn.ai.chat, chatEn);
    assert.equal(logosAiMessagesEn.ai.settings, settingsEn);
    assert.deepEqual(logosAiMessages.pt, sourcePt);
    assert.deepEqual(logosAiMessages.en, sourceEn);
    assert.deepEqual(logosAiMessages.es, sourceEs);
  });
});
