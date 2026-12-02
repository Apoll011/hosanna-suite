/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Locale key audit for the Hosanna monorepo.
 *
 *   pnpm --filter @hosanna/i18n i18n report   # list unused / redundant keys
 *   pnpm --filter @hosanna/i18n i18n prune    # delete unused app-overlay keys
 *   pnpm --filter @hosanna/i18n i18n dedupe   # move keys shared by both apps
 *   pnpm --filter @hosanna/i18n i18n check    # CI: fail when unused keys exist
 *
 * App locale files are overlays merged on top of `@hosanna/i18n` shared
 * messages. A key is "used" when a source file references it literally, as a
 * plural base (`tc("x")`), or through a template-literal prefix
 * (`t(\`section.${value}\`)` keeps every `section.*` key).
 */

import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { deepMerge, lookup } from "../src/index";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../../..");

type Dict = Record<string, unknown>;
type Flat = Map<string, unknown>;

const APP_SCOPES = {
  planning: {
    locales: "apps/planning/src/lib/i18n/locales",
    sources: ["apps/planning/src"],
    sharedSources: true,
  },
  studio: {
    locales: "apps/studio/src/lib/i18n/locales",
    sources: ["apps/studio/src"],
    sharedSources: true,
  },
  auth: {
    locales: "apps/auth/locales/ui",
    sources: ["apps/auth"],
    sharedSources: true,
  },
  saas: {
    locales: "apps/saas/src/lib/i18n/locales",
    sources: ["apps/saas/src"],
    sharedSources: true,
  },
} as const;

type ScopeName = keyof typeof APP_SCOPES;
type Language = "pt" | "en" | "es";
const LANGUAGES: Language[] = ["pt", "en", "es"];

const isPlainObject = (value: unknown): value is Dict =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const isPlural = (value: unknown): value is { one: string; other: string } =>
  isPlainObject(value) && typeof value.one === "string" && typeof value.other === "string";

function flatten(dict: Dict, prefix = "", out: Flat = new Map()): Flat {
  for (const [key, value] of Object.entries(dict)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isPlural(value)) {
      out.set(path, value);
    } else if (isPlainObject(value)) {
      flatten(value, path, out);
    } else {
      out.set(path, value);
    }
  }
  return out;
}

function deletePath(dict: Dict, path: string): void {
  const parts = path.split(".");
  const parents: Dict[] = [dict];
  for (const part of parts.slice(0, -1)) {
    const next = parents[parents.length - 1][part];
    if (!isPlainObject(next)) return;
    parents.push(next);
  }
  delete parents[parents.length - 1][parts[parts.length - 1]];
  for (let i = parents.length - 1; i > 0; i -= 1) {
    if (Object.keys(parents[i]).length === 0) {
      delete parents[i - 1][parts[i - 1]];
    } else {
      break;
    }
  }
}

function setPath(dict: Dict, path: string, value: unknown): void {
  const parts = path.split(".");
  let node = dict;
  for (const part of parts.slice(0, -1)) {
    const next = node[part];
    if (!isPlainObject(next)) {
      node[part] = {};
    }
    node = node[part] as Dict;
  }
  node[parts[parts.length - 1]] = value;
}

function walkFiles(root: string, out: string[] = []): string[] {
  for (const entry of readdirSync(root)) {
    if (
      [
        "node_modules",
        "dist",
        "coverage",
        "build",
        ".turbo",
        ".next",
        ".vite",
        ".vercel",
        ".cache",
        "test",
        "tests",
        "__tests__",
      ].includes(entry)
    ) {
      continue;
    }
    const full = join(root, entry);
    const stats = statSync(full);
    if (stats.isDirectory()) {
      walkFiles(full, out);
    } else if (
      /\.(ts|tsx)$/.test(entry) &&
      !entry.endsWith(".d.ts") &&
      !/\.(test|spec)\.tsx?$/.test(entry)
    ) {
      out.push(full);
    }
  }
  return out;
}

