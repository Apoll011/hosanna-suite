// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Infra smoke checks: keep root scripts, turbo tasks, and CI tooling aligned.
 * Run: `pnpm test:workspace` (also invoked from CI).
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import ts from "typescript";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function readJson(rel) {
  return JSON.parse(readFileSync(join(root, rel), "utf8"));
}

function readText(rel) {
  return readFileSync(join(root, rel), "utf8");
}

const LOCALE_FILE = /^(?:en|es|pt|pt-PT)\.ts$/;
const SKIPPED_DIRS = new Set([
  "node_modules",
  ".next",
  "dist",
  "build",
  "coverage",
  ".turbo",
  "out",
]);

function findLocaleFiles() {
  const found = [];
  const walk = (absoluteDir) => {
    for (const entry of readdirSync(absoluteDir, { withFileTypes: true })) {
      const absolutePath = join(absoluteDir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRS.has(entry.name)) walk(absolutePath);
      } else if (LOCALE_FILE.test(entry.name)) {
        const rel = relative(root, absolutePath);
        if (/[/\\](?:i18n|locales)[/\\]/.test(rel)) found.push(rel);
      }
    }
  };
  for (const group of ["apps", "packages"]) {
    const groupDir = join(root, group);
    if (existsSync(groupDir)) walk(groupDir);
  }
  return found.sort();
}

function duplicateMessageKeys(sourceText, fileName = "fixture.ts") {
  const source = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const duplicates = [];
  const visit = (node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const seen = new Set();
      for (const property of node.properties) {
        const name = property.name;
        if (!name) continue;
        let key;
        if (
          ts.isIdentifier(name) ||
          ts.isStringLiteral(name) ||
          ts.isNoSubstitutionTemplateLiteral(name)
        ) {
          key = name.text;
        }
        if (key === undefined) continue;
        if (seen.has(key)) {
          const { line } = source.getLineAndCharacterOfPosition(name.getStart(source));
          duplicates.push(`${key} at ${fileName}:${line + 1}`);
        } else {
          seen.add(key);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return duplicates;
}

describe("workspace health", () => {
  it("root packageManager pnpm version matches CI setup", () => {
    const pkg = readJson("package.json");
    const match = /^pnpm@(.+)$/.exec(pkg.packageManager ?? "");
    assert.ok(match, "package.json packageManager must be pnpm@<version>");
    const version = match[1];

    const ci = readText(".github/workflows/ci.yml");
    assert.match(
      ci,
      new RegExp(`version:\\s*${version.replace(/\./g, "\\.")}`),
      `ci.yml pnpm version must match packageManager (${version})`,
    );
  });

  it("turbo.json exposes CI task graph entries", () => {
    const turbo = readJson("turbo.json");
    for (const task of ["build", "typecheck", "lint", "test", "db:generate"]) {
      assert.ok(turbo.tasks?.[task], `turbo.json missing task: ${task}`);
    }
  });

  it("root scripts used by developers and CI exist", () => {
    const scripts = readJson("package.json").scripts ?? {};
    for (const name of ["build", "typecheck", "lint", "test", "dev", "clean"]) {
      assert.ok(scripts[name], `package.json missing script: ${name}`);
    }
  });

  it("packages with a test script ship at least one test file", () => {
    const workspaces = ["apps", "packages"];
    const missing = [];

    for (const group of workspaces) {
      const groupDir = join(root, group);
      if (!existsSync(groupDir)) continue;
      for (const name of readdirSync(groupDir)) {
        const pkgPath = join(groupDir, name, "package.json");
        if (!existsSync(pkgPath)) continue;
        const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
        if (!pkg.scripts?.test) continue;
        const testDir = join(groupDir, name, "test");
        const testFilePattern = /\.test\.(?:[cm]?[jt]s)$/;
        const hasTests =
          existsSync(testDir) &&
          readdirSync(testDir, { recursive: true }).some((f) => testFilePattern.test(String(f)));
        if (!hasTests) missing.push(pkg.name ?? `${group}/${name}`);
      }
    }

    assert.deepEqual(missing, [], `test script without tests: ${missing.join(", ")}`);
  });
});

describe("locale message health", () => {
  const localeFiles = findLocaleFiles();

  it("discovers locale dictionaries across apps and packages", () => {
    assert.ok(localeFiles.length >= 20, `expected locale files, found ${localeFiles.length}`);
    for (const expected of [
      "apps/auth/locales/ui/en.ts",
      "apps/auth/locales/ui/pt.ts",
      "apps/auth/locales/ui/es.ts",
      "packages/i18n/src/messages/en.ts",
      "packages/chordpro/src/i18n/pt.ts",
    ]) {
      assert.ok(localeFiles.includes(expected), `missing discovered locale file: ${expected}`);
    }
  });

  it("duplicate detector finds flat duplicate keys", () => {
    assert.deepEqual(duplicateMessageKeys('const messages = { title: "a", title: "b" };'), [
      "title at fixture.ts:1",
    ]);
  });

  it("duplicate detector finds nested duplicate keys", () => {
    assert.deepEqual(
      duplicateMessageKeys(
        'const messages = { reports: { categories: "a", categories: { x: "b" } } };',
      ),
      ["categories at fixture.ts:1"],
    );
  });

  it("duplicate detector accepts unique keys and dynamic keys", () => {
    assert.deepEqual(
      duplicateMessageKeys('const messages = { a: 1, b: { c: 2 }, [dynamic]: 3, "d": 4 };'),
      [],
    );
  });

  it("all locale dictionaries parse without syntax errors", () => {
    const broken = [];
    for (const file of localeFiles) {
      const source = ts.createSourceFile(
        file,
        readText(file),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TS,
      );
      if (source.parseDiagnostics.length > 0) broken.push(file);
    }
    assert.deepEqual(broken, [], `locale files with syntax errors: ${broken.join(", ")}`);
  });

  for (const file of localeFiles) {
    it(`${file} has no duplicate message keys`, () => {
      assert.deepEqual(duplicateMessageKeys(readText(file), file), []);
    });
  }
});
