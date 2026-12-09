// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";

import { MESSAGES } from "../locales/ui/index";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

const LANGUAGES = ["pt", "en", "es"] as const;
type Language = (typeof LANGUAGES)[number];

function flattenMessages(value: unknown, prefix = "", out = new Map<string, string>()) {
  if (typeof value === "string") {
    out.set(prefix, value);
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      flattenMessages(child, prefix ? `${prefix}.${key}` : key, out);
    }
  }
  return out;
}

const messages = Object.fromEntries(
  LANGUAGES.map((language) => [language, flattenMessages(MESSAGES[language])]),
) as Record<Language, Map<string, string>>;

function sourceFiles(directory: string, out: string[] = []) {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) sourceFiles(path, out);
    else if (/\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

function literalTranslationKeysInSource(sourceText: string, fileName: string) {
  const source = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const keys: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      if (node.expression.text === "t") {
        const argument = node.arguments[0];
        const literal = argument && ts.isAsExpression(argument) ? argument.expression : argument;
        if (
          literal &&
          (ts.isStringLiteral(literal) || ts.isNoSubstitutionTemplateLiteral(literal))
        ) {
          keys.push(literal.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return keys;
}

function literalTranslationKeys(directory: string) {
  const keys = new Map<string, string[]>();
  for (const file of sourceFiles(directory)) {
    for (const key of literalTranslationKeysInSource(readFileSync(file, "utf8"), file)) {
      const files = keys.get(key) ?? [];
      files.push(file);
      keys.set(key, files);
    }
  }
  return keys;
}

function placeholders(value: string) {
  return [...value.matchAll(/\{\{([^{}]+)\}\}|\{([^{}]+)\}/g)]
    .map((match) => (match[1] ?? match[2]).trim())
    .sort();
}

describe("auth locale integrity", () => {
  it("keeps the same translation keys in pt, en, and es", () => {
    const ptKeys = [...messages.pt.keys()].sort();
    for (const language of ["en", "es"] as const) {
      assert.deepEqual([...messages[language].keys()].sort(), ptKeys);
    }
  });

  it("has no empty translations", () => {
    for (const language of LANGUAGES) {
      const empty = [...messages[language]]
        .filter(([, value]) => value.trim().length === 0)
        .map(([key]) => key);
      assert.deepEqual(empty, [], `empty ${language} translations`);
    }
  });

  it("keeps interpolation placeholders aligned across languages", () => {
    const mismatches = [];
    for (const [key, ptValue] of messages.pt) {
      const expected = placeholders(ptValue);
      for (const language of ["en", "es"] as const) {
        const value = messages[language].get(key);
        if (value === undefined) continue;
        const actual = placeholders(value);
        if (actual.join("|") !== expected.join("|")) {
          mismatches.push(`${key}: pt=${expected.join(",")} ${language}=${actual.join(",")}`);
        }
      }
    }
    assert.deepEqual(mismatches, []);
  });

  it("resolves every literal t() key used in components", () => {
    const keys = literalTranslationKeys(join(appRoot, "components"));
    assert.ok(keys.size > 100, `expected t() keys, found ${keys.size}`);
    const missing = [];
    for (const [key, files] of keys) {
      for (const language of LANGUAGES) {
        if (!messages[language].has(key)) missing.push(`${language}:${key} (${files[0]})`);
      }
    }
    assert.deepEqual(missing, []);
  });

  it("finds literal translation keys in a source fixture", () => {
    assert.deepEqual(
      literalTranslationKeysInSource(
        `const a = t("one"); const b = t(\`two\` as TranslationKey); const c = t(dynamic);`,
        "fixture.tsx",
      ),
      ["one", "two"],
    );
  });

  it("provides the CCLI reports category legend in every language", () => {
    for (const language of LANGUAGES) {
      assert.equal(
        messages[language].get("accountOrg.reports.categoriesLabel"),
        MESSAGES[language].accountOrg.reports.categoriesLabel,
      );
    }
  });

  it("translates every CCLI reporting category in every language", () => {
    const categories = Object.keys(MESSAGES.pt.accountOrg.reports.categories).sort();
    assert.ok(categories.length >= 5, `expected reporting categories, found ${categories.length}`);
    for (const language of LANGUAGES) {
      const translated = categories.map((category) =>
        messages[language].get(`accountOrg.reports.categories.${category}`),
      );
      assert.ok(
        translated.every((value) => typeof value === "string" && value.trim().length > 0),
        `missing ${language} reporting category`,
      );
    }
  });

  it("keeps the reports legend key distinct from category paths", () => {
    const categories = Object.keys(MESSAGES.pt.accountOrg.reports.categories);
    for (const language of LANGUAGES) {
      const legend = messages[language].get("accountOrg.reports.categoriesLabel");
      assert.ok(typeof legend === "string" && legend.length > 0);
      for (const category of categories) {
        assert.notEqual(
          legend,
          messages[language].get(`accountOrg.reports.categories.${category}`),
        );
      }
    }
  });
});