function isLocaleSource(file: string): boolean {
  const rel = relative(ROOT, file);
  if (rel.startsWith("packages/i18n/src/messages/")) return true;
  if (rel.startsWith("packages/i18n/scripts/")) return true;
  if (rel.startsWith("apps/auth/locales/")) return true;
  if (/\/locales\//.test(rel)) return true;
  if (/^packages\/(logos-ai|chordpro)\/src\/i18n\//.test(rel)) return true;
  return false;
}

interface Usage {
  literals: Set<string>;
  prefixes: Set<string>;
}

function collectUsage(files: string[]): Usage {
  const literals = new Set<string>();
  const prefixes = new Set<string>();

  for (const file of files) {
    const text = readFileSync(file, "utf8");

    for (const match of text.matchAll(/"((?:\\.|[^"\\])*)"/g)) {
      literals.add(match[1]);
    }
    for (const match of text.matchAll(/'((?:\\.|[^'\\])*)'/g)) {
      literals.add(match[1]);
    }

    for (const match of text.matchAll(/`([^`]*)`/g)) {
      const body = match[1];
      const templateIndex = body.indexOf("${");
      if (templateIndex === -1) {
        literals.add(body);
      } else {
        const prefix = body.slice(0, templateIndex);
        if (prefix.includes(".")) prefixes.add(prefix);
      }
    }
  }

  return { literals, prefixes };
}

function usedKeys(keys: string[], pluralKeys: Set<string>, usage: Usage): Set<string> {
  const used = new Set<string>();
  for (const key of keys) {
    if (usage.literals.has(key)) {
      used.add(key);
      continue;
    }
    if (pluralKeys.has(key)) {
      if (usage.literals.has(`${key}.one`) || usage.literals.has(`${key}.other`)) {
        used.add(key);
        continue;
      }
    }
    for (const prefix of usage.prefixes) {
      if (key.startsWith(prefix)) {
        used.add(key);
        break;
      }
    }
  }
  return used;
}

interface CallKey {
  key: string;
  plural: boolean;
  prefix: boolean;
}

function collectCallKeys(files: string[]): CallKey[] {
  const found: CallKey[] = [];

  for (const file of files) {
    const text = readFileSync(file, "utf8");

    const add = (fn: string, raw: string, prefix: boolean) => {
      if (raw.includes("${")) return;
      found.push({ key: raw, plural: fn === "tc", prefix });
    };

    for (const match of text.matchAll(/\b(t|tc)\(\s*"((?:\\.|[^"\\])*)"/g)) {
      add(match[1], match[2], false);
    }
    for (const match of text.matchAll(/\b(t|tc)\(\s*'((?:\\.|[^'\\])*)'/g)) {
      add(match[1], match[2], false);
    }
    for (const match of text.matchAll(/\b(t|tc)\(\s*`([^`]*)`/g)) {
      const body = match[2];
      const interpolation = body.indexOf("${");
      if (interpolation === -1) add(match[1], body, false);
      else add(match[1], body.slice(0, interpolation), true);
    }
  }

  return found;
}

async function loadModule<T = Dict>(relativePath: string): Promise<T> {
  const url = pathToFileURL(join(ROOT, relativePath)).href;
  return (await import(url)) as T;
}

async function loadScope(name: ScopeName): Promise<Record<Language, Dict>> {
  const dir = APP_SCOPES[name].locales;
  const result = {} as Record<Language, Dict>;
  for (const language of LANGUAGES) {
    const mod = await loadModule<Record<string, Dict>>(`${dir}/${language}.ts`);
    result[language] = mod[language];
  }
  return result;
}

async function loadSharedBase(): Promise<Record<Language, Dict>> {
  const result = {} as Record<Language, Dict>;
  for (const language of LANGUAGES) {
    const mod = await loadModule<Record<string, Dict>>(
      `packages/i18n/src/messages/${language}.ts`,
    );
    result[language] = mod[`shared${language[0].toUpperCase()}${language.slice(1)}`];
  }
  return result;
}

