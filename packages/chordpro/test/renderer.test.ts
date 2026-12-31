// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { parseChordPro } from "../src/parser/parser";
import { ChordProRenderer } from "../src/renderer/index";

function render(source: string, props: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(
    React.createElement(ChordProRenderer, { song: parseChordPro(source), ...props }),
  );
}

describe("renderer — metadata", () => {
  it("renders title, subtitle, artist, and composer", () => {
    const html = render(
      [
        "{title: Grande é o Senhor}",
        "{subtitle: Versão comunitária}",
        "{artist: Example}",
        "{composer: Composer}",
      ].join("\n"),
    );
    assert.ok(html.includes("Grande é o Senhor"));
    assert.ok(html.includes("Versão comunitária"));
    assert.ok(html.includes("Example"));
    assert.ok(html.includes("Composer"));
  });

  it("pads duration seconds below ten", () => {
    const html = render("{title: T}\n{duration: 1:05}");
    assert.ok(html.includes("Duração: 1:05"));
    assert.ok(!html.includes("Duração: 1:5"));
  });

  it("renders a formatted duration with padded seconds", () => {
    const html = render("{title: T}\n{duration: 3:45}");
    assert.ok(html.includes("Duração: 3:45"));
  });

  it("falls back to 00:00 for a non-numeric duration", () => {
    const html = render("{title: T}\n{duration: soon}");
    assert.ok(html.includes("Duração: 00:00"));
  });

  it("renders the key note", () => {
    const html = render("{title: T}\n{key_note: Verso 4 modula para D}");
    assert.ok(html.includes("Nota de tom"));
    assert.ok(html.includes("Verso 4 modula para D"));
  });

  it("renders the key, tempo, time, and CCLI pills", () => {
    const html = render(
      "{title: T}\n{key: G}\n{tempo: 72}\n{time: 4/4}\n{ccli: 1234567}\n{song_number: 9}",
    );
    assert.ok(html.includes("Tom:"));
    assert.ok(html.includes("72 BPM"));
    assert.ok(html.includes("4/4"));
    assert.ok(html.includes("CCLI: 1234567"));
    assert.ok(html.includes("Nº 9"));
  });
});

