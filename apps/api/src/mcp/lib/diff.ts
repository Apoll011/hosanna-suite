// SPDX-License-Identifier: AGPL-3.0-only
/** Simple line-oriented change summary for MCP proposals. */
export function summarizeDiff(
  before: string,
  after: string,
): {
  unchanged: boolean;
  beforeLines: number;
  afterLines: number;
  addedLines: number;
  removedLines: number;
  preview: string;
} {
  if (before === after) {
    return {
      unchanged: true,
      beforeLines: before.split("\n").length,
      afterLines: after.split("\n").length,
      addedLines: 0,
      removedLines: 0,
      preview: "(no changes)",
    };
  }

  const beforeSet = new Set(before.split("\n"));
  const afterLines = after.split("\n");
  const beforeLines = before.split("\n");

  let added = 0;
  let removed = 0;
  const afterSet = new Set(afterLines);
  for (const line of afterLines) {
    if (!beforeSet.has(line)) added++;
  }
  for (const line of beforeLines) {
    if (!afterSet.has(line)) removed++;
  }

  const previewLines: string[] = [];
  const max = 40;
  for (const line of beforeLines) {
    if (!afterSet.has(line) && previewLines.length < max) {
      previewLines.push(`- ${line}`);
    }
  }
  for (const line of afterLines) {
    if (!beforeSet.has(line) && previewLines.length < max) {
      previewLines.push(`+ ${line}`);
    }
  }
  if (added + removed > max) {
    previewLines.push(`… (${added + removed - previewLines.length} more line changes)`);
  }

  return {
    unchanged: false,
    beforeLines: beforeLines.length,
    afterLines: afterLines.length,
    addedLines: added,
    removedLines: removed,
    preview: previewLines.join("\n"),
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
