// SPDX-License-Identifier: AGPL-3.0-only
import {
  getNoteValue,
  transposeChordProSource as transposeChordProSourceShared,
} from "@hosanna/chordpro/parser";

export type TransposeChordProSourceOptions =
  { semitones: number; toKey?: never } | { toKey: string; semitones?: never };

export interface TransposeChordProSourceResult {
  content: string;
  /** Applied interval. For toKey targets this is the shortest ascending shift (0–11). */
  semitones: number;
  /** Explicit direction of the applied interval. */
  direction: "up" | "down" | "none";
  fromKey: string | null;
  toKey: string | null;
}

export function transposeChordProSource(
  source: string,
  options: TransposeChordProSourceOptions | number,
): TransposeChordProSourceResult {
  const shared = transposeChordProSourceShared(source, options);
  const targetingKey = typeof options !== "number" && "toKey" in options && Boolean(options.toKey);

  let applied: number;
  let direction: "up" | "down" | "none";
  if (targetingKey) {
    const from = shared.fromKey ? getNoteValue(shared.fromKey) : undefined;
    const to = options.toKey ? getNoteValue(options.toKey) : undefined;
    applied = from === undefined || to === undefined ? 0 : (to - from + 12) % 12;
    direction = applied === 0 ? "none" : "up";
  } else {
    applied = typeof options === "number" ? options : (options.semitones ?? 0);
    direction = applied === 0 ? "none" : applied > 0 ? "up" : "down";
  }

  return {
    content: shared.content,
    semitones: applied,
    direction,
    fromKey: shared.fromKey,
    toKey: shared.toKey,
  };
}
