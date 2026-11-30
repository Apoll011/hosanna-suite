// SPDX-License-Identifier: AGPL-3.0-only
import { existsSync, readFileSync } from "node:fs";
import { extname, isAbsolute, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import type { CoverageFormat, MetricsConfig, MetricsConfigInput, ReportFormat } from "./types.js";

const DEFAULT_INCLUDE = ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"];

const DEFAULT_EXCLUDE = [
  "**/node_modules/**",
  "**/dist/**",
  "**/dist-ssr/**",
  "**/build/**",
  "**/coverage/**",
  "**/.next/**",
  "**/.turbo/**",
  "**/.output/**",
  "**/.vercel/**",
  "**/.wrangler/**",
  "**/.tanstack/**",
  "**/playwright-report/**",
  "**/test-results/**",
  "**/vendor/**",
  "**/third_party/**",
  "**/third-party/**",
  "**/*.d.ts",
  "**/*.min.js",
  "**/*.min.mjs",
  "**/*.min.cjs",
  "**/*.generated.*",
  "**/*.gen.*",
  "**/generated/**",
  "**/__generated__/**",
];

const DEFAULT_TEST_PATTERNS = ["**/*.test.*", "**/*.spec.*"];

const DEFAULT_INTEGRATION_PATTERNS = [
  "**/*.integration.test.*",
  "**/*.integration.spec.*",
  "**/test/integration/**",
  "**/tests/integration/**",
  "**/__tests__/integration/**",
];

const DEFAULT_E2E_PATTERNS = [
  "**/*.e2e.test.*",
  "**/*.e2e.spec.*",
  "**/e2e/**",
  "**/playwright/**",
  "tests/**/*.test.*",
  "tests/**/*.spec.*",
];

const DEFAULT_TEST_UTILITY_PATTERNS = [
  "**/test/helpers/**",
  "**/test/fixtures/**",
  "**/test/fixtures.ts",
  "**/test/**/setup*.ts",
  "**/test/setup*.ts",
  "**/__fixtures__/**",
  "**/fixtures/**",
  "**/test-utils/**",
  "**/test-utils.ts",
  "**/testUtils/**",
  "**/testUtils.ts",
  "**/*.fixture.*",
  "**/*.fixtures.*",
  "**/*.helper.*",
  "**/*.helpers.*",
  "**/*.mock.*",
  "**/mocks/**",
];

const DEFAULT_GENERATED_PATTERNS = [
  "**/*.d.ts",
  "**/*.min.js",
  "**/*.min.mjs",
  "**/*.min.cjs",
  "**/*.generated.*",
  "**/*.gen.*",
  "**/generated/**",
  "**/__generated__/**",
];

const CONFIG_NAMES = [
  "hosanna-metrics.config.json",
  "hosanna-metrics.config.mjs",
  "hosanna-metrics.config.js",
  "hosanna-metrics.config.ts",
  ".hosanna-metricsrc.json",
];

export const DEFAULT_CONFIG: MetricsConfig = {
  include: DEFAULT_INCLUDE,
  exclude: DEFAULT_EXCLUDE,
  testPatterns: DEFAULT_TEST_PATTERNS,
  integrationPatterns: DEFAULT_INTEGRATION_PATTERNS,
  e2ePatterns: DEFAULT_E2E_PATTERNS,
  testUtilityPatterns: DEFAULT_TEST_UTILITY_PATTERNS,
  generatedPatterns: DEFAULT_GENERATED_PATTERNS,
  coverage: {
    formats: ["lcov", "istanbul"],
    paths: [],
    workspaces: {},
  },
  output: {
    dir: "metrics-report",
    format: "terminal",
  },
  thresholds: {},
  lowCoverageThreshold: 50,
  includeRoot: true,
};

export function defineConfig(config: MetricsConfigInput): MetricsConfigInput {
  return config;
}

export function findConfigFile(root: string): string | null {
  for (const name of CONFIG_NAMES) {
    const candidate = join(root, name);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

export async function loadConfig(options: {
  root: string;
  configPath?: string | null;
}): Promise<{ config: MetricsConfig; configPath: string | null }> {
  const configPath = options.configPath
    ? resolve(options.root, options.configPath)
    : findConfigFile(options.root);

  if (!configPath) {
    return { config: cloneConfig(DEFAULT_CONFIG), configPath: null };
  }

  const input = await readConfigInput(configPath);
  return { config: mergeConfig(DEFAULT_CONFIG, input), configPath };
}

async function readConfigInput(configPath: string): Promise<MetricsConfigInput> {
  const extension = extname(configPath);

  if (extension === ".json" || configPath.endsWith(".json")) {
    return parseConfigObject(JSON.parse(readFileSync(configPath, "utf8")), configPath);
  }

  if (extension === ".ts") {
    try {
      return await loadModuleConfig(configPath);
    } catch (error) {
      throw new Error(
        `Cannot load TypeScript config ${configPath} without a TypeScript loader. ` +
          `Run the CLI through tsx (pnpm metrics), or use hosanna-metrics.config.json / .mjs. ` +
          `Original error: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  return loadModuleConfig(configPath);
}

async function loadModuleConfig(configPath: string): Promise<MetricsConfigInput> {
  const module = (await import(`${pathToFileURL(configPath).href}?t=${Date.now()}`)) as {
    default?: unknown;
  };
  return parseConfigObject(module.default, configPath);
}

function parseConfigObject(value: unknown, configPath: string): MetricsConfigInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Invalid metrics config at ${configPath}: expected an object export.`);
  }
  const config = value as Record<string, unknown>;

  for (const key of [
    "include",
    "exclude",
    "testPatterns",
    "integrationPatterns",
    "e2ePatterns",
    "testUtilityPatterns",
    "generatedPatterns",
  ]) {
    if (config[key] !== undefined) assertStringArray(config[key], key, configPath);
  }

  if (config.coverage !== undefined) {
    if (!config.coverage || typeof config.coverage !== "object" || Array.isArray(config.coverage)) {
      throw new Error(`Invalid metrics config at ${configPath}: coverage must be an object.`);
    }
    const coverage = config.coverage as Record<string, unknown>;
    if (coverage.formats !== undefined) {
      assertStringArray(coverage.formats, "coverage.formats", configPath);
      for (const format of coverage.formats) {
        if (format !== "lcov" && format !== "istanbul") {
          throw new Error(
            `Invalid metrics config at ${configPath}: coverage.formats may only contain lcov or istanbul.`,
          );
        }
      }
    }
    if (coverage.paths !== undefined) {
      assertStringArray(coverage.paths, "coverage.paths", configPath);
    }
    if (coverage.workspaces !== undefined) {
      if (
        !coverage.workspaces ||
        typeof coverage.workspaces !== "object" ||
        Array.isArray(coverage.workspaces)
      ) {
        throw new Error(
          `Invalid metrics config at ${configPath}: coverage.workspaces must be an object.`,
        );
      }
    }
  }

  if (config.output !== undefined) {
    if (!config.output || typeof config.output !== "object" || Array.isArray(config.output)) {
      throw new Error(`Invalid metrics config at ${configPath}: output must be an object.`);
    }
    const output = config.output as Record<string, unknown>;
    if (output.format !== undefined) {
      if (!["terminal", "html", "json", "csv"].includes(String(output.format))) {
        throw new Error(
          `Invalid metrics config at ${configPath}: output.format must be terminal, html, json, or csv.`,
        );
      }
    }
    if (output.dir !== undefined && typeof output.dir !== "string") {
      throw new Error(`Invalid metrics config at ${configPath}: output.dir must be a string.`);
    }
  }

  if (config.thresholds !== undefined) {
    if (
      !config.thresholds ||
      typeof config.thresholds !== "object" ||
      Array.isArray(config.thresholds)
    ) {
      throw new Error(`Invalid metrics config at ${configPath}: thresholds must be an object.`);
    }
    for (const key of ["lines", "statements", "functions", "branches"] as const) {
      const value = (config.thresholds as Record<string, unknown>)[key];
      if (value !== undefined) assertPercent(value, `thresholds.${key}`, configPath);
    }
  }

  if (config.lowCoverageThreshold !== undefined) {
    assertPercent(config.lowCoverageThreshold, "lowCoverageThreshold", configPath);
  }

  if (config.includeRoot !== undefined && typeof config.includeRoot !== "boolean") {
    throw new Error(`Invalid metrics config at ${configPath}: includeRoot must be a boolean.`);
  }

  return value as MetricsConfigInput;
}

function assertStringArray(
  value: unknown,
  key: string,
  configPath: string,
): asserts value is string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`Invalid metrics config at ${configPath}: ${key} must be a string array.`);
  }
}

function assertPercent(value: unknown, key: string, configPath: string): asserts value is number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100) {
    throw new Error(
      `Invalid metrics config at ${configPath}: ${key} must be a number from 0 to 100.`,
    );
  }
}