async function loadWorkspace(): Promise<Record<Language, Dict>> {
  try {
    const mod = await loadModule<Record<string, Dict>>("packages/i18n/src/messages/workspace.ts");
    return {
      pt: mod.workspacePt ?? {},
      en: mod.workspaceEn ?? {},
      es: mod.workspaceEs ?? {},
    };
  } catch {
    return { pt: {}, en: {}, es: {} };
  }
}

async function loadLogosAi(): Promise<Record<Language, Dict>> {
  try {
    const mod = await loadModule<{ logosAiMessages: Record<Language, Dict> }>(
      "packages/logos-ai/src/i18n/index.ts",
    );
    return mod.logosAiMessages;
  } catch {
    return { pt: {}, en: {}, es: {} };
  }
}

function scopeFiles(name: ScopeName): string[] {
  const scope = APP_SCOPES[name];
  const files = scope.sources.flatMap((source) => walkFiles(join(ROOT, source)));
  const shared = walkFiles(join(ROOT, "packages"));
  const api = walkFiles(join(ROOT, "apps/api/src"));
  return [...files, ...shared, ...api].filter((file) => !isLocaleSource(file));
}

function valuesEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

function serialize(value: unknown, indent = 0): string {
  const pad = "  ".repeat(indent);
  const inner = "  ".repeat(indent + 1);

  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    const items = value.map((item) => `${inner}${serialize(item, indent + 1)}`);
    return `[\n${items.join(",\n")},\n${pad}]`;
  }

  if (isPlainObject(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) return "{}";
    const lines = entries.map(([key, child]) => {
      const name = IDENTIFIER.test(key) ? key : JSON.stringify(key);
      return `${inner}${name}: ${serialize(child, indent + 1)}`;
    });
    return `{\n${lines.join(",\n")},\n${pad}}`;
  }

  return JSON.stringify(value);
}

function writeLocaleFile(file: string, dict: Dict): void {
  const text = readFileSync(file, "utf8");
  const match = /export const (\w+)(\s*:\s*typeof\s+\w+)? = [\s\S]*$/.exec(text);
  if (!match) {
    throw new Error(`Cannot locate exported dictionary in ${relative(ROOT, file)}`);
  }
  const prefix = text.slice(0, match.index);
  const annotation = match[2] ?? "";
  writeFileSync(file, `${prefix}export const ${match[1]}${annotation} = ${serialize(dict)};\n`);
}

function writeWorkspace(dict: Record<Language, Dict>): void {
  const file = join(ROOT, "packages/i18n/src/messages/workspace.ts");
  const header = `/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/** Strings shared by Studio and Planning, merged into the cross-app messages. */
export const workspacePt = ${serialize(dict.pt)};

export const workspaceEn: typeof workspacePt = ${serialize(dict.en)};

export const workspaceEs: typeof workspacePt = ${serialize(dict.es)};
`;
  writeFileSync(file, header);
}

interface Report {
  scope: ScopeName;
  unused: string[];
  redundant: string[];
  missing: string[];
  total: number;
}

function isResolvable(dict: unknown, call: CallKey): boolean {
  if (call.prefix) {
    const prefix = call.key.replace(/\.$/, "");
    if (!prefix) return true;
    return lookup(dict, prefix) !== undefined;
  }

  const value = lookup(dict, call.key);
  if (value === undefined) return false;
  if (call.plural) return isPlural(value);
  return typeof value === "string" || isPlural(value);
}

