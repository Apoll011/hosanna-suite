// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { topic } from "../src/docs/topics/chordpro.doc.js";
import { CHORDPRO_DIRECTIVE_GROUPS } from "../src/docs/data/chordpro-directives.js";
import { CHORDPRO_LINT_BLOCK } from "../src/docs/data/chordpro-linter.js";
import { CHORDPRO_SNIPPET_BLOCKS } from "../src/docs/data/chordpro-snippets.js";

const LOCALES = ["pt", "en", "es"] as const;

function assertLocalized(value: unknown, path: string): void {
  assert.ok(value && typeof value === "object", `${path} should be an object`);
  const record = value as Record<string, unknown>;
  for (const locale of LOCALES) {
    assert.equal(typeof record[locale], "string", `${path}.${locale} should be a string`);
    assert.ok(
      (record[locale] as string).trim().length > 0,
      `${path}.${locale} should not be empty`,
    );
  }
}

function walkLocalized(value: unknown, path: string, visit: (value: object, path: string) => void) {
  if (!value || typeof value !== "object") return;
  const keys = Object.keys(value);
  if (keys.length === LOCALES.length && LOCALES.every((locale) => keys.includes(locale))) {
    visit(value, path);
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    walkLocalized(child, `${path}.${key}`, visit);
  }
}

const REQUIRED_DIRECTIVES = [
  "title",
  "subtitle",
  "artist",
  "composer",
  "lyricist",
  "translator",
  "arranger",
  "album",
  "year",
  "copyright",
  "song_number",
  "ccli",
  "youtube",
  "key_note",
  "tags",
  "meta",
  "duration",
  "key",
  "original_key",
  "capo",
  "key_shift",
  "tempo",
  "time",
  "comment",
  "comment_italic",
  "comment_box",
  "start_of_verse",
  "end_of_verse",
  "start_of_chorus",
  "end_of_chorus",
  "start_of_bridge",
  "end_of_bridge",
  "chorus",
  "verse",
  "bridge",
  "repeat",
  "new_song",
  "start_of_version",
  "end_of_version",
  "start_of_tab",
  "end_of_tab",
  "start_of_grid",
  "end_of_grid",
  "start_of_part",
  "end_of_part",
  "start_of_outro",
  "end_of_outro",
  "start_of_lead",
  "end_of_lead",
  "start_of_refrain",
  "end_of_refrain",
  "start_of_middle",
  "end_of_middle",
  "new_page",
  "new_physical_page",
  "column_break",
  "define",
  "chord",
  "textfont",
  "textsize",
  "textcolor",
  "chordfont",
  "chordsize",
  "chordcolor",
  "tabfont",
  "tabsize",
  "gridfont",
  "gridsize",
  "pagetype",
  "x_*",
];

describe("docs content model", () => {
  it("declares a route-safe topic with unique section ids", () => {
    assert.match(topic.slug, /^[a-z0-9-]+$/);
    assert.ok(Number.isInteger(topic.order));
    assert.match(topic.updated, /^\d{4}-\d{2}-\d{2}$/);
    assertLocalized(topic.title, "topic.title");
    assertLocalized(topic.summary, "topic.summary");

    const ids = topic.sections.map((section) => section.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.includes("essenciais"));
    assert.ok(ids.includes("qualidade-e-analise"));
    for (const section of topic.sections) {
      assert.match(section.id, /^[a-z0-9-]+$/);
      assert.ok(section.blocks.length > 0);
    }
  });

  it("translates every label into PT, EN and ES", () => {
    walkLocalized(topic, "topic", (_value, path) => assertLocalized(_value, path));
  });

  it("documents every supported ChordPro directive with syntax, values and example", () => {
    const entries = CHORDPRO_DIRECTIVE_GROUPS.flatMap((group) => group.entries);
    const names = entries.map((entry) => entry.name);
    assert.equal(new Set(names).size, names.length);

    for (const name of REQUIRED_DIRECTIVES) {
      assert.ok(names.includes(name), `missing directive ${name}`);
    }

    for (const entry of entries) {
      assert.ok(entry.syntax.trim().length > 0, `${entry.name} syntax`);
      assert.ok(entry.values.trim().length > 0, `${entry.name} values`);
      assert.ok(entry.example.includes("{"), `${entry.name} example`);
      assertLocalized(entry.description, `${entry.name}.description`);
    }
  });

  it("covers every linter code with a fix", () => {
    assert.equal(CHORDPRO_LINT_BLOCK.kind, "table");
    if (CHORDPRO_LINT_BLOCK.kind !== "table") return;

    assert.equal(CHORDPRO_LINT_BLOCK.rows.length, 28);
    for (const row of CHORDPRO_LINT_BLOCK.rows) {
      assert.equal(row.length, 3);
      assert.match(String(row[0]), /^[a-z-]+$/);
    }
  });

  it("lists snippet triggers used by the editor", () => {
    const triggers = CHORDPRO_SNIPPET_BLOCKS.filter((block) => block.kind === "table").flatMap(
      (block) =>
        block.kind === "table" ? block.rows.map((row) => String(row[0]).split(" · ")) : [],
    );
    const names = new Set(triggers.flat());

    for (const trigger of ["!", "title", "t", "soc", "eoc", "cc", "grid", "||", "define", "np"]) {
      assert.ok(names.has(trigger), `missing snippet ${trigger}`);
    }
  });
});
