// SPDX-License-Identifier: AGPL-3.0-only
import { getChordTheory } from "./chordDictionary";
import {
  type ParsedKey,
  type SpelledNote,
  diatonicSpelling,
  formatSpelledNote,
  isPracticalSpelling,
  mod12,
  normalizeSpelledNote,
  parseKey,
  parseSpelledNote,
  spellChordTone,
  spellKeyName,
  spellPitchClassNote,
  spellTransposedNote,
} from "./noteSpelling";

export function getNoteValue(note: string): number | undefined {
  const parsed = parseSpelledNote(note);
  return parsed ? parsed.note.pitchClass : undefined;
}

export function getSuggestedCapo(
  originalKey: string | undefined,
  transposeVal: number,
): { capo: number; chordShape: string } | null {
  const baseKeyVal = originalKey ? getNoteValue(originalKey) : 0;
  const keyVal = baseKeyVal !== undefined ? baseKeyVal : 0;
  const soundingVal = (keyVal + transposeVal + 240) % 12;

  const EASY_SHAPES: { [val: number]: string } = {
    0: "C",
    7: "G",
    2: "D",
    9: "A",
    4: "E",
  };

  const PREFERRED_OPEN_VALS = [0, 7, 2, 9, 4];

  for (const targetShapeVal of PREFERRED_OPEN_VALS) {
    const neededCapo = (soundingVal - targetShapeVal + 12) % 12;
    if (neededCapo >= 1 && neededCapo <= 7) {
      return {
        capo: neededCapo,
        chordShape: EASY_SHAPES[targetShapeVal],
      };
    }
  }

  return null;
}

export function transposeNote(note: string, semitones: number, preferFlats = false): string {
  const parsed = parseSpelledNote(note);
  if (!parsed) return note;

  const spelled = spellPitchClassNote(
    parsed.note.pitchClass + semitones,
    preferFlats ? "flat" : "sharp",
  );
  const text = formatSpelledNote(spelled);
  return note[0] === note[0].toLowerCase() ? text.toLowerCase() : text;
}

export function transposeKey(key: string, semitones: number): string {
  const parsed = parseKey(key);
  if (!parsed) return key;

  const name = spellKeyName(parsed.note.pitchClass + semitones, parsed.minor);
  const text = name + parsed.rest;
  const first = key.trimStart()[0] ?? "";
  return first === first.toLowerCase() ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

export interface ChordTransposeOptions {
  /** Key the result should be spelled in. */
  key?: string | null;
  /** Key the chord is currently spelled in. */
  fromKey?: string | null;
  preferFlats?: boolean;
}

interface ParsedChordText {
  root: SpelledNote;
  quality: string;
  bass?: SpelledNote;
}

function parseChordText(chord: string): ParsedChordText | null {
  const root = parseSpelledNote(chord, { allowLowercase: false });
  if (!root) return null;

  const remainder = chord.slice(root.length);
  for (let index = remainder.length - 1; index >= 0; index -= 1) {
    if (remainder[index] !== "/") continue;
    const bassText = remainder.slice(index + 1).trim();
    const bass = parseSpelledNote(bassText, { allowLowercase: false });
    if (!bass || bass.length !== bassText.length) continue;
    return { root: root.note, quality: remainder.slice(0, index), bass: bass.note };
  }

  return { root: root.note, quality: remainder };
}

const BASS_DEGREE_BY_INTERVAL: Record<number, number> = {
  0: 0,
  3: 2,
  4: 2,
  7: 4,
  8: 4,
  9: 5,
  10: 6,
  11: 6,
};

// Slash basses that are chord tones follow the chord's own letter spelling
// (E/Ab becomes E/G#), which keeps the bass readable against the root. An
// impractical spelling is only kept when it is the key's own diatonic name
// (E# in F# major).
function chordToneBass(
  root: SpelledNote,
  pitchClass: number,
  quality: string,
  key: ParsedKey | null,
): SpelledNote | null {
  const theory = getChordTheory(formatSpelledNote(root) + quality);
  if (!theory) return null;
  const interval = mod12(pitchClass - theory.rootSemitone);
  if (!theory.intervals.some((value) => mod12(value) === interval)) return null;
  const degreeOffset = BASS_DEGREE_BY_INTERVAL[interval];
  if (degreeOffset === undefined) return null;
  const spelled = spellChordTone(root, degreeOffset, pitchClass);
  if (isPracticalSpelling(spelled)) return spelled;
  const diatonic = key ? diatonicSpelling(key, spelled.pitchClass) : null;
  return diatonic && formatSpelledNote(diatonic) === formatSpelledNote(spelled) ? spelled : null;
}

export function transposeChord(
  chord: string,
  semitones: number,
  options: ChordTransposeOptions = {},
): string {
  if (!chord || semitones === 0) return chord;

  const parsed = parseChordText(chord);
  if (!parsed) return chord;

  const context = {
    fromKey: options.fromKey,
    toKey: options.key,
    preferFlats: options.preferFlats,
  };
  const targetKey = parseKey(options.key);
  const root = spellTransposedNote(parsed.root, semitones, context);
  let quality = parsed.quality;

  if (parsed.bass) {
    const bassPitch = parsed.bass.pitchClass + semitones;
    const spelledBass =
      chordToneBass(root, bassPitch, quality, targetKey) ??
      spellTransposedNote(parsed.bass, semitones, context);
    quality += "/" + formatSpelledNote(spelledBass);
  }

  return formatSpelledNote(root) + quality;
}

export function normalizeChordSpelling(chord: string, key?: string | null): string {
  const parsed = parseChordText(chord);
  if (!parsed) return chord;

  const parsedKey: ParsedKey | null = parseKey(key);
  const root = normalizeSpelledNote(parsed.root, parsedKey);
  let quality = parsed.quality;

  if (parsed.bass) {
    const bass =
      chordToneBass(root, parsed.bass.pitchClass, quality, parsedKey) ??
      normalizeSpelledNote(parsed.bass, parsedKey);
    quality += "/" + formatSpelledNote(bass);
  }

  return formatSpelledNote(root) + quality;
}