async function analyze(name: ScopeName): Promise<{
  locales: Record<Language, Dict>;
  report: Report;
  usage: Usage;
  shared: Record<Language, Dict>;
}> {
  const locales = await loadScope(name);
  const shared = await loadSharedBase();
  const logosAi = await loadLogosAi();
  const workspace = await loadWorkspace();
  const files = scopeFiles(name);
  const usage = collectUsage(files);
  const flat = flatten(locales.pt);
  const pluralKeys = new Set(
    [...flat.entries()].filter(([, value]) => isPlural(value)).map(([key]) => key),
  );
  const used = usedKeys([...flat.keys()], pluralKeys, usage);

  const sharedFlat = flatten(shared.pt);
  const workspaceFlat = flatten(workspace.pt);

  const unused = [...flat.keys()].filter((key) => !used.has(key));
  const redundant = [...flat.keys()].filter((key) => {
    if (!used.has(key)) return false;
    const inBase = sharedFlat.get(key);
    const inWorkspace = workspaceFlat.get(key);
    const value = flat.get(key);
    return (
      (inBase !== undefined && valuesEqual(inBase, value)) ||
      (inWorkspace !== undefined && valuesEqual(inWorkspace, value))
    );
  });

  const merged = { pt: deepMerge(shared.pt, logosAi.pt, locales.pt) };
  const missing = [
    ...new Set(
      collectCallKeys(files)
        .filter((call) => !isResolvable(merged.pt, call))
        .map((call) => call.key),
    ),
  ].sort();

  return {
    locales,
    usage,
    shared,
    report: { scope: name, unused, redundant, missing, total: flat.size },
  };
}

function printReport(reports: Report[]): void {
  for (const report of reports) {
    console.log(
      `\n${report.scope}: ${report.total} overlay keys, ${report.unused.length} unused, ${report.redundant.length} redundant, ${report.missing.length} missing`,
    );
    for (const key of report.unused) console.log(`  unused     ${key}`);
    for (const key of report.redundant) console.log(`  redundant  ${key}`);
    for (const key of report.missing) console.log(`  missing    ${key}`);
  }
}

async function reportCommand(): Promise<void> {
  const names = (process.argv[3] ? [process.argv[3]] : ["planning", "studio"]) as ScopeName[];
  const reports = await Promise.all(names.map(async (name) => (await analyze(name)).report));
  printReport(reports);
}

async function pruneCommand(): Promise<void> {
  const names = (process.argv[3] ? [process.argv[3]] : ["planning", "studio"]) as ScopeName[];
  for (const name of names) {
    const { locales, report } = await analyze(name);
    const removable = new Set([...report.unused, ...report.redundant]);
    for (const language of LANGUAGES) {
      for (const key of removable) deletePath(locales[language], key);
      writeLocaleFile(
        join(ROOT, APP_SCOPES[name].locales, `${language}.ts`),
        locales[language],
      );
    }
    console.log(`${name}: removed ${removable.size} keys from the app overlay`);
  }
}

