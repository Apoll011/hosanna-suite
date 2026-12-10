// SPDX-License-Identifier: AGPL-3.0-only

export type AccidentalBias = "sharp" | "flat" | "neutral";

export interface SpelledNote {
  letter: string;
  accidental: number;
  pitchClass: number;
}

export interface ParsedKey {
  note: SpelledNote;
  minor: boolean;
  /** Text following the note and mode token, kept verbatim ("m", " minor", ...). */
  rest: string;
  fifths: number;
  bias: AccidentalBias;
  steps: number[];
}

export interface NoteTransposeContext {
  fromKey?: string | null;
  toKey?: string | null;
  preferFlats?: boolean;
}

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11];
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10];

const SHARP_PALETTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_PALETTE = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const NEUTRAL_PALETTE = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

const ACCIDENTAL_CHARS: Record<string, number> = {
  "#": 1,
  "\u266F": 1,
  b: -1,
  "\u266D": -1,
};

const ACCENTED_SOLFEGE: Array<{ pattern: RegExp; letterIndex: number }> = [
  { pattern: /^(d\u00F3)/i, letterIndex: 0 },
  { pattern: /^(r\u00E9)/i, letterIndex: 1 },
  { pattern: /^(f\u00E1)/i, letterIndex: 3 },
  { pattern: /^(l\u00E1)/i, letterIndex: 5 },
];

const PLAIN_SOLFEGE: Array<{ pattern: RegExp; letterIndex: number }> = [
  { pattern: /^(sol)/i, letterIndex: 4 },
  { pattern: /^(do|ut)/i, letterIndex: 0 },
  { pattern: /^(re)/i, letterIndex: 1 },
  { pattern: /^(mi)/i, letterIndex: 2 },
  { pattern: /^(fa)/i, letterIndex: 3 },
  { pattern: /^(la)/i, letterIndex: 5 },
  { pattern: /^(si)/i, letterIndex: 6 },
];

// Circle-of-fifths position of each natural note. A sharp adds seven positions
// for the same letter, a flat removes seven (F# major is +6, Fb major is -8).
const NATURAL_FIFTHS = [0, 2, 4, -1, 1, 3, 5];

const IMPRACTICAL_NAMES = new Set(["B#", "E#", "Cb", "Fb"]);

export function mod12(value: number): number {
  return ((value % 12) + 12) % 12;
}

function mod7(value: number): number {
  return ((value % 7) + 7) % 7;
}

function normalizeAccidental(value: number): number {
  return ((value + 6) % 12) - 6;
}

function accidentalSuffix(note: SpelledNote): string {
  if (note.accidental > 0) return "#".repeat(note.accidental);
  if (note.accidental < 0) return "b".repeat(-note.accidental);
  return "";
}

export function isPracticalSpelling(note: SpelledNote): boolean {
  return (
    Math.abs(note.accidental) <= 1 && !IMPRACTICAL_NAMES.has(note.letter + accidentalSuffix(note))
  );
}

export function formatSpelledNote(note: SpelledNote): string {
  return note.letter + accidentalSuffix(note);
}

export interface ParsedNoteToken {
  note: SpelledNote;
  length: number;
}

export interface ParseNoteOptions {
  allowLowercase?: boolean;
}

export function parseSpelledNote(
  text: string,
  options: ParseNoteOptions = {},
): ParsedNoteToken | null {
  if (!text) return null;
  const allowLowercase = options.allowLowercase ?? true;

  let letterIndex = -1;
  let consumed = 0;

  for (const entry of ACCENTED_SOLFEGE) {
    const match = text.match(entry.pattern);
    if (match) {
      letterIndex = entry.letterIndex;
      consumed = match[1].length;
      break;
    }
  }

  if (letterIndex === -1) {
    const head = text[0];
    const upper = head.toUpperCase();
    if (LETTERS.includes(upper)) {
      if (!allowLowercase && head !== upper) return null;
      letterIndex = LETTERS.indexOf(upper);
      consumed = 1;
    } else {
      for (const entry of PLAIN_SOLFEGE) {
        const match = text.match(entry.pattern);
        if (match) {
          letterIndex = entry.letterIndex;
          consumed = match[1].length;
          break;
        }
      }
    }
  }

  if (letterIndex === -1) return null;

  let accidental = 0;
  while (consumed < text.length) {
    const delta = ACCIDENTAL_CHARS[text[consumed]];
    if (delta === undefined) break;
    accidental += delta;
    consumed += 1;
    if (Math.abs(accidental) > 2) return null;
  }

  return {
    note: {
      letter: LETTERS[letterIndex],
      accidental,
      pitchClass: mod12(NATURAL_PITCH_CLASSES[letterIndex] + accidental),
    },
    length: consumed,
  };
}

export function spellNoteWithLetter(letterIndex: number, pitchClass: number): SpelledNote {
  const index = mod7(letterIndex);
  const pc = mod12(pitchClass);
  return {
    letter: LETTERS[index],
    accidental: normalizeAccidental(pc - NATURAL_PITCH_CLASSES[index]),
    pitchClass: pc,
  };
}

export function spellChordTone(
  root: SpelledNote,
  degreeOffset: number,
  pitchClass: number,
): SpelledNote {
  return spellNoteWithLetter(LETTERS.indexOf(root.letter) + degreeOffset, pitchClass);
}

export function spellPitchClassNote(pitchClass: number, bias: AccidentalBias): SpelledNote {
  const palette =
    bias === "flat" ? FLAT_PALETTE : bias === "sharp" ? SHARP_PALETTE : NEUTRAL_PALETTE;
  const parsed = parseSpelledNote(palette[mod12(pitchClass)]);
  // Palettes are fixed valid names, so parsing cannot fail.
  return parsed!.note;
}

