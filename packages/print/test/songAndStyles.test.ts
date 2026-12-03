import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { LineAST, SongAST } from "@hosanna/chordpro";
import { safeParseSong } from "../src/parseSong";
import { buildSongBlocks } from "../src/songBlocks";
import {
  getTemplateFamilyInfo,
  isTemplateFamily,
  TEMPLATE_FAMILIES,
} from "../src/templateFamilies";
import {
  buildPageCss,
  documentStyleVars,
  ensurePrintStyles,
  PRINT_DOCUMENT_CSS,
  PRINT_SCREEN_CSS,
} from "../src/printStyles";
import { PRINT_BRAND_ACCENT } from "../src/brand";
import { DEFAULT_PRINT_OPTIONS } from "../src/options";

const lyrics = (text: string, chord?: string): LineAST =>
  ({ type: "lyrics", segments: [{ text, chord }] }) as LineAST;
const comment = (text: string): LineAST => ({ type: "comment", text }) as LineAST;
const empty = (): LineAST => ({ type: "empty" }) as LineAST;
const chordLine = (): LineAST => ({ type: "chord-section" }) as LineAST;

function song(sections: SongAST["sections"]): SongAST {
  return { metadata: {}, sections } as unknown as SongAST;
}

describe("safeParseSong", () => {
  it("parses content once and serves cached ASTs", () => {
    const content = "{title: Cached}\n[G]Hello";
    const first = safeParseSong(content);
    assert.ok(first);
    assert.equal(safeParseSong(content), first);
    assert.notEqual(safeParseSong(content, "explicit-key"), first);

    const second = safeParseSong("{title: Other}");
    assert.notEqual(second, first);
    const keyed = safeParseSong("{title: Third}", "explicit-key");
    assert.equal(safeParseSong("{title: Third}", "explicit-key"), keyed);
  });

  it("handles empty content and evicts old cache entries", () => {
    assert.ok(safeParseSong(""));
    for (let index = 0; index < 405; index += 1) {
      assert.ok(safeParseSong(`{title: Song ${index}}`));
    }
    assert.ok(safeParseSong("{title: Song 404}"));
  });
});

describe("buildSongBlocks", () => {
  it("splits stanzas, drops blanks, and numbers plain verses", () => {
    const blocks = buildSongBlocks(
      song([
        {
          type: "verse",
          lines: [lyrics("one"), empty(), empty(), lyrics("two"), empty(), empty()],
        },
      ]),
      { showChords: true },
    );

    assert.equal(blocks.length, 2);
    assert.deepEqual(
      blocks.map((block) => block.kind),
      ["verse", "verse"],
    );
    assert.equal(blocks[0]!.numbered, true);
    assert.equal(blocks[0]!.lines.length, 1);
  });

  it("strips chord-only sections when chords are hidden", () => {
    const sections = [
      {
        type: "verse",
        lines: [chordLine(), lyrics("words")],
      },
      {
        type: "tab",
        label: "Riff",
        repeat: "2x",
        lines: [lyrics("e|--0--")],
      },
    ] as SongAST["sections"];

    const withChords = buildSongBlocks(song(sections), { showChords: true });
    assert.deepEqual(
      withChords.map((block) => block.kind),
      ["verse", "tab"],
    );
    assert.equal(withChords[1]!.label, "Riff");
    assert.equal(withChords[1]!.repeat, "2x");

    const withoutChords = buildSongBlocks(song(sections), { showChords: false });
    assert.deepEqual(
      withoutChords.map((block) => block.kind),
      ["verse"],
    );
  });

  it("turns empty chorus sections into refs and reuses the last chorus label", () => {
    const blocks = buildSongBlocks(
      song([
        { type: "chorus", label: "Coro", lines: [lyrics("sing")] },
        { type: "verse", lines: [lyrics("verse")] },
        { type: "chorus", lines: [] },
      ]),
      { showChords: true },
    );

    assert.deepEqual(
      blocks.map((block) => [block.kind, block.label]),
      [
        ["chorus", "Coro"],
        ["verse", undefined],
        ["ref", "Coro"],
      ],
    );
  });

  it("classifies sections by their labels", () => {
    const blocks = buildSongBlocks(
      song([
        { type: "verse", lines: [comment("Coro"), lyrics("sing")] },
        { type: "verse", lines: [comment("Ponte"), lyrics("bridge")] },
        { type: "verse", lines: [comment("Estrofe 2"), lyrics("verse")] },
        { type: "section", label: "Refrão", lines: [lyrics("again")] },
      ] as SongAST["sections"]),
      { showChords: true },
    );

    assert.deepEqual(
      blocks.map((block) => block.kind),
      ["chorus", "bridge", "verse", "chorus"],
    );
    assert.equal(blocks[0]!.label, "Coro");
    assert.equal(blocks[1]!.label, "Ponte");
  });

  it("keeps a lone comment as a pending label for the next stanza", () => {
    const blocks = buildSongBlocks(
      song([
        { type: "verse", lines: [comment("Intro")] },
        { type: "verse", lines: [lyrics("first")] },
      ]),
      { showChords: true },
    );

    assert.equal(blocks[0]!.kind, "verse");
    assert.equal(blocks[0]!.label, "Intro");
  });

  it("emits divider, comment, grid, and bridge blocks", () => {
    const blocks = buildSongBlocks(
      song([
        { type: "new_song", lines: [] },
        { type: "comment", lines: [comment("Note one"), comment("Note two")] },
        { type: "grid", lines: [lyrics("| G | C |")] },
        { type: "bridge", label: "Bridge", lines: [lyrics("cross")] },
      ] as SongAST["sections"]),
      { showChords: true },
    );

    assert.deepEqual(
      blocks.map((block) => block.kind),
      ["divider", "comment", "grid", "bridge"],
    );
    assert.equal(blocks[1]!.lines.length, 2);
  });

  it("drops empty tabs and keeps labels from explicit section labels", () => {
    const blocks = buildSongBlocks(
      song([
        { type: "tab", lines: [empty()] },
        { type: "verse", label: "Verso 3", lines: [lyrics("three")] },
        { type: "verse", label: "Freeform", lines: [lyrics("free")] },
      ] as SongAST["sections"]),
      { showChords: true },
    );

    assert.equal(blocks.length, 2);
    assert.equal(blocks[0]!.numbered, true);
    assert.equal(blocks[1]!.numbered, false);
  });
});