export function mergeConfig(base: MetricsConfig, input: MetricsConfigInput | null): MetricsConfig {
  if (!input) return cloneConfig(base);

  const merged: MetricsConfig = {
    include: input.include ? [...input.include] : [...base.include],
    exclude: [...base.exclude, ...(input.exclude ?? [])],
    testPatterns: [...base.testPatterns, ...(input.testPatterns ?? [])],
    integrationPatterns: [...base.integrationPatterns, ...(input.integrationPatterns ?? [])],
    e2ePatterns: [...base.e2ePatterns, ...(input.e2ePatterns ?? [])],
    testUtilityPatterns: [...base.testUtilityPatterns, ...(input.testUtilityPatterns ?? [])],
    generatedPatterns: [...base.generatedPatterns, ...(input.generatedPatterns ?? [])],
    coverage: {
      formats: input.coverage?.formats ? [...input.coverage.formats] : [...base.coverage.formats],
      paths: [...base.coverage.paths, ...(input.coverage?.paths ?? [])],
      workspaces: mergeCoverageWorkspaces(base.coverage.workspaces, input.coverage?.workspaces),
    },
    output: {
      dir: input.output?.dir ?? base.output.dir,
      format: input.output?.format ?? base.output.format,
    },
    thresholds: {
      ...base.thresholds,
      ...(input.thresholds ?? {}),
    },
    lowCoverageThreshold: input.lowCoverageThreshold ?? base.lowCoverageThreshold,
    includeRoot: input.includeRoot ?? base.includeRoot,
  };

  validateConfig(merged);
  return merged;
}

