// SPDX-License-Identifier: AGPL-3.0-only
type LineEndingStyle = "LF" | "CRLF" | "CR" | "mixed" | "none";

type DiffOp =
  | { kind: "equal"; line: string }
  | { kind: "remove"; line: string; beforeIndex: number }
  | { kind: "add"; line: string; afterIndex: number };

const MAX_LCS_CELLS = 250_000;
const MAX_PREVIEW_LINES = 40;
const MAX_FORMATTING_DETAIL_LINES = 6;

function splitLines(text: string): string[] {
  return text.split(/\r\n|\n|\r/);
}

function detectLineEndingStyle(text: string): LineEndingStyle {
  const matches = text.match(/\r\n|\n|\r/g);
  if (!matches || matches.length === 0) return "none";
  let hasCrlf = false;
  let hasLf = false;
  let hasCr = false;
  for (const m of matches) {
    if (m === "\r\n") hasCrlf = true;
    else if (m === "\n") hasLf = true;
    else hasCr = true;
  }
  const count = Number(hasCrlf) + Number(hasLf) + Number(hasCr);
  if (count > 1) return "mixed";
  if (hasCrlf) return "CRLF";
  if (hasLf) return "LF";
  return "CR";
}

function hasLineEndingStyleChange(
  beforeStyle: LineEndingStyle,
  afterStyle: LineEndingStyle,
): boolean {
  return beforeStyle !== "none" && afterStyle !== "none" && beforeStyle !== afterStyle;
}

