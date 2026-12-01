// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, before, describe, it } from "node:test";
import {
  DEFAULT_CONFIG,
  configFormat,
  defineConfig,
  findConfigFile,
  loadConfig,
  mergeConfig,
  resolveConfigPath,
  validateConfig,
} from "../src/config.js";

let root: string;

function write(relative: string, content: string): string {
  const path = join(root, relative);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, "utf8");
  return path;
}

before(() => {
  root = mkdtempSync(join(tmpdir(), "hosanna-metrics-config-"));
});

after(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("config definition and discovery", () => {
  it("returns the supplied object from defineConfig without mutation", () => {
    const input = { include: ["src/**/*.ts"], includeRoot: false } as const;
    assert.equal(defineConfig(input), input);
    assert.deepEqual(input, { include: ["src/**/*.ts"], includeRoot: false });
  });

  it("selects the first supported config filename in precedence order", () => {
    write("hosanna-metrics.config.js", "export default {};\n");
    write("hosanna-metrics.config.json", "{}\n");
    assert.equal(findConfigFile(root), join(root, "hosanna-metrics.config.json"));
  });

  it("returns null when no recognized config file exists", () => {
    const empty = mkdtempSync(join(tmpdir(), "hosanna-metrics-empty-"));
    try {
      assert.equal(findConfigFile(empty), null);
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });

  it("resolves relative config paths against root and preserves absolute paths", () => {
    assert.equal(resolveConfigPath(root, "config/custom.json"), join(root, "config/custom.json"));
    assert.equal(resolveConfigPath(root, "/tmp/custom.json"), "/tmp/custom.json");
  });
});

describe("loading configuration files", () => {
  it("returns a deep-enough clone of defaults when no config exists", async () => {
    const empty = mkdtempSync(join(tmpdir(), "hosanna-metrics-defaults-"));
    const result = await loadConfig({ root: empty });
    assert.equal(result.configPath, null);
    assert.deepEqual(result.config, DEFAULT_CONFIG);
    result.config.include.push("custom");
    result.config.coverage.formats.push("lcov");
    result.config.coverage.workspaces.custom = { paths: [], formats: [] };
    assert.notEqual(result.config.include, DEFAULT_CONFIG.include);
    assert.equal(DEFAULT_CONFIG.include.includes("custom"), false);
    assert.deepEqual(DEFAULT_CONFIG.coverage.formats, ["lcov", "istanbul"]);
    assert.equal("custom" in DEFAULT_CONFIG.coverage.workspaces, false);
    rmSync(empty, { recursive: true, force: true });
  });

  it("loads JSON config by default discovery and merges its settings", async () => {
    const configPath = write(
      "hosanna-metrics.config.json",
      JSON.stringify({
        include: ["src/**/*.ts"],
        exclude: ["**/generated/**"],
        coverage: { formats: ["lcov"], paths: ["coverage/lcov.info"] },
        output: { format: "json", dir: "artifacts" },
        thresholds: { lines: 90 },
        includeRoot: false,
      }),
    );
    const result = await loadConfig({ root });
    assert.equal(result.configPath, configPath);
    assert.deepEqual(result.config.include, ["src/**/*.ts"]);
    assert.ok(result.config.exclude.includes("**/generated/**"));
    assert.deepEqual(result.config.coverage.formats, ["lcov"]);
    assert.ok(result.config.coverage.paths.includes("coverage/lcov.info"));
    assert.deepEqual(result.config.output, { format: "json", dir: "artifacts" });
    assert.equal(result.config.thresholds.lines, 90);
    assert.equal(result.config.includeRoot, false);
  });

  it("loads an explicit ESM config module with a default export", async () => {
    const configPath = write(
      "custom.mjs",
      'export default { output: { format: "csv" }, lowCoverageThreshold: 61 };\n',
    );
    const result = await loadConfig({ root, configPath: "custom.mjs" });
    assert.equal(result.configPath, configPath);
    assert.equal(result.config.output.format, "csv");
    assert.equal(result.config.lowCoverageThreshold, 61);
  });

  it("accepts a TypeScript config through the active tsx loader", async () => {
    const configPath = write(
      "custom.ts",
      'const config = { output: { format: "html" as const } }; export default config;\n',
    );
    const result = await loadConfig({ root, configPath: "custom.ts" });
    assert.equal(result.configPath, configPath);
    assert.equal(result.config.output.format, "html");
  });

  it("rejects malformed JSON and explicit modules without object default exports", async () => {
    const badJson = write("bad.json", "{");
    await assert.rejects(loadConfig({ root, configPath: badJson }), SyntaxError);
    const primitiveModule = write("primitive.mjs", "export default [];\n");
    await assert.rejects(
      loadConfig({ root, configPath: primitiveModule }),
      /expected an object export/,
    );
    const missingDefault = write("missing-default.mjs", "export const value = 1;\n");
    await assert.rejects(
      loadConfig({ root, configPath: missingDefault }),
      /expected an object export/,
    );
  });
});

describe("config validation", () => {
  it("rejects malformed pattern arrays and coverage formats", async () => {
    const invalidConfigs: unknown[] = [
      { include: "src/**/*.ts" },
      { exclude: [1] },
      { testPatterns: null },
      { integrationPatterns: {} },
      { e2ePatterns: [false] },
      { testUtilityPatterns: "test/**/*.ts" },
      { generatedPatterns: [null] },
      { coverage: [] },
      { coverage: { formats: "lcov" } },
      { coverage: { formats: ["text"] } },
      { coverage: { paths: [1] } },
      { coverage: { workspaces: [] } },
      { output: "json" },
      { output: { format: "xml" } },
      { output: { dir: 7 } },
      { thresholds: [] },
      { thresholds: { lines: -1 } },
      { thresholds: { branches: 101 } },
      { lowCoverageThreshold: Number.NaN },
      { includeRoot: "false" },
    ];
    for (let index = 0; index < invalidConfigs.length; index += 1) {
      const file = write(`invalid/${index}.json`, JSON.stringify(invalidConfigs[index]));
      await assert.rejects(loadConfig({ root, configPath: file }), /Invalid metrics config/);
    }
  });

  it("merges arrays, coverage workspaces, output fields, thresholds, and booleans", () => {
    const base = mergeConfig(DEFAULT_CONFIG, {
      coverage: {
        paths: ["first/lcov.info"],
        workspaces: {
          studio: { paths: ["studio/first.info"], formats: ["lcov"] },
        },
      },
      thresholds: { lines: 80 },
    });
    const result = mergeConfig(base, {
      exclude: ["custom-exclude"],
      testPatterns: ["**/*.custom.test.ts"],
      coverage: {
        formats: ["istanbul"],
        paths: ["second/lcov.info"],
        workspaces: {
          studio: { paths: ["studio/second.info"] },
          auth: { formats: ["lcov"], paths: ["auth/coverage.json"] },
        },
      },
      output: { format: "html" },
      thresholds: { branches: 70 },
      includeRoot: false,
    });
    assert.ok(result.exclude.includes("custom-exclude"));
    assert.ok(result.testPatterns.includes("**/*.custom.test.ts"));
    assert.deepEqual(result.coverage.formats, ["istanbul"]);
    assert.ok(result.coverage.paths.includes("first/lcov.info"));
    assert.ok(result.coverage.paths.includes("second/lcov.info"));
    assert.deepEqual(result.coverage.workspaces.studio, {
      paths: ["studio/first.info", "studio/second.info"],
      formats: ["lcov"],
    });
    assert.deepEqual(result.coverage.workspaces.auth, {
      paths: ["auth/coverage.json"],
      formats: ["lcov"],
    });
    assert.deepEqual(result.output, { format: "html", dir: "metrics-report" });
    assert.deepEqual(result.thresholds, { lines: 80, branches: 70 });
    assert.equal(result.includeRoot, false);
  });

  it("revalidates merged values even when input is already typed", () => {
    assert.throws(
      () => mergeConfig(DEFAULT_CONFIG, { output: { format: "invalid" as never } }),
      /Invalid config: output\.format/,
    );
    assert.throws(
      () => mergeConfig(DEFAULT_CONFIG, { coverage: { formats: ["bad" as never] } }),
      /Invalid config: coverage\.formats/,
    );
    assert.throws(
      () => mergeConfig(DEFAULT_CONFIG, { lowCoverageThreshold: 101 }),
      /lowCoverageThreshold/,
    );
  });

  it("clones input state and validates config formats", () => {
    const input = { include: ["source"] };
    const merged = mergeConfig(DEFAULT_CONFIG, input);
    merged.include.push("changed");
    assert.deepEqual(input.include, ["source"]);
    assert.equal(configFormat("terminal"), "terminal");
    assert.equal(configFormat("html"), "html");
    assert.equal(configFormat("json"), "json");
    assert.equal(configFormat("csv"), "csv");
    assert.throws(() => configFormat("yaml"), /Unsupported format/);
    validateConfig(merged);
  });
});