function mergeCoverageWorkspaces(
  base: MetricsConfig["coverage"]["workspaces"],
  input: NonNullable<MetricsConfigInput["coverage"]>["workspaces"],
): MetricsConfig["coverage"]["workspaces"] {
  const merged: MetricsConfig["coverage"]["workspaces"] = {};
  for (const [name, value] of Object.entries(base)) {
    merged[name] = { paths: [...value.paths], formats: [...value.formats] };
  }
  for (const [name, value] of Object.entries(input ?? {})) {
    const existing = merged[name] ?? { paths: [], formats: [] };
    merged[name] = {
      paths: [...existing.paths, ...(value.paths ?? [])],
      formats: value.formats ? [...value.formats] : [...existing.formats],
    };
  }
  return merged;
}

export function validateConfig(config: MetricsConfig): void {
  assertStringArray(config.include, "include", "config");
  assertStringArray(config.exclude, "exclude", "config");
  assertStringArray(config.testPatterns, "testPatterns", "config");
  assertStringArray(config.integrationPatterns, "integrationPatterns", "config");
  assertStringArray(config.e2ePatterns, "e2ePatterns", "config");
  assertStringArray(config.testUtilityPatterns, "testUtilityPatterns", "config");
  assertStringArray(config.generatedPatterns, "generatedPatterns", "config");
  assertStringArray(config.coverage.paths, "coverage.paths", "config");
  assertPercent(config.lowCoverageThreshold, "lowCoverageThreshold", "config");

  const formats: CoverageFormat[] = ["lcov", "istanbul"];
  if (config.coverage.formats.some((format) => !formats.includes(format))) {
    throw new Error("Invalid config: coverage.formats must contain only lcov or istanbul.");
  }
  if (!["terminal", "html", "json", "csv"].includes(config.output.format)) {
    throw new Error("Invalid config: output.format must be terminal, html, json, or csv.");
  }
}

function cloneConfig(config: MetricsConfig): MetricsConfig {
  return {
    include: [...config.include],
    exclude: [...config.exclude],
    testPatterns: [...config.testPatterns],
    integrationPatterns: [...config.integrationPatterns],
    e2ePatterns: [...config.e2ePatterns],
    testUtilityPatterns: [...config.testUtilityPatterns],
    generatedPatterns: [...config.generatedPatterns],
    coverage: {
      formats: [...config.coverage.formats],
      paths: [...config.coverage.paths],
      workspaces: mergeCoverageWorkspaces(config.coverage.workspaces, {}),
    },
    output: { ...config.output },
    thresholds: { ...config.thresholds },
    lowCoverageThreshold: config.lowCoverageThreshold,
    includeRoot: config.includeRoot,
  };
}

export function resolveConfigPath(root: string, value: string): string {
  return isAbsolute(value) ? value : resolve(root, value);
}

export function configFormat(value: string): ReportFormat {
  if (value === "terminal" || value === "html" || value === "json" || value === "csv") {
    return value;
  }
  throw new Error(`Unsupported format "${value}". Use terminal, html, json, or csv.`);
}