describe("templateFamilies", () => {
  it("exposes presets and falls back to the first family", () => {
    assert.equal(TEMPLATE_FAMILIES.length, 8);
    const compact = getTemplateFamilyInfo("compact");
    assert.deepEqual(compact.presets, {
      density: "tight",
      twoColumnLayout: true,
      margins: "narrow",
    });
    assert.deepEqual(getTemplateFamilyInfo("nope" as never), TEMPLATE_FAMILIES[0]);
  });

  it("guards unknown family values", () => {
    assert.equal(isTemplateFamily("modern"), true);
    assert.equal(isTemplateFamily("hymnal"), true);
    assert.equal(isTemplateFamily("Modern"), false);
    assert.equal(isTemplateFamily(undefined), false);
    assert.equal(isTemplateFamily(42), false);
  });
});

describe("print styles", () => {
  it("builds page rules with a quoted footer and page numbers", () => {
    const css = buildPageCss(
      { paperSize: "letter", margins: "wide", showPageNumbers: true },
      'Grace "Church" \\ note',
    );
    assert.match(css, /size: 215\.9mm 279\.4mm/);
    assert.match(css, /margin: 18mm/);
    assert.match(css, /@bottom-left \{ content: "Grace \\"Church\\" \\\\ note"/);
    assert.match(css, /counter\(page\) " \/ " counter\(pages\)/);
    assert.match(css, /\.hp-footer \{ display: none !important; \}/);
  });

  it("omits the footer note and page numbers when not requested", () => {
    const css = buildPageCss({ paperSize: "a5", margins: "narrow", showPageNumbers: false }, "  ");
    assert.doesNotMatch(css, /@bottom-left/);
    assert.doesNotMatch(css, /@bottom-right/);
    assert.match(css, /@bottom-center \{ content: "Hosanna"/);
  });

  it("maps options to CSS variables in colour and greyscale", () => {
    const colour = documentStyleVars({
      fontSize: 15,
      paperSize: "a4",
      margins: "normal",
      useAccentColor: true,
    });
    assert.equal(colour["--hp-font-size"], "15px");
    assert.equal(colour["--hp-accent"], PRINT_BRAND_ACCENT);
    assert.equal(colour["--hp-paper-w"], "210mm");
    assert.equal(colour["--hp-margin"], "12mm");

    const mono = documentStyleVars({
      fontSize: 11,
      paperSize: "a5",
      margins: "narrow",
      useAccentColor: false,
    });
    assert.equal(mono["--hp-accent"], "#1a1d24");
    assert.equal(mono["--hp-chord"], "#1a1d24");
    assert.equal(mono["--hp-tint"], "#eef1f4");
    assert.equal(mono["--hp-margin"], "8mm");
  });

  it("injects and refreshes the style element once connected", () => {
    const created: Array<{ id: string; textContent: string }> = [];
    const existing = new Map<string, { id: string; textContent: string }>();
    const head = {
      appendChild: (node: { id: string; textContent: string }) => {
        existing.set(node.id, node);
        created.push(node);
      },
    };
    const documentStub = {
      getElementById: (id: string) => existing.get(id) ?? null,
      createElement: () => ({ id: "", textContent: "" }),
      head,
    };
    const original = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: documentStub,
    });
    try {
      ensurePrintStyles();
      assert.equal(created.length, 1);
      assert.equal(created[0]!.textContent, PRINT_DOCUMENT_CSS + PRINT_SCREEN_CSS);

      existing.clear();
      ensurePrintStyles();
      assert.equal(created.length, 2);

      created[1]!.textContent = "stale";
      ensurePrintStyles();
      assert.equal(created[1]!.textContent, PRINT_DOCUMENT_CSS + PRINT_SCREEN_CSS);
    } finally {
      if (original) Object.defineProperty(globalThis, "document", original);
      else delete (globalThis as { document?: unknown }).document;
    }
  });

  it("is a no-op without a document", () => {
    assert.doesNotThrow(() => ensurePrintStyles());
  });

  it("has a default options object with the expected shape", () => {
    assert.equal(DEFAULT_PRINT_OPTIONS.templateFamily, "modern");
    assert.equal(DEFAULT_PRINT_OPTIONS.fontSize, 13);
    assert.equal(DEFAULT_PRINT_OPTIONS.showPageNumbers, true);
  });
});
