// SPDX-License-Identifier: AGPL-3.0-only
import type { Language } from "@hosanna/i18n";

export type Localized = Record<Language, string>;

export type DocCategory = "music" | "product";

export type DocIconName = "book" | "music" | "sliders" | "layout";

export interface DocTopic {
  slug: string;
  category: DocCategory;
  icon: DocIconName;
  order: number;
  updated: string;
  title: Localized;
  summary: Localized;
  sections: DocSection[];
}

export interface DocSection {
  id: string;
  title: Localized;
  blocks: DocBlock[];
}

interface DocDirectiveEntryBase {
  name: string;
  syntax: string;
  values: string;
  example: string;
  description: Localized;
  hosanna?: boolean;
}

export interface DocDirectiveEntry extends DocDirectiveEntryBase {
  aliases?: string[];
}

export interface DocDirectiveGroup {
  id: string;
  title: Localized;
  entries: DocDirectiveEntry[];
}

export interface DocLyricLine {
  chord?: string;
  text: string;
}

export type DocTableCell = Localized | string;

export type DocBlock =
  | { kind: "paragraph"; text: Localized }
  | { kind: "subheading"; id?: string; text: Localized }
  | { kind: "list"; items: Localized[]; ordered?: boolean }
  | { kind: "code"; label: string; code: string; note?: Localized }
  | { kind: "lyric"; label: string; lines: DocLyricLine[]; note?: Localized }
  | { kind: "callout"; tone: "tip" | "warning" | "note"; title: Localized; text: Localized }
  | {
      kind: "table";
      caption?: Localized;
      columns: Localized[];
      rows: DocTableCell[][];
      monoColumns?: number[];
    }
  | { kind: "cards"; items: { title: Localized; text: Localized; code?: string }[] }
  | { kind: "directives"; groups: DocDirectiveGroup[] };
