import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { AgendaEvent, Collection, Folder, Service, Song } from "@hosanna/workspace-data/types";
import { DEFAULT_PRINT_OPTIONS, toOrgPrintSettings } from "../src/options";
import type { PrintBrand, PrintItem, PrintOptions } from "../src/types";
import { PrintRuntimeProvider, type PrintRuntime } from "../src/runtime";
import { PrintDocument } from "../src/templates/PrintDocument";
import { PrintOptionsPanel } from "../src/PrintOptionsPanel";
import { TemplatePicker } from "../src/TemplatePicker";
import { PrintModal } from "../src/PrintModal";
import { ChordProPreviewSettings } from "../src/ChordProSettings";
import { PrintSongBody } from "../src/templates/PrintSongBody";
import { SongCredit, TemplateFooter } from "../src/templates/TemplateFooter";
import { TemplateHeader } from "../src/templates/TemplateHeader";
import { formatPrintDate, parseClockToMinutes } from "../src/templates/ServicePrintView";
import type { SongBlock } from "../src/songBlocks";
import type { LineAST } from "@hosanna/chordpro";

const h = React.createElement;
(globalThis as { React?: typeof React }).React = React;

const brand: PrintBrand = {
  churchName: "Grace Church",
  churchShortName: "GC",
  churchLogo: "https://example.com/logo.png",
  accentColor: "#0284c7",
  locale: "en-US",
};

function makeRuntime(overrides: Partial<PrintRuntime> = {}): PrintRuntime {
  return {
    t: (key, vars) => (vars ? `${key}:${JSON.stringify(vars)}` : key),
    tc: (key, count) => `${key}:${count}`,
    language: "en",
    locale: "en-US",
    organization: {
      name: "Grace Church",
      slug: "grace",
      logo: "https://example.com/logo.png",
      metadata: { shortName: "GC" },
    },
    agendaEvents: [],
    responsibilityCategories: [],
    usualStartTime: "09:30",
    printDefaults: {
      defaults: toOrgPrintSettings(DEFAULT_PRINT_OPTIONS),
      canSave: true,
      save: async () => {},
    },
    loadSongPitchOverlay: () => null,
    showToast: () => {},
    track: () => {},
    ...overrides,
  };
}

function render(node: React.ReactElement, runtime: PrintRuntime = makeRuntime()): string {
  return renderToStaticMarkup(h(PrintRuntimeProvider, { value: runtime, children: node }));
}

