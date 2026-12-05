// SPDX-License-Identifier: AGPL-3.0-only

export type SectionType = "verse" | "chorus" | "bridge";

export interface SectionDefinition {
  start: string;
  end: string;
  defaultLabel: string;
}

export const SECTION_LABELS: Record<SectionType, SectionDefinition> = {
  verse: {
    start: "start_of_verse",
    end: "end_of_verse",
    defaultLabel: "Verso",
  },
  chorus: {
    start: "start_of_chorus",
    end: "end_of_chorus",
    defaultLabel: "Refrão",
  },
  bridge: {
    start: "start_of_bridge",
    end: "end_of_bridge",
    defaultLabel: "Ponte",
  },
};

const VERSE_START_REGEX = /\{(?:start_of_verse|sov)\b[^}]*\}/gi;
const VERSION_TAG_REGEX = /\{(start_of_version|sov_ver|end_of_version|eov_ver)\b[^}]*\}/gi;
const VERSION_START_TAGS = new Set(["start_of_version", "sov_ver"]);
const VERSION_END_TAGS = new Set(["end_of_version", "eov_ver"]);

export interface VersionScope {
  start: number;
  end: number;
}

/**
 * Converts an Ace-style row/column position into a character offset.
 * Columns are treated as character offsets within the row.
 */
export function offsetFromRowColumn(text: string, row: number, column: number): number {
  const lines = text.split("\n");
  const safeRow = Math.max(0, Math.min(row, lines.length - 1));
  let offset = 0;
  for (let i = 0; i < safeRow; i++) {
    offset += lines[i].length + 1;
  }
  return offset + Math.max(0, column);
}

/** Returns the innermost `{start_of_version}` body range containing `offset`. */
export function findVersionScopeAt(text: string, offset: number): VersionScope | null {
  const scope: VersionScope = { start: 0, end: text.length };
  let inside = false;
  let match: RegExpExecArray | null;

  VERSION_TAG_REGEX.lastIndex = 0;
  while ((match = VERSION_TAG_REGEX.exec(text)) !== null) {
    const tag = match[1].toLowerCase();
    if (VERSION_START_TAGS.has(tag)) {
      if (inside) continue;
      scope.start = match.index + match[0].length;
      scope.end = text.length;
      inside = true;
      continue;
    }

    if (!inside || !VERSION_END_TAGS.has(tag)) continue;

    if (offset >= scope.start && offset <= match.index) {
      scope.end = match.index;
      return scope;
    }
    inside = false;
  }

  if (inside && offset >= scope.start) {
    return { start: scope.start, end: text.length };
  }
  return null;
}

/** Counts verse blocks inside the version containing `offset`, or the whole text. */
export function countVersesInScope(text: string, offset: number): number {
  const scope = findVersionScopeAt(text, offset);
  const region = scope ? text.slice(scope.start, scope.end) : text;
  const matches = region.match(VERSE_START_REGEX);
  return matches ? matches.length : 0;
}

export function nextVerseLabel(text: string, offset: number): string {
  return `${SECTION_LABELS.verse.defaultLabel} ${countVersesInScope(text, offset) + 1}`;
}

export function buildSectionWrap(
  selectedText: string,
  sectionType: SectionType,
  label?: string,
): string {
  const info = SECTION_LABELS[sectionType];
  const resolvedLabel = label ?? info.defaultLabel;
  return `{${info.start}: ${resolvedLabel}}\n${selectedText}\n{${info.end}}`;
}