function keySignature(note: SpelledNote): { fifths: number; bias: AccidentalBias } {
  const fifths = NATURAL_FIFTHS[LETTERS.indexOf(note.letter)] + 7 * note.accidental;
  return { fifths, bias: fifths > 0 ? "sharp" : fifths < 0 ? "flat" : "neutral" };
}

export function parseKey(key: string | null | undefined): ParsedKey | null {
  if (!key) return null;
  const trimmed = key.trim();
  const parsed = parseSpelledNote(trimmed, { allowLowercase: true });
  if (!parsed) return null;
  const rest = trimmed.slice(parsed.length);
  const minor = /^(?:m(?!aj)|min|minor|menor)/i.test(rest);
  const relativeMajor = minor
    ? spellNoteWithLetter(LETTERS.indexOf(parsed.note.letter) + 2, parsed.note.pitchClass + 3)
    : parsed.note;
  const signature = keySignature(relativeMajor);
  return {
    note: parsed.note,
    minor,
    rest,
    fifths: signature.fifths,
    bias: signature.bias,
    steps: minor ? MINOR_STEPS : MAJOR_STEPS,
  };
}

function keyAccidentalWeight(note: SpelledNote, minor: boolean): number {
  const steps = minor ? MINOR_STEPS : MAJOR_STEPS;
  const tonicLetter = LETTERS.indexOf(note.letter);
  let weight = 0;
  for (let degree = 0; degree < steps.length; degree += 1) {
    const letterIndex = mod7(tonicLetter + degree);
    const pc = mod12(note.pitchClass + steps[degree]);
    weight += Math.abs(normalizeAccidental(pc - NATURAL_PITCH_CLASSES[letterIndex]));
  }
  return weight;
}

export function spellKeyName(pitchClass: number, minor: boolean): string {
  const sharpName = SHARP_PALETTE[mod12(pitchClass)];
  const flatName = FLAT_PALETTE[mod12(pitchClass)];
  if (sharpName === flatName) return sharpName;

  const sharpNote = parseSpelledNote(sharpName)!.note;
  const flatNote = parseSpelledNote(flatName)!.note;
  const sharpWeight = keyAccidentalWeight(sharpNote, minor);
  const flatWeight = keyAccidentalWeight(flatNote, minor);
  // F#/Gb and D#m/Ebm cost the same; sharps keep chord roots off Cb/Fb.
  return flatWeight < sharpWeight ? flatName : sharpName;
}

export function diatonicSpelling(key: ParsedKey, pitchClass: number): SpelledNote | null {
  const target = mod12(pitchClass);
  for (let degree = 0; degree < key.steps.length; degree += 1) {
    if (mod12(key.note.pitchClass + key.steps[degree]) !== target) continue;
    return spellNoteWithLetter(LETTERS.indexOf(key.note.letter) + degree, target);
  }
  return null;
}

/**
 * Spell a transposed pitch. With both keys the source's scale-degree
 * relationship is preserved (a flat sixth stays a flat sixth); a single key
 * falls back to its diatonic spelling, and with no key the source accidental
 * family wins. B#, Cb, Fb and double accidentals are reduced to the common
 * enharmonic unless they are the target key's own diatonic spelling (E# in F#).
 */
export function spellTransposedNote(
  note: SpelledNote,
  semitones: number,
  context: NoteTransposeContext = {},
): SpelledNote {
  const target = mod12(note.pitchClass + semitones);
  const from = parseKey(context.fromKey);
  const to = parseKey(context.toKey);

  if (from && to) {
    const degree = mod7(LETTERS.indexOf(note.letter) - LETTERS.indexOf(from.note.letter));
    const sourceDegreePitch = mod12(from.note.pitchClass + from.steps[degree]);
    const alteration = normalizeAccidental(note.pitchClass - sourceDegreePitch);
    const targetDegreePitch = mod12(to.note.pitchClass + to.steps[degree] + alteration);
    const spelled = spellNoteWithLetter(
      LETTERS.indexOf(to.note.letter) + degree,
      targetDegreePitch,
    );
    if (spelled.pitchClass === target && (isPracticalSpelling(spelled) || alteration === 0)) {
      return spelled;
    }
    return spellPitchClassNote(target, to.bias);
  }

  if (to) {
    const diatonic = diatonicSpelling(to, target);
    if (diatonic && isPracticalSpelling(diatonic)) return diatonic;
    return spellPitchClassNote(target, to.bias);
  }

  const bias: AccidentalBias = context.preferFlats
    ? "flat"
    : note.accidental < 0
      ? "flat"
      : note.accidental > 0
        ? "sharp"
        : "neutral";
  return spellPitchClassNote(target, bias);
}

/**
 * Display-time cleanup: only impractical spellings (B#, E#, Cb, Fb, double
 * accidentals) are rewritten, preferring the key's own diatonic name. Practical
 * spellings are left alone so deliberate user choices are not rewritten.
 */
export function normalizeSpelledNote(note: SpelledNote, key?: ParsedKey | null): SpelledNote {
  if (isPracticalSpelling(note)) return note;
  if (key) {
    const diatonic = diatonicSpelling(key, note.pitchClass);
    if (diatonic) return diatonic;
    return spellPitchClassNote(note.pitchClass, key.bias);
  }
  const bias: AccidentalBias =
    note.accidental < 0 ? "flat" : note.accidental > 0 ? "sharp" : "neutral";
  return spellPitchClassNote(note.pitchClass, bias);
}
