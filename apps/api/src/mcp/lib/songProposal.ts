// SPDX-License-Identifier: AGPL-3.0-only
import {
  metadataFromChordPro,
  mirroredMetadataWarnings,
  validateChordProContent,
} from "./chordproGate.js";
import { summarizeSongEditDiff, type SongSnapshotForDiff } from "./diff.js";

export interface SongEditInput {
  content?: string;
  title?: string;
  artist?: string;
  tags?: string[];
  folderId?: string | null;
  song_number?: number | null;
}

export interface DirectiveConflict {
  field: "title" | "artist" | "song_number";
  directiveValue: string | number | null;
  inputValue: string | number | null;
  message: string;
}

export interface SongEditProposalRecord extends SongSnapshotForDiff {
  id: string;
  updatedAt: string;
}

export type BuildSongEditProposalResult =
  | {
      ok: true;
      proposal: SongEditProposalRecord;
      validation: ReturnType<typeof validateChordProContent> & {
        metadataWarnings: string[];
      };
      diff: ReturnType<typeof summarizeSongEditDiff>;
    }
  | {
      ok: false;
      message: string;
      conflicts: DirectiveConflict[];
    };

function normMeta(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function isVariantStart(name: string): boolean {
  return name === "start_of_version" || name === "sov_ver";
}

function isVariantEnd(name: string): boolean {
  return name === "end_of_version" || name === "eov_ver";
}

function parseDirectiveLine(line: string): { name: string; value: string } | null {
  const match = line.match(/^\s*\{([a-zA-Z0-9_]+)(?:\s*:\s*([^}]*))?\}\s*$/);
  if (!match?.[1]) return null;
  return { name: match[1], value: (match[2] ?? "").trim() };
}

export function hasMetadataDirective(content: string, names: readonly string[]): boolean {
  const nameSet = new Set(names.map((n) => n.toLowerCase()));
  let inVariant = false;
  for (const line of content.split("\n")) {
    const parsed = parseDirectiveLine(line);
    if (!parsed) continue;
    const lower = parsed.name.toLowerCase();
    if (isVariantStart(lower)) {
      inVariant = true;
      continue;
    }
    if (isVariantEnd(lower)) {
      inVariant = false;
      continue;
    }
    if (!inVariant && nameSet.has(lower)) {
      return true;
    }
  }
  return false;
}

export function upsertMetadataDirective(
  content: string,
  names: readonly string[],
  canonicalName: string,
  value: string,
): string {
  const nameSet = new Set(names.map((n) => n.toLowerCase()));
  const lines = content.split("\n");
  let inVariant = false;
  let replaced = false;

  for (let i = 0; i < lines.length; i++) {
    const parsed = parseDirectiveLine(lines[i]!);
    if (!parsed) continue;
    const lower = parsed.name.toLowerCase();
    if (isVariantStart(lower)) {
      inVariant = true;
      continue;
    }
    if (isVariantEnd(lower)) {
      inVariant = false;
      continue;
    }
    if (!inVariant && nameSet.has(lower)) {
      lines[i] = `{${parsed.name}: ${value}}`;
      replaced = true;
    }
  }

  if (replaced) {
    return lines.join("\n");
  }

  const directive = `{${canonicalName}: ${value}}`;
  if (lines.length === 1 && lines[0] === "") {
    return directive;
  }

  let insertAt = 0;
  while (insertAt < lines.length) {
    const line = lines[insertAt]!;
    if (parseDirectiveLine(line)) {
      insertAt += 1;
    } else {
      break;
    }
  }
  lines.splice(insertAt, 0, directive);
  return lines.join("\n");
}

export function removeMetadataDirective(content: string, names: readonly string[]): string {
  const nameSet = new Set(names.map((n) => n.toLowerCase()));
  const lines = content.split("\n");
  let inVariant = false;
  const kept: string[] = [];

  for (const line of lines) {
    const parsed = parseDirectiveLine(line);
    if (parsed) {
      const lower = parsed.name.toLowerCase();
      if (isVariantStart(lower)) {
        inVariant = true;
      } else if (isVariantEnd(lower)) {
        inVariant = false;
      } else if (!inVariant && nameSet.has(lower)) {
        continue;
      }
    }
    kept.push(line);
  }

  return kept.join("\n");
}