function computeLineDiff(beforeLines: string[], afterLines: string[]): DiffOp[] {
  let start = 0;
  while (
    start < beforeLines.length &&
    start < afterLines.length &&
    beforeLines[start] === afterLines[start]
  ) {
    start++;
  }

  let beforeEnd = beforeLines.length;
  let afterEnd = afterLines.length;
  while (
    beforeEnd > start &&
    afterEnd > start &&
    beforeLines[beforeEnd - 1] === afterLines[afterEnd - 1]
  ) {
    beforeEnd--;
    afterEnd--;
  }

  const ops: DiffOp[] = [];
  for (let i = 0; i < start; i++) {
    ops.push({ kind: "equal", line: beforeLines[i] });
  }

  const midBeforeLen = beforeEnd - start;
  const midAfterLen = afterEnd - start;

  if (midBeforeLen === 0) {
    for (let j = start; j < afterEnd; j++) {
      ops.push({ kind: "add", line: afterLines[j], afterIndex: j });
    }
  } else if (midAfterLen === 0) {
    for (let i = start; i < beforeEnd; i++) {
      ops.push({ kind: "remove", line: beforeLines[i], beforeIndex: i });
    }
  } else if (midBeforeLen * midAfterLen <= MAX_LCS_CELLS) {
    const cols = midAfterLen + 1;
    const dp = new Uint32Array((midBeforeLen + 1) * cols);
    for (let i = midBeforeLen - 1; i >= 0; i--) {
      for (let j = midAfterLen - 1; j >= 0; j--) {
        if (beforeLines[start + i] === afterLines[start + j]) {
          dp[i * cols + j] = dp[(i + 1) * cols + (j + 1)] + 1;
        } else {
          const down = dp[(i + 1) * cols + j];
          const right = dp[i * cols + (j + 1)];
          dp[i * cols + j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < midBeforeLen && j < midAfterLen) {
      if (beforeLines[start + i] === afterLines[start + j]) {
        ops.push({ kind: "equal", line: beforeLines[start + i] });
        i++;
        j++;
      } else if (dp[(i + 1) * cols + j] >= dp[i * cols + (j + 1)]) {
        ops.push({ kind: "remove", line: beforeLines[start + i], beforeIndex: start + i });
        i++;
      } else {
        ops.push({ kind: "add", line: afterLines[start + j], afterIndex: start + j });
        j++;
      }
    }
    while (i < midBeforeLen) {
      ops.push({ kind: "remove", line: beforeLines[start + i], beforeIndex: start + i });
      i++;
    }
    while (j < midAfterLen) {
      ops.push({ kind: "add", line: afterLines[start + j], afterIndex: start + j });
      j++;
    }
  } else {
    const afterCounts = new Map<string, number>();
    for (let j = start; j < afterEnd; j++) {
      afterCounts.set(afterLines[j], (afterCounts.get(afterLines[j]) ?? 0) + 1);
    }
    const matchedBefore = new Set<number>();
    const remainingAfter = new Map(afterCounts);
    for (let i = start; i < beforeEnd; i++) {
      const count = remainingAfter.get(beforeLines[i]) ?? 0;
      if (count > 0) {
        matchedBefore.add(i);
        remainingAfter.set(beforeLines[i], count - 1);
      }
    }
    for (let i = start; i < beforeEnd; i++) {
      if (!matchedBefore.has(i)) {
        ops.push({ kind: "remove", line: beforeLines[i], beforeIndex: i });
      }
    }
    const beforeCounts = new Map<string, number>();
    for (let i = start; i < beforeEnd; i++) {
      beforeCounts.set(beforeLines[i], (beforeCounts.get(beforeLines[i]) ?? 0) + 1);
    }
    const remainingBefore = new Map(beforeCounts);
    for (let j = start; j < afterEnd; j++) {
      const count = remainingBefore.get(afterLines[j]) ?? 0;
      if (count > 0) {
        remainingBefore.set(afterLines[j], count - 1);
        ops.push({ kind: "equal", line: afterLines[j] });
      } else {
        ops.push({ kind: "add", line: afterLines[j], afterIndex: j });
      }
    }
  }

  for (let i = beforeEnd; i < beforeLines.length; i++) {
    ops.push({ kind: "equal", line: beforeLines[i] });
  }

  return ops;
}

function nonBlankNormalizedLines(lines: string[]): string[] {
  const normalized: string[] = [];
  for (const line of lines) {
    const collapsed = line.trim().replace(/[ \t]+/g, " ");
    if (collapsed !== "") {
      normalized.push(collapsed);
    }
  }
  return normalized;
}

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

function countTrailingEmpty(lines: string[]): number {
  let count = 0;
  for (let i = lines.length - 1; i >= 0 && lines[i] === ""; i--) {
    count++;
  }
  return count;
}

function countLeadingEmpty(lines: string[]): number {
  let count = 0;
  for (let i = 0; i < lines.length && lines[i] === ""; i++) {
    count++;
  }
  return count;
}

function analyzeFormattingChanges(
  before: string,
  after: string,
  beforeLines: string[],
  afterLines: string[],
  ops: DiffOp[],
): { summary: string; hasLineWhitespaceEdits: boolean } {
  const parts: string[] = [];

  const beforeStyle = detectLineEndingStyle(before);
  const afterStyle = detectLineEndingStyle(after);
  if (hasLineEndingStyleChange(beforeStyle, afterStyle)) {
    parts.push(`normalized line endings (${beforeStyle} -> ${afterStyle})`);
  }

  const removedOps = ops.filter(
    (op): op is Extract<DiffOp, { kind: "remove" }> => op.kind === "remove",
  );
  const addedOps = ops.filter((op): op is Extract<DiffOp, { kind: "add" }> => op.kind === "add");

  const removedBlankOps = removedOps.filter((op) => op.line.trim() === "");
  const addedBlankOps = addedOps.filter((op) => op.line.trim() === "");
  const pairedBlankWhitespaceCount = Math.min(
    removedBlankOps.filter((op) => op.line !== "").length +
      addedBlankOps.filter((op) => op.line !== "").length,
    Math.min(removedBlankOps.length, addedBlankOps.length),
  );

  const beforeLeading = countLeadingEmpty(beforeLines);
  const afterLeading = countLeadingEmpty(afterLines);
  const beforeTrailing = countTrailingEmpty(beforeLines);
  const afterTrailing = countTrailingEmpty(afterLines);

  let leadingRemoved = 0;
  let leadingAdded = 0;
  let trailingRemoved = 0;
  let trailingAdded = 0;
  let repeatedRemoved = 0;
  let repeatedAdded = 0;
  let otherBlankRemoved = 0;
  let otherBlankAdded = 0;

  for (const op of removedOps) {
    if (op.line !== "") continue;
    if (op.beforeIndex < beforeLeading - afterLeading) {
      leadingRemoved++;
    } else if (op.beforeIndex >= beforeLines.length - (beforeTrailing - afterTrailing)) {
      trailingRemoved++;
    } else if (beforeLines[op.beforeIndex - 1] === "" || beforeLines[op.beforeIndex + 1] === "") {
      repeatedRemoved++;
    } else {
      otherBlankRemoved++;
    }
  }

  for (const op of addedOps) {
    if (op.line !== "") continue;
    if (op.afterIndex < afterLeading - beforeLeading) {
      leadingAdded++;
    } else if (op.afterIndex >= afterLines.length - (afterTrailing - beforeTrailing)) {
      trailingAdded++;
    } else if (afterLines[op.afterIndex - 1] === "" || afterLines[op.afterIndex + 1] === "") {
      repeatedAdded++;
    } else {
      otherBlankAdded++;
    }
  }

  if (trailingRemoved > 0) {
    parts.push(
      trailingRemoved === 1
        ? "removed trailing blank line"
        : `removed ${trailingRemoved} trailing blank lines`,
    );
  }
  if (trailingAdded > 0) {
    parts.push(
      trailingAdded === 1
        ? "added trailing blank line"
        : `added ${trailingAdded} trailing blank lines`,
    );
  }
  if (leadingRemoved > 0) {
    parts.push(
      leadingRemoved === 1
        ? "removed leading blank line"
        : `removed ${leadingRemoved} leading blank lines`,
    );
  }
  if (leadingAdded > 0) {
    parts.push(
      leadingAdded === 1 ? "added leading blank line" : `added ${leadingAdded} leading blank lines`,
    );
  }
  if (repeatedRemoved > 0) {
    parts.push(`removed ${repeatedRemoved} repeated ${pluralize(repeatedRemoved, "blank line")}`);
  }
  if (repeatedAdded > 0) {
    parts.push(`added ${repeatedAdded} repeated ${pluralize(repeatedAdded, "blank line")}`);
  }
  if (otherBlankRemoved > 0) {
    parts.push(`removed ${otherBlankRemoved} ${pluralize(otherBlankRemoved, "blank line")}`);
  }
  if (otherBlankAdded > 0) {
    parts.push(`added ${otherBlankAdded} ${pluralize(otherBlankAdded, "blank line")}`);
  }

  const removedNonBlank = removedOps.filter((op) => op.line.trim() !== "");
  const addedNonBlank = addedOps.filter((op) => op.line.trim() !== "");
  let indentLines = 0;
  let trailingWsLines = 0;
  let inlineWsLines = 0;

  const pairCount = Math.min(removedNonBlank.length, addedNonBlank.length);
  for (let i = 0; i < pairCount; i++) {
    const prev = removedNonBlank[i].line;
    const next = addedNonBlank[i].line;
    const prevLead = prev.match(/^[ \t]*/)?.[0] ?? "";
    const nextLead = next.match(/^[ \t]*/)?.[0] ?? "";
    const prevTrail = prev.match(/[ \t]*$/)?.[0] ?? "";
    const nextTrail = next.match(/[ \t]*$/)?.[0] ?? "";
    const prevCore = prev.trim();
    const nextCore = next.trim();

    if (prevLead !== nextLead) indentLines++;
    if (prevTrail !== nextTrail) trailingWsLines++;
    if (prevCore !== nextCore) inlineWsLines++;
  }

  if (indentLines > 0) {
    parts.push(`updated indentation on ${indentLines} ${pluralize(indentLines, "line")}`);
  }
  if (trailingWsLines > 0) {
    parts.push(
      `updated trailing whitespace on ${trailingWsLines} ${pluralize(trailingWsLines, "line")}`,
    );
  }
  if (inlineWsLines > 0) {
    parts.push(`adjusted whitespace on ${inlineWsLines} ${pluralize(inlineWsLines, "line")}`);
  }
  if (pairedBlankWhitespaceCount > 0) {
    parts.push(
      `cleaned whitespace-only ${pluralize(pairedBlankWhitespaceCount, "line")} (${pairedBlankWhitespaceCount})`,
    );
  }

  if (parts.length === 0) {
    parts.push("updated whitespace");
  }

  const hasLineWhitespaceEdits =
    indentLines + trailingWsLines + inlineWsLines + pairedBlankWhitespaceCount > 0;

  return {
    summary: `Formatting only: ${parts.join("; ")}`,
    hasLineWhitespaceEdits,
  };
}

function formatDiffLine(kind: "remove" | "add", line: string): string {
  const prefix = kind === "remove" ? "-" : "+";
  if (line === "") return `${prefix} (blank line)`;
  return `${prefix} ${line}`;
}

function formatPreviewLines(ops: DiffOp[], totalChangedLines: number): string[] {
  const previewLines: string[] = [];
  for (const op of ops) {
    if (op.kind === "equal") continue;
    if (previewLines.length >= MAX_PREVIEW_LINES) break;
    previewLines.push(formatDiffLine(op.kind, op.line));
  }
  if (totalChangedLines > MAX_PREVIEW_LINES) {
    previewLines.push(`… (${totalChangedLines - previewLines.length} more line changes)`);
  }
  return previewLines;
}

/** Simple line-oriented change summary for MCP proposals. */
export function summarizeDiff(
  before: string,
  after: string,
): {
  unchanged: boolean;
  formattingOnly: boolean;
  beforeLines: number;
  afterLines: number;
  addedLines: number;
  removedLines: number;
  preview: string;
} {
  const beforeLines = splitLines(before);
  const afterLines = splitLines(after);

  if (before === after) {
    return {
      unchanged: true,
      formattingOnly: false,
      beforeLines: beforeLines.length,
      afterLines: afterLines.length,
      addedLines: 0,
      removedLines: 0,
      preview: "(no changes)",
    };
  }

  const ops = computeLineDiff(beforeLines, afterLines);
  let added = 0;
  let removed = 0;
  for (const op of ops) {
    if (op.kind === "add") added++;
    else if (op.kind === "remove") removed++;
  }

  const formattingOnly = arraysEqual(
    nonBlankNormalizedLines(beforeLines),
    nonBlankNormalizedLines(afterLines),
  );

  let preview: string;
  if (formattingOnly) {
    const { summary, hasLineWhitespaceEdits } = analyzeFormattingChanges(
      before,
      after,
      beforeLines,
      afterLines,
      ops,
    );
    if (!hasLineWhitespaceEdits || added + removed > MAX_FORMATTING_DETAIL_LINES) {
      preview = summary;
    } else {
      preview = [summary, ...formatPreviewLines(ops, added + removed)].join("\n");
    }
  } else {
    preview = formatPreviewLines(ops, added + removed).join("\n");
  }

  return {
    unchanged: false,
    formattingOnly,
    beforeLines: beforeLines.length,
    afterLines: afterLines.length,
    addedLines: added,
    removedLines: removed,
    preview,
  };
}

export type SongMetadataField = "title" | "artist" | "tags" | "folderId" | "song_number";

export interface SongMetadataChange {
  field: SongMetadataField;
  before: string | string[] | number | null;
  after: string | string[] | number | null;
}

export interface SongSnapshotForDiff {
  title: string;
  artist: string;
  content: string;
  tags: string[];
  folderId: string | null;
  song_number: number | null;
}

function arraysEqual(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

function formatMetadataValue(value: string | string[] | number | null): string {
  return JSON.stringify(value);
}

export function summarizeSongEditDiff(before: SongSnapshotForDiff, after: SongSnapshotForDiff) {
  const content = summarizeDiff(before.content, after.content);
  const changes: SongMetadataChange[] = [];

  if (before.title !== after.title) {
    changes.push({ field: "title", before: before.title, after: after.title });
  }
  if (before.artist !== after.artist) {
    changes.push({ field: "artist", before: before.artist, after: after.artist });
  }
  if (!arraysEqual(before.tags, after.tags)) {
    changes.push({ field: "tags", before: [...before.tags], after: [...after.tags] });
  }
  if ((before.folderId ?? null) !== (after.folderId ?? null)) {
    changes.push({
      field: "folderId",
      before: before.folderId ?? null,
      after: after.folderId ?? null,
    });
  }
  if ((before.song_number ?? null) !== (after.song_number ?? null)) {
    changes.push({
      field: "song_number",
      before: before.song_number ?? null,
      after: after.song_number ?? null,
    });
  }

  const metadataUnchanged = changes.length === 0;
  const metadataLines = changes.map(
    (change) =>
      `- ${change.field}: ${formatMetadataValue(change.before)} -> ${formatMetadataValue(change.after)}`,
  );
  const metadataPreview = metadataUnchanged ? "(no metadata changes)" : metadataLines.join("\n");
  const unchanged = content.unchanged && metadataUnchanged;

  let preview: string;
  if (unchanged) {
    preview = "(no changes)";
  } else if (!metadataUnchanged && content.unchanged) {
    preview = `Metadata:\n${metadataPreview}`;
  } else if (metadataUnchanged && !content.unchanged) {
    preview = content.preview;
  } else {
    preview = `Metadata:\n${metadataPreview}\n\nContent:\n${content.preview}`;
  }

  return {
    unchanged,
    beforeLines: content.beforeLines,
    afterLines: content.afterLines,
    addedLines: content.addedLines,
    removedLines: content.removedLines,
    preview,
    metadata: {
      unchanged: metadataUnchanged,
      changes,
      preview: metadataPreview,
    },
    content,
  };
}
