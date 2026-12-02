// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async (path) => JSON.parse(await readFile(resolve(root, path), "utf8"));
const exists = (path) =>
  stat(resolve(root, path)).then(
    () => true,
    () => false,
  );

const manifest = await readJson("package.json");

describe("config package exports", () => {
  it("points every published subpath at a real file", async () => {
    const exported = Object.entries(manifest.exports);
    assert.ok(exported.length >= 5);
    for (const [subpath, target] of exported) {
      const relative = typeof target === "string" ? target : target.default;
      assert.equal(typeof relative, "string", `${subpath} needs a target`);
      assert.equal(await exists(relative), true, `${subpath} points at missing ${relative}`);
    }
  });

  it("ships all runtime config files in the published files list", async () => {
    for (const entry of manifest.files) {
      assert.equal(await exists(entry), true, `files entry is missing: ${entry}`);
    }
  });
});

describe("shared TypeScript configs", () => {
  const configs = ["tsconfig/base.json", "tsconfig/node.json", "tsconfig/vite.json"];

  it("are valid JSON with a $schema and compilerOptions", async () => {
    for (const path of configs) {
      const config = await readJson(path);
      assert.equal(config.$schema, "https://json.schemastore.org/tsconfig", path);
      assert.ok(config.compilerOptions, `${path} has compilerOptions`);
    }
  });

  it("resolve every relative extends target", async () => {
    for (const path of configs) {
      const config = await readJson(path);
      if (!config.extends) continue;
      assert.equal(await exists(resolve(dirname(path), config.extends)), true, path);
    }
  });

  it("keep Node configs strict and ESM-compatible", async () => {
    const node = await readJson("tsconfig/node.json");
    assert.equal(node.extends, "./base.json");
    assert.equal(node.compilerOptions.strict, true);
    assert.equal(node.compilerOptions.module, "NodeNext");
    assert.equal(node.compilerOptions.moduleResolution, "NodeNext");
    assert.equal(node.compilerOptions.esModuleInterop, true);
    assert.equal(node.compilerOptions.resolveJsonModule, true);
  });

  it("keep the Vite config browser-oriented and type-check only", async () => {
    const vite = await readJson("tsconfig/vite.json");
    assert.equal(vite.extends, "./base.json");
    assert.equal(vite.compilerOptions.jsx, "react-jsx");
    assert.equal(vite.compilerOptions.noEmit, true);
    assert.ok(vite.compilerOptions.lib.includes("DOM"));
    assert.ok(vite.compilerOptions.lib.includes("DOM.Iterable"));
    assert.equal(vite.compilerOptions.allowImportingTsExtensions, true);
  });

  it("includes the ambient CSS module declaration from the base config", async () => {
    const base = await readJson("tsconfig/base.json");
    assert.deepEqual(base.files, ["../types/css.d.ts"]);
    assert.equal(await exists("types/css.d.ts"), true);
    const css = await readFile(resolve(root, "types/css.d.ts"), "utf8");
    assert.match(css, /declare module "\*\.css"/);
  });
});

describe("shared Prettier config", () => {
  it("publishes a valid Prettier options object", async () => {
    const prettier = await readJson("prettier.json");
    assert.equal(prettier.printWidth, 100);
    assert.equal(prettier.semi, true);
    assert.equal(prettier.singleQuote, false);
    assert.equal(prettier.trailingComma, "all");
  });
});

describe("shared ESLint config", () => {
  it("exports a flat config with shared ignores and rule overrides", async () => {
    const { default: config } = await import("../eslint.config.js");
    assert.ok(Array.isArray(config));
    assert.ok(config.length >= 4);
    const ignores = config.find((entry) => entry.ignores)?.ignores ?? [];
    for (const expected of ["**/node_modules/**", "**/dist/**", "**/coverage/**"]) {
      assert.ok(ignores.includes(expected), `missing ignore ${expected}`);
    }
    const overrides = config.find(
      (entry) => entry.rules?.["@typescript-eslint/no-explicit-any"] === "off",
    );
    assert.ok(overrides);
    assert.equal(overrides.rules["no-empty"][0], "error");
    assert.equal(overrides.rules["no-empty"][1].allowEmptyCatch, true);
    assert.deepEqual(overrides.files, ["**/*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"]);
    const prettier = config.find((entry) => entry.rules?.["prettier/prettier"]);
    assert.ok(prettier, "prettier plugin rules should be registered");
  });
});