export function buildSongEditProposal(
  current: SongSnapshotForDiff & { id: string; updatedAt: Date },
  args: SongEditInput,
): BuildSongEditProposalResult {
  if (args.title !== undefined && args.title.trim() === "") {
    return {
      ok: false,
      message: "Title cannot be empty",
      conflicts: [
        {
          field: "title",
          directiveValue: metadataFromChordPro(args.content ?? current.content).title ?? null,
          inputValue: args.title,
          message: "Title cannot be empty",
        },
      ],
    };
  }

  const currentMeta = metadataFromChordPro(current.content);
  const hasIncomingContent = args.content !== undefined;
  const incomingMeta = hasIncomingContent ? metadataFromChordPro(args.content!) : null;
  const hasCurrentTitleDirective = hasMetadataDirective(current.content, ["title", "t"]);
  const hasIncomingTitleDirective = hasIncomingContent
    ? hasMetadataDirective(args.content!, ["title", "t"])
    : false;
  const hasCurrentArtistDirective = hasMetadataDirective(current.content, ["artist", "a"]);
  const hasIncomingArtistDirective = hasIncomingContent
    ? hasMetadataDirective(args.content!, ["artist", "a"])
    : false;
  const hasCurrentNumberDirective = hasMetadataDirective(current.content, [
    "song_number",
    "songnumber",
  ]);
  const hasIncomingNumberDirective = hasIncomingContent
    ? hasMetadataDirective(args.content!, ["song_number", "songnumber"])
    : false;
  let workingContent = args.content ?? current.content;
  const conflicts: DirectiveConflict[] = [];

  let nextTitle: string;
  if (args.title !== undefined) {
    nextTitle = args.title.trim();
    const baselineTitle =
      (hasCurrentTitleDirective ? currentMeta.title : undefined) ?? current.title;
    if (
      hasIncomingTitleDirective &&
      incomingMeta?.title !== undefined &&
      normMeta(incomingMeta.title) !== normMeta(nextTitle)
    ) {
      if (normMeta(incomingMeta.title) !== normMeta(baselineTitle)) {
        conflicts.push({
          field: "title",
          directiveValue: incomingMeta.title,
          inputValue: nextTitle,
          message: `Conflicting title: content directive has {title: ${incomingMeta.title}} while title argument is "${nextTitle}"`,
        });
      } else {
        workingContent = upsertMetadataDirective(
          workingContent,
          ["title", "t"],
          "title",
          nextTitle,
        );
      }
    } else if (!hasIncomingContent || !hasIncomingTitleDirective) {
      workingContent = upsertMetadataDirective(workingContent, ["title", "t"], "title", nextTitle);
    }
  } else {
    nextTitle =
      (hasIncomingContent
        ? hasIncomingTitleDirective
          ? incomingMeta?.title
          : undefined
        : hasCurrentTitleDirective
          ? currentMeta.title
          : undefined) ?? current.title;
  }

  let nextArtist: string;
  if (args.artist !== undefined) {
    nextArtist = args.artist.trim();
    const baselineArtist =
      (hasCurrentArtistDirective ? currentMeta.artist : undefined) ?? current.artist;
    if (
      hasIncomingArtistDirective &&
      incomingMeta?.artist !== undefined &&
      normMeta(incomingMeta.artist) !== normMeta(nextArtist)
    ) {
      if (normMeta(incomingMeta.artist) !== normMeta(baselineArtist)) {
        conflicts.push({
          field: "artist",
          directiveValue: incomingMeta.artist,
          inputValue: nextArtist,
          message: `Conflicting artist: content directive has {artist: ${incomingMeta.artist}} while artist argument is "${nextArtist}"`,
        });
      } else {
        workingContent = nextArtist
          ? upsertMetadataDirective(workingContent, ["artist", "a"], "artist", nextArtist)
          : removeMetadataDirective(workingContent, ["artist", "a"]);
      }
    } else if (!hasIncomingContent || !hasIncomingArtistDirective) {
      workingContent = nextArtist
        ? upsertMetadataDirective(workingContent, ["artist", "a"], "artist", nextArtist)
        : removeMetadataDirective(workingContent, ["artist", "a"]);
    }
  } else {
    nextArtist =
      (hasIncomingContent
        ? hasIncomingArtistDirective
          ? incomingMeta?.artist
          : undefined
        : hasCurrentArtistDirective
          ? currentMeta.artist
          : undefined) ?? current.artist;
  }

  let nextSongNumber: number | null;
  if (args.song_number !== undefined) {
    nextSongNumber = args.song_number;
    const baselineSongNumber =
      (hasCurrentNumberDirective ? currentMeta.song_number : undefined) ?? current.song_number;
    if (
      hasIncomingNumberDirective &&
      incomingMeta?.song_number != null &&
      incomingMeta.song_number !== nextSongNumber
    ) {
      if (incomingMeta.song_number !== baselineSongNumber) {
        conflicts.push({
          field: "song_number",
          directiveValue: incomingMeta.song_number,
          inputValue: nextSongNumber,
          message: `Conflicting song_number: content directive has {song_number: ${incomingMeta.song_number}} while song_number argument is ${nextSongNumber}`,
        });
      } else {
        workingContent =
          nextSongNumber != null
            ? upsertMetadataDirective(
                workingContent,
                ["song_number", "songnumber"],
                "song_number",
                String(nextSongNumber),
              )
            : removeMetadataDirective(workingContent, ["song_number", "songnumber"]);
      }
    } else if (
      !hasIncomingContent ||
      !hasIncomingNumberDirective ||
      incomingMeta?.song_number == null
    ) {
      workingContent =
        nextSongNumber != null
          ? upsertMetadataDirective(
              workingContent,
              ["song_number", "songnumber"],
              "song_number",
              String(nextSongNumber),
            )
          : removeMetadataDirective(workingContent, ["song_number", "songnumber"]);
    }
  } else {
    nextSongNumber = hasIncomingContent
      ? ((hasIncomingNumberDirective ? incomingMeta?.song_number : undefined) ??
        current.song_number)
      : ((hasCurrentNumberDirective ? currentMeta.song_number : undefined) ?? current.song_number);
  }

  if (conflicts.length > 0) {
    return {
      ok: false,
      message: conflicts.map((c) => c.message).join("; "),
      conflicts,
    };
  }

  const proposal: SongEditProposalRecord = {
    id: current.id,
    title: nextTitle,
    artist: nextArtist,
    content: workingContent,
    tags: args.tags ?? current.tags,
    folderId: args.folderId === undefined ? current.folderId : args.folderId,
    song_number: nextSongNumber,
    updatedAt: current.updatedAt.toISOString(),
  };

  const chordProValidation = validateChordProContent(workingContent);
  const metadataWarnings = mirroredMetadataWarnings({
    title: proposal.title,
    artist: proposal.artist,
    song_number: proposal.song_number,
    content: proposal.content,
  });

  return {
    ok: true,
    proposal,
    validation: {
      ...chordProValidation,
      ok: chordProValidation.ok && metadataWarnings.length === 0,
      metadataWarnings,
    },
    diff: summarizeSongEditDiff(current, proposal),
  };
}
