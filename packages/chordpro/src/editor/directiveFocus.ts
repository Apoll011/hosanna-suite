// SPDX-License-Identifier: AGPL-3.0-only

export interface DirectiveValueRange {
  /** Absolute index of the first non-space character in the directive value. */
  start: number;
  /** Absolute index just after the last non-space character in the directive value. */
  end: number;
}

export interface DirectiveInsertion {
  /** Absolute index where the new directive line begins. */
  offset: number;
  /** Full text to insert, including the trailing newline. */
  text: string;
  /** Absolute index where the text cursor should land after insertion. */
  cursorOffset: number;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findDirectiveValueRange(content: string, name: string): DirectiveValueRange | null {
  const match = new RegExp(`\\{${escapeRegExp(name)}\\s*:([^}]*)\\}`, "i").exec(content);
  if (!match) return null;

  const valueStart = match.index + match[0].indexOf(":") + 1;
  const valueEnd = match.index + match[0].length - 1;
  let start = valueStart;
  let end = valueEnd;

  while (start < end && /\s/.test(content[start])) start += 1;
  while (end > start && /\s/.test(content[end - 1])) end -= 1;

  return { start, end };
}

export function computeDirectiveInsertion(content: string, name: string): DirectiveInsertion {
  const lines = content.split("\n");
  let insertAt = 0;

  while (insertAt < lines.length && /^\s*(\{[^}]*\}|\s*)$/.test(lines[insertAt])) {
    if (/^\s*\{[^}]*\}/.test(lines[insertAt])) insertAt += 1;
    else break;
  }

  const offset = lines.slice(0, insertAt).reduce((sum, line) => sum + line.length + 1, 0);
  const prefix = `{${name}: `;

  return {
    offset,
    text: `${prefix}}\n`,
    cursorOffset: offset + prefix.length,
  };
}