async function dedupeCommand(): Promise<void> {
  const names: ScopeName[] = ["planning", "studio"];
  const analyses = await Promise.all(names.map((name) => analyze(name)));
  const [planning, studio] = analyses;
  const shared = await loadSharedBase();
  const workspace = await loadWorkspace();

  const sharedFlat = flatten(shared.pt);
  const workspaceFlat = flatten(workspace.pt);
  const planningFlat = flatten(planning.locales.pt);
  const studioFlat = flatten(studio.locales.pt);

  const planningUsed = usedKeys(
    [...planningFlat.keys()],
    new Set([...planningFlat].filter(([, v]) => isPlural(v)).map(([k]) => k)),
    planning.usage,
  );
  const studioUsed = usedKeys(
    [...studioFlat.keys()],
    new Set([...studioFlat].filter(([, v]) => isPlural(v)).map(([k]) => k)),
    studio.usage,
  );

  const moved: string[] = [];
  const conflicts: string[] = [];

  for (const key of planningFlat.keys()) {
    if (!studioFlat.has(key)) continue;
    if (!planningUsed.has(key) || !studioUsed.has(key)) continue;

    const values = {
      pt: planningFlat.get(key),
      en: flatten(planning.locales.en).get(key),
      es: flatten(planning.locales.es).get(key),
    };
    const studioValues = {
      pt: studioFlat.get(key),
      en: flatten(studio.locales.en).get(key),
      es: flatten(studio.locales.es).get(key),
    };

    if (
      !valuesEqual(values.pt, studioValues.pt) ||
      !valuesEqual(values.en, studioValues.en) ||
      !valuesEqual(values.es, studioValues.es)
    ) {
      conflicts.push(key);
      continue;
    }

    const existing = sharedFlat.get(key) ?? workspaceFlat.get(key);
    if (existing !== undefined && !valuesEqual(existing, values.pt)) {
      conflicts.push(key);
      continue;
    }

    setPath(workspace.pt, key, values.pt);
    setPath(workspace.en, key, values.en);
    setPath(workspace.es, key, values.es);
    deletePath(planning.locales.pt, key);
    deletePath(planning.locales.en, key);
    deletePath(planning.locales.es, key);
    deletePath(studio.locales.pt, key);
    deletePath(studio.locales.en, key);
    deletePath(studio.locales.es, key);
    moved.push(key);
  }

  writeWorkspace(workspace);
  for (const name of names) {
    for (const language of LANGUAGES) {
      writeLocaleFile(
        join(ROOT, APP_SCOPES[name].locales, `${language}.ts`),
        analyses[names.indexOf(name)].locales[language],
      );
    }
  }

  console.log(`Moved ${moved.length} shared keys into @hosanna/i18n workspace messages.`);
  if (conflicts.length > 0) {
    console.log(`Skipped ${conflicts.length} keys with conflicting values:`);
    for (const key of conflicts) console.log(`  conflict   ${key}`);
  }
}

async function sharedReportCommand(): Promise<void> {
  const files = [...walkFiles(join(ROOT, "apps")), ...walkFiles(join(ROOT, "packages"))].filter(
    (file) => !isLocaleSource(file),
  );
  const usage = collectUsage(files);
  const shared = await loadSharedBase();
  const flat = flatten(shared.pt);
  const pluralKeys = new Set(
    [...flat.entries()].filter(([, value]) => isPlural(value)).map(([key]) => key),
  );
  const used = usedKeys([...flat.keys()], pluralKeys, usage);
  const unused = [...flat.keys()].filter((key) => !used.has(key)).sort();

  const groups = new Map<string, number>();
  for (const key of unused) {
    const group = key.split(".")[0];
    groups.set(group, (groups.get(group) ?? 0) + 1);
  }

  console.log(`\nshared: ${flat.size} keys, ${unused.length} unused`);
  for (const [group, count] of [...groups.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${group}: ${count}`);
  }
  for (const key of unused) console.log(`  unused     ${key}`);
}

async function checkCommand(): Promise<void> {
  const names = (process.argv[3] ? [process.argv[3]] : ["planning", "studio"]) as ScopeName[];
  const reports = await Promise.all(names.map(async (name) => (await analyze(name)).report));
  const failing = reports.filter(
    (report) => report.unused.length > 0 || report.missing.length > 0,
  );
  if (failing.length > 0) {
    printReport(failing);
    process.exitCode = 1;
    return;
  }
  console.log("All app locale overlay keys are used, and every t() key resolves.");
}

async function formatCommand(): Promise<void> {
  const names: ScopeName[] = ["planning", "studio"];
  for (const name of names) {
    const locales = await loadScope(name);
    for (const language of LANGUAGES) {
      writeLocaleFile(join(ROOT, APP_SCOPES[name].locales, `${language}.ts`), locales[language]);
    }
  }
  writeWorkspace(await loadWorkspace());
  console.log("Formatted app locale overlays and workspace messages.");
}

const command = process.argv[2] ?? "report";
const commands: Record<string, () => Promise<void>> = {
  report: reportCommand,
  prune: pruneCommand,
  dedupe: dedupeCommand,
  check: checkCommand,
  format: formatCommand,
  shared: sharedReportCommand,
};

if (!commands[command]) {
  console.error(
    `Unknown command "${command}". Use report, prune, dedupe, check, format, or shared.`,
  );
  process.exit(1);
}

await commands[command]();