describe("renderer — sections", () => {
  it("renders the part title", () => {
    const html = render("{start_of_part: Intro}\n[C] [G] [Am]\n{end_of_part}");
    assert.ok(html.includes('data-testid="part-section"'));
    assert.ok(html.includes("Intro"));
  });

  it("renders a named part inside a selected version", () => {
    const song = parseChordPro(
      "{title: T}\n{start_of_version: Acústico}\n{start_of_part: Intro acústica}\n[C]x\n{end_of_part}\n{end_of_version}",
    ).selectVariant("acustico");
    const html = renderToStaticMarkup(React.createElement(ChordProRenderer, { song }));
    assert.ok(html.includes("Intro acústica"));
  });

  it("renders a fallback part title for an unnamed part", () => {
    const html = render("{start_of_part}\nx\n{end_of_part}");
    assert.ok(html.includes("Parte"));
  });

  it("renders the part repeat badge", () => {
    const html = render("{start_of_part: Intro}\n[C]x\n{repeat: 3}\n{end_of_part}");
    assert.ok(html.includes("3x"));
  });

  it("renders verse, chorus, and bridge labels", () => {
    const html = render(
      [
        "{start_of_verse: Verso 1}",
        "[C]one",
        "{end_of_verse}",
        "{start_of_chorus: Refrão}",
        "[G]two",
        "{end_of_chorus}",
        "{start_of_bridge: Ponte}",
        "[Am]three",
        "{end_of_bridge}",
      ].join("\n"),
    );
    assert.ok(html.includes("Verso 1"));
    assert.ok(html.includes("Refrão"));
    assert.ok(html.includes("Ponte"));
  });

  it("renders a standalone comment box with its styled container", () => {
    const html = render(
      "{comment_box: Comentário em caixa}\n{start_of_verse}\nline\n{end_of_verse}",
    );
    assert.ok(html.includes("Comentário em caixa"));
    assert.ok(html.includes("border-l-4"));
    assert.ok(html.includes("bg-amber-100"));
  });

  it("renders a standalone comment box with each style", () => {
    for (const [style, className] of [
      ["warning", "bg-red-100"],
      ["success", "bg-emerald-100"],
      ["tip", "bg-sky-100"],
    ] as const) {
      const html = render(`{comment_box: Note|${style}}\nlyrics`);
      assert.ok(html.includes("Note"), style);
      assert.ok(html.includes(className), style);
    }
  });

  it("renders standalone italic comments with italics", () => {
    const html = render("{comment_italic: Comentário em itálico}\nlyrics");
    assert.ok(html.includes("Comentário em itálico"));
    assert.ok(html.includes("italic"));
  });

  it("renders a comment box inside a section", () => {
    const html = render("{start_of_verse}\nline\n{comment_box: Inside}\n{end_of_verse}");
    assert.ok(html.includes("Inside"));
    assert.ok(html.includes("border-l-4"));
  });

  it("renders an empty chorus recall as a hint", () => {
    const html = render("{chorus}");
    assert.ok(html.includes("Repete o refrão"));
  });

  it("renders the recalled chorus lines", () => {
    const html = render("{start_of_chorus}\n[C]remembered chorus\n{end_of_chorus}\n{chorus}");
    assert.ok(html.includes("remembered chorus"));
  });

  it("renders lyric text and chord names", () => {
    const html = render("{start_of_verse}\n[C]Amazing [G]grace\n{end_of_verse}");
    assert.ok(html.includes("Amazing"));
    assert.ok(html.includes("grace"));
    assert.ok(html.includes(">C<"));
    assert.ok(html.includes(">G<"));
  });

  it("anchors inline chords to the start of their lyric segment", () => {
    const html = render(
      "{start_of_verse}\nÓ Senhor, [C]Deus, a [F/C]Ti nós [C]vimos.\n{end_of_verse}",
    );
    assert.ok(html.includes("text-left"));
  });

  it("renders grid chords", () => {
    const html = render("{start_of_grid: Grid}\n| [C] | [G] |\n{end_of_grid}");
    assert.ok(html.includes("Grid"));
    assert.ok(html.includes(">C<"));
    assert.ok(html.includes(">G<"));
  });

  it("renders tab content verbatim", () => {
    const html = render("{start_of_tab: Solo}\ne|--0--|\nB|--1--|\n{end_of_tab}");
    assert.ok(html.includes("Solo"));
    assert.ok(html.includes("e|--0--|"));
    assert.ok(html.includes("B|--1--|"));
  });

  it("renders the new_song divider without section text", () => {
    const html = render("one\n{new_song}\ntwo");
    assert.ok(html.includes("one"));
    assert.ok(html.includes("two"));
  });

  it("renders comment text", () => {
    const html = render("{comment: production note}\nlyrics");
    assert.ok(html.includes("production note"));
  });

  it("renders comment box text", () => {
    const html = render("{comment_box: Watch the key change|warning}\nlyrics");
    assert.ok(html.includes("Watch the key change"));
  });

  it("renders a styled plain comment with the requested box", () => {
    const html = render("{comment: Softly|warning}\nlyrics");
    assert.ok(html.includes("Softly"));
    assert.ok(html.includes("bg-red-100"));
  });

  it("renders a styled plain comment using the style= form", () => {
    const html = render("{c: Note|style=tip}\nlyrics");
    assert.ok(html.includes("Note"));
    assert.ok(html.includes("bg-sky-100"));
  });

  it("renders a styled italic comment with italics inside the box", () => {
    const html = render("{comment_italic: Quiet|success}\nlyrics");
    assert.ok(html.includes("Quiet"));
    assert.ok(html.includes("bg-emerald-100"));
    assert.ok(html.includes("italic"));
  });

  it("applies the two-column layout class when requested", () => {
    const html = render("{start_of_verse}\nline\n{end_of_verse}", { twoColumnLayout: true });
    assert.ok(html.includes("columns-1"));
    assert.ok(html.includes("lg:columns-2"));
    assert.ok(html.includes("max-w-[1120px]"));
  });

  it("renders section navigation and anchors sections for longer songs", () => {
    const html = render(
      "{start_of_verse: Verso 1}\none\n{end_of_verse}\n{start_of_chorus: Refrão}\ntwo\n{end_of_chorus}",
    );
    assert.ok(html.includes('data-testid="chordpro-section-nav"'));
    assert.ok(html.includes('data-section-index="0"'));
    assert.ok(html.includes('data-section-index="1"'));
    assert.ok(html.includes('data-section-type="chorus"'));
    assert.ok(html.includes("Verso 1"));
    assert.ok(html.includes("Refrão"));
  });

  it("can hide the section navigation when requested", () => {
    const html = render(
      "{start_of_verse: Verso 1}\none\n{end_of_verse}\n{start_of_chorus: Refrão}\ntwo\n{end_of_chorus}",
      { showSectionNav: false },
    );
    assert.ok(!html.includes('data-testid="chordpro-section-nav"'));
  });

  it("wraps long lyric lines inside the reading column", () => {
    const html = render(
      "{start_of_verse: Verso 1}\n[C]Uma linha muito longa sem fim\n{end_of_verse}",
    );
    assert.ok(html.includes('data-testid="chordpro-content"'));
    assert.ok(html.includes("whitespace-pre-wrap"));
    assert.ok(html.includes("break-words"));
    assert.ok(html.includes("min-w-0 max-w-full"));
  });

  it("renders an empty document without throwing", () => {
    const html = render("");
    assert.ok(html.includes("Sem Título"));
  });
});