const song = (overrides: Partial<Song> = {}): Song => ({
  id: "song-1",
  title: "Amazing Grace",
  artist: "John Newton",
  song_number: 7,
  content: [
    "{title: Amazing Grace}",
    "{subtitle: Hymn}",
    "{key: G}",
    "{capo: 2}",
    "{tempo: 72}",
    "{time: 3/4}",
    "",
    "{c: Verso 1}",
    "[G]Amazing [C]grace how [G]sweet the sound",
    "",
    "{soc: Coro}",
    "[D]I once was [G]lost",
    "{eoc}",
  ].join("\n"),
  path: "",
  tags: [],
  createdAt: "",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

const songB = song({ id: "song-2", title: "Holy Holy Holy", song_number: null });
const folder = { id: "folder-1", name: "Hymns", songCount: 2 } as Folder;
const collection = {
  id: "collection-1",
  name: "Sunday Set",
  description: "A collection used on Sunday mornings.",
} as Collection;

const service = {
  id: "service-1",
  name: "Sunday Morning",
  date: "2026-03-01",
  archived: false,
  notes: "Arrive early for sound check.",
  elements: [
    { id: "e1", type: "welcome", title: "Welcome", duration: 300 },
    {
      id: "e2",
      type: "scripture",
      title: "Psalm 23",
      passage: "Psalm 23:1-6",
      content: "The Lord is my shepherd.",
      duration: 120,
    },
    { id: "e3", type: "song", title: "Amazing Grace", songId: "song-1", duration: 240 },
    { id: "e4", type: "song", title: "Amazing Grace (reprise)", songId: "song-1" },
    { id: "e5", type: "message", title: "Sermon", notes: "Keep it short.", duration: 1800 },
    { id: "e6", type: "announcement", title: "Notices", content: "Youth night" },
    { id: "e7", type: "custom", title: "Moment" },
  ],
} as unknown as Service;

const event = {
  id: "event-1",
  date: "2026-03-01",
  title: "Rehearsal",
  type: "Rehearsal",
  time: "19:30",
  durationMinutes: 0,
  location: "Sanctuary",
  notes: "Bring charts.",
  linkedServiceId: "service-1",
  responsibilities: [
    {
      id: "r1",
      definitionId: "worship",
      assignees: [{ type: "member", memberId: "a1" }],
      source: "manual",
      status: "pending",
    },
    { id: "r2", definitionId: "unknown", assignees: [], source: "manual", status: "pending" },
  ],
  reminder: { enabled: false, label: "" },
} as AgendaEvent;

const categories = [{ id: "worship", label: "Worship", icon: "music", color: "blue" }] as never;

const options: PrintOptions = { ...DEFAULT_PRINT_OPTIONS };

describe("PrintDocument", () => {
  it("renders a songbook index and both songs", () => {
    const html = render(
      h(PrintDocument, {
        items: [
          { type: "song", data: song() },
          { type: "song", data: songB },
        ] as PrintItem[],
        title: "Hymn Book",
        options: { ...options, showChords: true },
        brand,
      }),
    );

    assert.match(html, /hp-sheet--index/);
    assert.match(html, /Hymn Book/);
    assert.match(html, /hp-index-row/);
    assert.match(html, /Amazing Grace/);
    assert.match(html, /Holy Holy Holy/);
    assert.match(html, /hp-sheet--song/);
    assert.match(html, /hp-song/);
    assert.match(html, /hp-meta/);
    assert.match(html, /hp-chord/);
  });

  it("renders a cover plus mixed batch items", () => {
    const items: PrintItem[] = [
      { type: "song", data: song() },
      { type: "folder", data: folder, songs: [song(), songB] },
      { type: "collection", data: collection, songs: [] },
      { type: "service", data: service, songs: [song()] },
      { type: "event", data: event, categories },
    ];
    const html = render(
      h(PrintDocument, {
        items,
        title: "Sunday Pack",
        options: { ...options, includeSongs: true },
        brand,
      }),
      makeRuntime({
        organization: {
          name: "Grace Church",
          slug: "grace",
          logo: "https://example.com/logo.png",
          metadata: { shortName: "GC" },
          members: [{ id: "a1", user: { name: "Ada" } }],
        },
      }),
    );

    assert.match(html, /hp-sheet--cover/);
    assert.match(html, /Sunday Pack/);
    assert.match(html, /hp-index--dense|hp-index/);
    assert.match(html, /Hymns/);
    assert.match(html, /Sunday Set/);
    assert.match(html, /A collection used on Sunday mornings/);
    assert.match(html, /hp-sheet--service/);
    assert.match(html, /Sunday Morning/);
    assert.match(html, /hp-sheet--event/);
    assert.match(html, /Rehearsal/);
    assert.match(html, /Worship/);
    assert.match(html, /Ada/);
    assert.match(html, /Bring charts/);
    assert.match(html, /hp-empty/);
  });

  it("packs consecutive songs onto shared pages", () => {
    const html = render(
      h(PrintDocument, {
        items: [
          { type: "song", data: song() },
          { type: "song", data: songB },
          { type: "song", data: song({ id: "song-3", title: "Third" }) },
        ],
        options: { ...options, pageBreakBetweenItems: false },
        brand,
      }),
    );

    assert.match(html, /hp-song-pack/);
    assert.equal((html.match(/hp-sheet--packed/g) ?? []).length, 3);
    assert.equal((html.match(/hp-footer-left/g) ?? []).length, 2);
  });

  it("omits church identity and metadata when disabled", () => {
    const html = render(
      h(PrintDocument, {
        items: [{ type: "song", data: song() }],
        options: {
          ...options,
          showChurchHeader: false,
          showMetadata: false,
          showChords: false,
          includeSongs: false,
          customFooter: "Prepared for Sunday",
        },
        brand,
      }),
    );

    assert.doesNotMatch(html, /Grace Church/);
    assert.doesNotMatch(html, /hp-meta/);
    assert.doesNotMatch(html, /hp-line--chords/);
    assert.match(html, /Prepared for Sunday/);
  });
});

describe("PrintSongBody", () => {
  it("renders every supported line and block kind", () => {
    const lines: LineAST[] = [
      { type: "empty" } as LineAST,
      { type: "comment", text: "Note" } as LineAST,
      { type: "comment_italic", text: "Aside" } as LineAST,
      { type: "comment_box", text: "Callout", style: "warning" } as LineAST,
      { type: "tab", text: "e|--0--" } as LineAST,
      {
        type: "chord-section",
        measures: [{ chords: [], endBarline: "|" }],
        segments: [{ text: "| G | C |" }],
      } as unknown as LineAST,
      {
        type: "chord-section",
        startBarline: "|",
        measures: [{ chords: [{ chord: "G" }], endBarline: "|" }, { chords: [{ chord: "C" }] }],
      } as unknown as LineAST,
      {
        type: "lyrics",
        segments: [{ text: "plain" }, { chord: "G", text: "" }],
      } as unknown as LineAST,
    ];
    const blocks: SongBlock[] = [
      { kind: "divider", lines: [] },
      { kind: "ref", label: "Coro", repeat: "2x", lines: [] },
      { kind: "comment", lines: [{ type: "comment", text: "Block note" } as LineAST] },
      { kind: "tab", lines: [{ type: "tab", text: "e|--0--" } as LineAST] },
      {
        kind: "verse",
        label: "Verso 1",
        numbered: true,
        lines,
      },
      {
        kind: "verse",
        label: "Coro",
        lines: [{ type: "lyrics", segments: [] } as unknown as LineAST],
      },
      { kind: "bridge", lines: [] },
      { kind: "grid", lines: [] },
      { kind: "chorus", lines: [] },
    ];

    const html = render(
      h(PrintSongBody, {
        blocks,
        showChords: true,
        showLabels: true,
        twoColumns: true,
      }),
    );

    assert.match(html, /hp-cols-2/);
    assert.match(html, /hp-divider/);
    assert.match(html, /hp-ref-note/);
    assert.match(html, /hp-callout--warning/);
    assert.match(html, /hp-tab/);
    assert.match(html, /hp-grid-line/);
    assert.match(html, /hp-measure/);
    assert.match(html, /hp-bar/);
    assert.match(html, /hp-section--numbered/);
    assert.match(html, /hp-section-label/);
  });
});

describe("headers and footers", () => {
  it("shows church identity, logo, title, subtitle, and badge", () => {
    const html = render(
      h(TemplateHeader, {
        title: "Amazing Grace",
        subtitle: "Hymn",
        badge: "No. 7",
        options,
        brand,
      }),
    );
    assert.match(html, /Grace Church/);
    assert.match(html, /hp-logo/);
    assert.match(html, /Amazing Grace/);
    assert.match(html, /Hymn/);
    assert.match(html, /No\. 7/);
  });

  it("hides the header identity and logo per options and props", () => {
    const html = render(
      h(TemplateHeader, {
        title: "Song",
        options: { ...options, showChurchLogo: false },
        brand,
        showChurchIdentity: false,
      }),
    );
    assert.doesNotMatch(html, /Grace Church/);
    assert.doesNotMatch(html, /hp-logo/);

    const shortOnly = render(
      h(TemplateHeader, {
        title: "Song",
        options: { ...options, showChurchHeader: true },
        brand: { ...brand, churchName: "" },
      }),
    );
    assert.match(shortOnly, /GC/);
  });

  it("uses custom footers and church name fallback, plus song credits", () => {
    const custom = render(
      h(TemplateFooter, { options: { ...options, customFooter: "Custom" }, brand }),
    );
    assert.match(custom, /Custom/);
    const fallback = render(h(TemplateFooter, { options, brand }));
    assert.match(fallback, /Grace Church/);
    assert.equal(render(h(SongCredit, {})), "");
    const credit = render(h(SongCredit, { ccli: "12345", copyright: "Public Domain" }));
    assert.match(credit, /CCLI 12345/);
    assert.match(credit, /Public Domain/);
  });
});

describe("date helpers", () => {
  it("formats service dates and invalid values", () => {
    assert.equal(formatPrintDate("", "en-US"), "");
    assert.equal(formatPrintDate("not-a-date", "en-US"), "not-a-date");
    assert.match(formatPrintDate("2026-03-01", "en-US"), /March/);
  });

  it("parses clock strings strictly", () => {
    assert.equal(parseClockToMinutes("09:30"), 570);
    assert.equal(parseClockToMinutes("9:05"), 545);
    assert.equal(parseClockToMinutes(" 23:59:00 "), 1439);
    assert.equal(parseClockToMinutes(""), null);
    assert.equal(parseClockToMinutes("24:00"), null);
    assert.equal(parseClockToMinutes("12:60"), null);
    assert.equal(parseClockToMinutes("noon"), null);
  });
});

describe("options panel and picker", () => {
  it("renders all groups in sidebar and wide layouts", () => {
    const noop = () => {};
    const full = render(
      h(PrintOptionsPanel, {
        options: { ...options, includeSongs: true, showChurchHeader: true },
        onChange: noop,
        brand,
        context: { hasSongs: true, hasSongContainers: true, canPageBreak: true },
        layout: "wide",
      }),
    );
    assert.match(full, /print\.options\.groups\.content/);
    assert.match(full, /print\.options\.groups\.layout/);
    assert.match(full, /print\.options\.groups\.page/);
    assert.match(full, /role="switch"/);
    assert.match(full, /role="radiogroup"/);
    assert.match(full, /hp-thumb/);

    const minimal = render(
      h(PrintOptionsPanel, {
        options: { ...options, includeSongs: false, showChurchHeader: false },
        onChange: noop,
        brand,
        context: { hasSongs: false, hasSongContainers: false, canPageBreak: false },
        disabled: true,
        hideTemplate: true,
      }),
    );
    assert.doesNotMatch(minimal, /hp-thumb/);
    assert.doesNotMatch(minimal, /print\.options\.chords/);
    assert.doesNotMatch(minimal, /print\.options\.pageBreak/);
  });

  it("renders picker thumbnails for every family", () => {
    const html = render(
      h(TemplatePicker, {
        value: "compact",
        onSelect: () => {},
        brand,
        showChords: true,
      }),
    );
    assert.equal((html.match(/hp-thumb/g) ?? []).length, 8);
    assert.match(html, /aria-pressed="true"|data-selected|hp-thumb/);
  });
});

describe("ChordProPreviewSettings", () => {
  it("renders transpose, capo, instrument, and display controls", () => {
    const noop = () => {};
    const html = render(
      h(ChordProPreviewSettings, {
        settings: {
          showChords: true,
          transposeVal: 2,
          capoVal: 3,
          fontSize: 16,
          instrument: "guitar",
          showDiagrams: true,
          showYoutubePlayer: false,
        },
        updateSetting: noop,
        resetSettings: noop,
        isOpen: true,
      }),
    );
    assert.match(html, /misc\.chordproSettings\.title/);
    assert.match(html, /misc\.chordproSettings\.chords/);
    assert.match(html, /misc\.chordproSettings\.lyrics/);
    assert.match(html, /hosanna-surface-enter/);
  });

  it("renders the lyrics-only variant without capo controls", () => {
    const noop = () => {};
    const html = render(
      h(ChordProPreviewSettings, {
        settings: {
          showChords: false,
          transposeVal: 0,
          capoVal: 0,
          fontSize: 14,
          instrument: "piano",
          showDiagrams: false,
          showYoutubePlayer: false,
        },
        updateSetting: noop,
        resetSettings: noop,
        supportsCapo: false,
        isOpen: true,
      }),
    );
    assert.match(html, /misc\.chordproSettings\.lyrics/);
    assert.doesNotMatch(html, /misc\.chordproSettings\.capo/);
  });
});

describe("PrintModal", () => {
  it("renders nothing unless open with items", () => {
    assert.equal(render(h(PrintModal, { isOpen: false, onClose: () => {}, payload: null })), "");
    assert.equal(
      render(h(PrintModal, { isOpen: true, onClose: () => {}, payload: { items: [] } })),
      "",
    );
  });

  it("renders the dialog, document, and options for a payload", () => {
    const html = render(
      h(PrintModal, {
        isOpen: true,
        onClose: () => {},
        payload: {
          title: "Sunday Pack",
          items: [
            { type: "song", data: song() },
            { type: "folder", data: folder, songs: [songB] },
          ],
          options: { showChords: true },
        },
        defaultOptions: { fontSize: 15 },
      }),
    );

    assert.match(html, /role="dialog"/);
    assert.match(html, /Sunday Pack/);
    assert.match(html, /hp-doc/);
    assert.match(html, /print\.options/);
    assert.match(html, /role="presentation"/);
  });
});
