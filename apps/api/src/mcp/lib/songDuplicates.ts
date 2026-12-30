// SPDX-License-Identifier: AGPL-3.0-only
import { getNoteValue } from "@hosanna/chordpro/parser";

export type DuplicateSongRow = {
  id: string;
  title: string;
  artist: string;
  content: string;
  song_number?: number | null;
  ccliSongNumber?: string | null;
};

export type DuplicateReason = "title" | "lyrics" | "chords" | "artist" | "song_number";

export type DuplicateConfidence = "likely" | "possible" | "weak";

export type DuplicateSignalDetail = {
  score: number;
  matched: boolean;
  detail: string;
};

export type DuplicateBreakdown = {
  title: DuplicateSignalDetail;
  lyrics: DuplicateSignalDetail;
  chords: DuplicateSignalDetail;
  artist: DuplicateSignalDetail;
  songNumber: DuplicateSignalDetail;
};

export type DuplicatePair = {
  a: { id: string; title: string; artist: string; song_number?: number | null };
  b: { id: string; title: string; artist: string; song_number?: number | null };
  score: number;
  confidence: DuplicateConfidence;
  reasons: DuplicateReason[];
  breakdown: DuplicateBreakdown;
};

const LOW_WEIGHT_TITLE_TOKENS = new Set([
  "a",
  "an",
  "the",
  "of",
  "in",
  "on",
  "to",
  "for",
  "and",
  "or",
  "with",
  "by",
  "at",
  "from",
  "is",
  "are",
  "de",
  "da",
  "do",
  "das",
  "dos",
  "e",
  "em",
  "no",
  "na",
  "nos",
  "nas",
  "o",
  "os",
  "as",
  "um",
  "uma",
  "para",
  "por",
  "com",
  "sem",
  "que",
  "se",
  "el",
  "la",
  "los",
  "las",
  "del",
  "y",
  "en",
  "con",
  "un",
  "una",
  "song",
  "songs",
  "hino",
  "hinos",
  "cantico",
  "canticos",
  "louvor",
  "louvores",
  "musica",
  "musicas",
  "cancion",
  "canciones",
  "himno",
  "himnos",
  "track",
  "audio",
  "demo",
  "test",
  "teste",
  "audit",
  "mcp",
  "draft",
  "copy",
  "copia",
  "new",
  "nova",
  "novo",
  "part",
  "parte",
  "vol",
  "volume",
  "medley",
  "potpourri",
  "instrumental",
  "intro",
  "outro",
  "versao",
  "version",
  "v1",
  "v2",
  "v3",
]);

const ARRANGEMENT_QUALIFIERS = new Set([
  "acoustic",
  "acustico",
  "acustica",
  "live",
  "ao",
  "vivo",
  "en",
  "piano",
  "guitar",
  "violao",
  "instrumental",
  "playback",
  "chords",
  "cifra",
  "simplified",
  "simplificada",
  "simplificado",
  "easy",
  "facil",
  "key",
  "tom",
  "capo",
  "studio",
  "demo",
  "reprise",
  "short",
  "extended",
  "radio",
  "edit",
  "remix",
  "cover",
  "unplugged",
  "session",
  "sessions",
  "band",
  "banda",
  "coral",
  "choir",
  "congregational",
  "congregacional",
  "orchestra",
  "orquestra",
  "original",
  "tradicional",
  "traditional",
  "translation",
  "traducao",
  "traduccion",
  "english",
  "portugues",
  "espanol",
  "spanish",
  "versao",
  "version",
  "pt",
  "es",
]);

const UNKNOWN_ARTISTS = new Set([
  "",
  "unknown",
  "unknown artist",
  "artista desconhecido",
  "desconhecido",
  "varios",
  "various",
  "various artists",
]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(norm: string): string[] {
  return norm ? norm.split(" ").filter(Boolean) : [];
}

function isArrangementTail(tail: string): boolean {
  const tokens = tokenize(normalizeText(tail));
  if (tokens.length === 0) return false;
  return tokens.every(
    (t) => ARRANGEMENT_QUALIFIERS.has(t) || /^\d+$/.test(t) || /^[a-g][#b]?m?$/.test(t),
  );
}

type PreparedTitle = {
  norm: string;
  core: string;
  tokens: string[];
  segments: string[];
  hadParensOrDash: boolean;
  isArrangementVariant: boolean;
};

function prepareTitle(rawTitle: string): PreparedTitle {
  const norm = normalizeText(rawTitle);
  const tokens = tokenize(norm);
  const segments = rawTitle
    .split(/[\/|]+/)
    .map((s) => normalizeText(s))
    .filter((s) => s.length >= 3);

  const parenMatches = [...rawTitle.matchAll(/\(([^)]+)\)|\[([^\]]+)\]/g)];
  const withoutParens = rawTitle.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").trim();
  const dashSplit = withoutParens.split(/\s+[-:]\s+/);
  let coreRaw = withoutParens;
  let hadArrangementTail = parenMatches.some((m) => isArrangementTail(m[1] ?? m[2] ?? ""));
  if (dashSplit.length > 1) {
    const tail = dashSplit.slice(1).join(" ");
    if (
      isArrangementTail(tail) ||
      /^hino\s+\d+$/i.test(normalizeText(tail)) ||
      /^\d+$/.test(normalizeText(tail))
    ) {
      coreRaw = dashSplit[0]!;
      if (isArrangementTail(tail)) hadArrangementTail = true;
    } else if (dashSplit[0]!.trim().length >= 4) {
      coreRaw = dashSplit[0]!;
    }
  }

  const core = normalizeText(coreRaw) || norm;
  return {
    norm,
    core,
    tokens,
    segments,
    hadParensOrDash: parenMatches.length > 0 || dashSplit.length > 1,
    isArrangementVariant: hadArrangementTail,
  };
}

function staticTokenWeight(token: string): number {
  if (LOW_WEIGHT_TITLE_TOKENS.has(token) || /^\d+$/.test(token)) return 0.15;
  if (token.length <= 2) return 0.25;
  return 1.0;
}

function extractDirective(content: string, names: string[]): string {
  const re = new RegExp(`\\{(?:${names.join("|")}):\\s*([^}]+)\\}`, "i");
  const m = content.match(re);
  return m?.[1]?.trim() ?? "";
}

function prepareArtist(artist: string, content: string): string {
  let norm = normalizeText(artist);
  if (UNKNOWN_ARTISTS.has(norm)) {
    const fromContent = extractDirective(content, ["artist", "a", "composer"]);
    norm = normalizeText(fromContent);
  }
  return UNKNOWN_ARTISTS.has(norm) ? "" : norm;
}

type PreparedLyrics = {
  words: string[];
  lines: Set<string>;
  shingles: Set<string>;
};

function makeShingles(items: string[], size: number): Set<string> {
  const out = new Set<string>();
  if (items.length < size) return out;
  for (let i = 0; i <= items.length - size; i++) {
    out.add(items.slice(i, i + size).join(" "));
  }
  return out;
}

function prepareLyrics(content: string): PreparedLyrics {
  const rawLines = content
    .replace(/\{[^}]*\}/g, "\n")
    .replace(/\[[^\]]*\]/g, "")
    .split(/\r?\n/)
    .map((line) => normalizeText(line))
    .filter((line) => line.length >= 4);

  const lines = new Set(rawLines);
  const words = rawLines.flatMap((line) => tokenize(line));
  const shingleSize = words.length >= 6 ? 3 : 2;
  const shingles = makeShingles(words, shingleSize);
  return { words, lines, shingles };
}

type PreparedChords = {
  raw: string[];
  relative: string[];
  shingles: Set<string>;
};

function parseChordToken(token: string): { rootPitch: number; quality: string } | null {
  const trimmed = token.trim();
  const m = trimmed.match(/^([A-G][#b]?)(.*)$/);
  if (!m) return null;
  const root = m[1]!;
  const rest = m[2] ?? "";
  // Reject non-chord markers like [Chorus], [Bridge], [All]
  if (rest && !/^(?:m|maj|min|dim|aug|sus|add|\d|\/[A-G][#b]?)*$/i.test(rest)) {
    return null;
  }
  const pitch = getNoteValue(root);
  if (pitch == null || pitch < 0) return null;
  const slashIdx = rest.indexOf("/");
  const quality = (slashIdx >= 0 ? rest.slice(0, slashIdx) : rest)
    .toLowerCase()
    .replace(/^min/, "m");
  return { rootPitch: pitch, quality };
}

function prepareChords(content: string): PreparedChords {
  const matches = [...content.matchAll(/\[([^\]]+)\]/g)];
  const parsed: Array<{ label: string; rootPitch: number; quality: string }> = [];
  for (const m of matches) {
    const info = parseChordToken(m[1]!);
    if (!info) continue;
    const label = `${info.rootPitch}:${info.quality}`;
    if (parsed.length === 0 || parsed[parsed.length - 1]!.label !== label) {
      parsed.push({ label, ...info });
    }
  }
  const raw = parsed.map((c) => c.label);
  const basePitch = parsed[0]?.rootPitch ?? 0;
  const relative = parsed.map((c) => `${(c.rootPitch - basePitch + 12) % 12}:${c.quality}`);
  const shingleSize = relative.length >= 5 ? 3 : 2;
  const shingles = makeShingles(relative, shingleSize);
  return { raw, relative, shingles };
}

function setIntersectionSize(a: Set<string>, b: Set<string>): number {
  let count = 0;
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  for (const item of smaller) {
    if (larger.has(item)) count++;
  }
  return count;
}

function scoreTitle(
  a: PreparedTitle,
  b: PreparedTitle,
  tokenWeights: Map<string, number>,
): DuplicateSignalDetail {
  if (!a.norm || !b.norm) {
    return { score: 0, matched: false, detail: "title missing on one or both songs" };
  }
  if (a.norm === b.norm) {
    return { score: 1, matched: true, detail: "exact normalized title match" };
  }

  if (a.core.length >= 3 && a.core === b.core) {
    if (a.isArrangementVariant || b.isArrangementVariant) {
      return {
        score: 0.94,
        matched: true,
        detail: "same core title with alternate arrangement qualifier",
      };
    }
    if (a.hadParensOrDash || b.hadParensOrDash) {
      return {
        score: 0.86,
        matched: true,
        detail: "same core title with subtitle or suffix",
      };
    }
  }

  if (
    (b.segments.length > 1 && b.segments.includes(a.norm)) ||
    (a.segments.length > 1 && a.segments.includes(b.norm))
  ) {
    return {
      score: 0.88,
      matched: true,
      detail: "matches alternate or medley title segment",
    };
  }

  const setA = new Set(a.tokens);
  const setB = new Set(b.tokens);
  const union = new Set([...setA, ...setB]);
  if (union.size === 0) {
    return { score: 0, matched: false, detail: "no comparable title tokens" };
  }

  let prefixLen = 0;
  const minLen = Math.min(a.tokens.length, b.tokens.length);
  while (prefixLen < minLen && a.tokens[prefixLen] === b.tokens[prefixLen]) {
    prefixLen++;
  }

  if (prefixLen > 0 && a.tokens.length > prefixLen && b.tokens.length > prefixLen) {
    const suffixA = a.tokens.slice(prefixLen);
    const suffixB = b.tokens.slice(prefixLen);
    const setSuffixB = new Set(suffixB);
    const suffixOverlap = suffixA.some((t) => setSuffixB.has(t));
    if (!suffixOverlap) {
      const prefixTokens = a.tokens.slice(0, prefixLen);
      const avgPrefixStatic =
        prefixTokens.reduce((sum, t) => sum + staticTokenWeight(t), 0) / prefixTokens.length;
      const diffA = suffixA.join(" ");
      const diffB = suffixB.join(" ");
      if (avgPrefixStatic < 0.6) {
        return {
          score: 0.2,
          matched: false,
          detail: `shared generic prefix only; diverging tokens (${diffA} vs ${diffB})`,
        };
      }
      return {
        score: 0.42,
        matched: false,
        detail: `shared prefix with diverging suffix tokens (${diffA} vs ${diffB})`,
      };
    }
  }

  let interWeight = 0;
  let unionWeight = 0;
  let sumA = 0;
  let sumB = 0;
  const matchedTokens: string[] = [];

  for (const t of setA) sumA += tokenWeights.get(t) ?? staticTokenWeight(t);
  for (const t of setB) sumB += tokenWeights.get(t) ?? staticTokenWeight(t);
  for (const t of union) {
    const w = tokenWeights.get(t) ?? staticTokenWeight(t);
    unionWeight += w;
    if (setA.has(t) && setB.has(t)) {
      interWeight += w;
      matchedTokens.push(t);
    }
  }

  const weightedJaccard = unionWeight > 0 ? interWeight / unionWeight : 0;
  const minSum = Math.min(sumA, sumB);
  const weightedContainment =
    minSum >= 1.5 && matchedTokens.some((t) => staticTokenWeight(t) >= 0.8)
      ? (interWeight / minSum) * 0.85
      : 0;

  const score = round2(Math.min(0.92, Math.max(weightedJaccard, weightedContainment)));
  const matched = score >= 0.65;
  return {
    score,
    matched,
    detail: matched
      ? `distinctive title token overlap (${score})`
      : `low distinctive title overlap (${score})`,
  };
}

function scoreLyrics(
  a: PreparedLyrics,
  b: PreparedLyrics,
): { signal: DuplicateSignalDetail; conflict: boolean } {
  if (a.words.length < 4 || b.words.length < 4) {
    return {
      signal: { score: 0, matched: false, detail: "insufficient lyrics to compare" },
      conflict: false,
    };
  }

  const shingleInter = setIntersectionSize(a.shingles, b.shingles);
  const shingleUnion = a.shingles.size + b.shingles.size - shingleInter;
  const shingleJaccard = shingleUnion > 0 ? shingleInter / shingleUnion : 0;
  const minShingles = Math.min(a.shingles.size, b.shingles.size);
  const shingleContainment = minShingles > 0 ? (shingleInter / minShingles) * 0.92 : 0;

  let lineContainment = 0;
  if (a.lines.size >= 2 && b.lines.size >= 2) {
    const lineInter = setIntersectionSize(a.lines, b.lines);
    lineContainment = (lineInter / Math.min(a.lines.size, b.lines.size)) * 0.88;
  }

  const raw = Math.min(1, Math.max(shingleJaccard, shingleContainment, lineContainment));
  const score = round2(raw);
  const matched = score >= 0.5;
  const conflict = score < 0.12 && a.words.length >= 6 && b.words.length >= 6;

  return {
    signal: {
      score,
      matched,
      detail: matched
        ? `lyric similarity ${score}`
        : conflict
          ? `different lyrics (${score})`
          : `low lyric overlap (${score})`,
    },
    conflict,
  };
}

function scoreChords(a: PreparedChords, b: PreparedChords): DuplicateSignalDetail {
  if (a.relative.length < 4 || b.relative.length < 4) {
    return { score: 0, matched: false, detail: "insufficient chords to compare" };
  }
  const inter = setIntersectionSize(a.shingles, b.shingles);
  const union = a.shingles.size + b.shingles.size - inter;
  const jaccard = union > 0 ? inter / union : 0;
  const minSize = Math.min(a.shingles.size, b.shingles.size);
  const containment = minSize > 0 ? (inter / minSize) * 0.9 : 0;
  const score = round2(Math.min(1, Math.max(jaccard, containment)));
  const matched = score >= 0.65;
  return {
    score,
    matched,
    detail: matched
      ? `chord progression similarity ${score} (transposition-invariant)`
      : `different chord progression (${score})`,
  };
}

function scoreArtist(
  a: string,
  b: string,
  rawA: string,
  rawB: string,
): { signal: DuplicateSignalDetail; conflict: boolean } {
  if (!a || !b) {
    return {
      signal: { score: 0, matched: false, detail: "artist missing on one or both songs" },
      conflict: false,
    };
  }
  if (a === b) {
    return {
      signal: { score: 1, matched: true, detail: `same artist (${rawA.trim()})` },
      conflict: false,
    };
  }
  if (a.includes(b) || b.includes(a)) {
    return {
      signal: {
        score: 0.85,
        matched: true,
        detail: `matching artist (${rawA.trim()} / ${rawB.trim()})`,
      },
      conflict: false,
    };
  }
  const ta = new Set(tokenize(a).filter((w) => w.length > 1));
  const tb = new Set(tokenize(b).filter((w) => w.length > 1));
  const inter = setIntersectionSize(ta, tb);
  const union = ta.size + tb.size - inter;
  const jaccard = union > 0 ? round2(inter / union) : 0;
  if (jaccard >= 0.5) {
    return {
      signal: {
        score: jaccard,
        matched: true,
        detail: `similar artist (${rawA.trim()} / ${rawB.trim()})`,
      },
      conflict: false,
    };
  }
  return {
    signal: {
      score: 0,
      matched: false,
      detail: `different artists (${rawA.trim()} vs ${rawB.trim()})`,
    },
    conflict: true,
  };
}

function scoreSongNumber(
  a: DuplicateSongRow,
  b: DuplicateSongRow,
): { signal: DuplicateSignalDetail; ccliMatched: boolean; conflict: boolean } {
  const ccliA = a.ccliSongNumber?.trim() ?? "";
  const ccliB = b.ccliSongNumber?.trim() ?? "";
  if (ccliA && ccliB) {
    if (ccliA === ccliB) {
      return {
        signal: { score: 1, matched: true, detail: `same CCLI number (${ccliA})` },
        ccliMatched: true,
        conflict: false,
      };
    }
    return {
      signal: { score: 0, matched: false, detail: `different CCLI numbers (${ccliA} vs ${ccliB})` },
      ccliMatched: false,
      conflict: true,
    };
  }

  if (a.song_number != null && b.song_number != null) {
    if (a.song_number === b.song_number) {
      return {
        signal: { score: 0.95, matched: true, detail: `same song number (#${a.song_number})` },
        ccliMatched: false,
        conflict: false,
      };
    }
    return {
      signal: {
        score: 0,
        matched: false,
        detail: `different song numbers (#${a.song_number} vs #${b.song_number})`,
      },
      ccliMatched: false,
      conflict: false,
    };
  }

  return {
    signal: { score: 0, matched: false, detail: "song number not available on both songs" },
    ccliMatched: false,
    conflict: false,
  };
}

/**
 * Read-only duplicate detection combining distinctive title tokens, lyrics,
 * transposition-invariant chord progressions, artist, and song/CCLI numbers.
 */
export function findSongDuplicates(
  songs: DuplicateSongRow[],
  opts?: { minScore?: number; limit?: number },
): { pairs: DuplicatePair[]; scanned: number } {
  const minScore = opts?.minScore ?? 0.72;
  const limit = opts?.limit ?? 50;
  const maxN = Math.min(songs.length, 400);
  const sample = songs.slice(0, maxN);

  const prepared = sample.map((s) => ({
    row: s,
    title: prepareTitle(s.title),
    artistNorm: prepareArtist(s.artist, s.content),
    lyrics: prepareLyrics(s.content),
    chords: prepareChords(s.content),
  }));

  const docFreq = new Map<string, number>();
  for (const item of prepared) {
    for (const token of new Set(item.title.tokens)) {
      docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
    }
  }
  const tokenWeights = new Map<string, number>();
  for (const [token, df] of docFreq) {
    const base = staticTokenWeight(token);
    const idf = maxN >= 5 ? Math.min(1.5, Math.log(1 + maxN / (1 + df))) : 1;
    tokenWeights.set(token, base * idf);
  }

  const pairs: DuplicatePair[] = [];

  for (let i = 0; i < maxN; i++) {
    for (let j = i + 1; j < maxN; j++) {
      const a = prepared[i]!;
      const b = prepared[j]!;

      const title = scoreTitle(a.title, b.title, tokenWeights);
      const { signal: lyrics, conflict: lyricsConflict } = scoreLyrics(a.lyrics, b.lyrics);
      const chords = scoreChords(a.chords, b.chords);
      const { signal: artist, conflict: artistConflict } = scoreArtist(
        a.artistNorm,
        b.artistNorm,
        a.row.artist,
        b.row.artist,
      );
      const {
        signal: songNumber,
        ccliMatched,
        conflict: numberConflict,
      } = scoreSongNumber(a.row, b.row);

      const reasons: DuplicateReason[] = [];
      if (title.matched) reasons.push("title");
      if (lyrics.matched) reasons.push("lyrics");
      if (chords.matched) reasons.push("chords");
      if (artist.matched) reasons.push("artist");
      if (songNumber.matched) reasons.push("song_number");

      let score = 0;
      if (lyrics.score >= 0.75) {
        const titleFactor = title.matched ? (title.score + lyrics.score) / 2 : lyrics.score;
        score = title.matched ? 0.88 + 0.12 * titleFactor : 0.78 + 0.14 * lyrics.score;
        if (chords.matched) score += 0.03;
        if (artist.matched) score += 0.03;
        if (songNumber.matched) score += 0.03;
      } else if (ccliMatched) {
        score = 0.86 + 0.05 * title.score + 0.05 * chords.score + 0.04 * artist.score;
      } else if (songNumber.matched && (chords.matched || title.matched || artist.matched)) {
        score = 0.76 + 0.12 * Math.max(chords.score, title.score) + 0.06 * artist.score;
      } else if (title.matched && chords.matched && !artistConflict && !numberConflict) {
        score = 0.74 + 0.14 * title.score + 0.1 * chords.score + (artist.matched ? 0.04 : 0);
      } else if (title.matched && lyrics.matched) {
        score = 0.74 + 0.14 * title.score + 0.12 * lyrics.score;
      } else if (title.matched) {
        if (artistConflict && lyricsConflict) {
          score = Math.min(0.38, title.score * 0.4);
        } else if (artistConflict) {
          score = Math.min(0.58, title.score * 0.62);
        } else if (lyricsConflict) {
          score = Math.min(0.52, title.score * 0.55);
        } else {
          score =
            title.score * 0.82 + (artist.matched ? 0.08 : 0) + (songNumber.matched ? 0.08 : 0);
        }
      } else if (lyrics.matched) {
        score =
          0.62 + 0.18 * lyrics.score + (chords.matched ? 0.06 : 0) + (artist.matched ? 0.06 : 0);
      } else if (title.score > 0) {
        score = title.score * 0.55;
      }

      if (numberConflict && !lyrics.matched) {
        score = Math.min(score, 0.55);
      }

      score = round2(Math.min(1, Math.max(0, score)));

      const translationCorroborated = (ccliMatched || songNumber.matched) && chords.matched;
      const strongCorroboration =
        reasons.length >= 2 || lyrics.score >= 0.88 || (ccliMatched && !numberConflict);
      let confidence: DuplicateConfidence = "weak";
      if (
        score >= 0.82 &&
        strongCorroboration &&
        (translationCorroborated || !(artistConflict && !lyrics.matched))
      ) {
        confidence = "likely";
      } else if (
        score >= 0.68 &&
        (translationCorroborated || !(artistConflict && lyricsConflict))
      ) {
        confidence = "possible";
      }

      if (reasons.length > 0 && score >= minScore) {
        pairs.push({
          a: {
            id: a.row.id,
            title: a.row.title,
            artist: a.row.artist,
            ...(a.row.song_number !== undefined ? { song_number: a.row.song_number } : {}),
          },
          b: {
            id: b.row.id,
            title: b.row.title,
            artist: b.row.artist,
            ...(b.row.song_number !== undefined ? { song_number: b.row.song_number } : {}),
          },
          score,
          confidence,
          reasons,
          breakdown: {
            title,
            lyrics,
            chords,
            artist,
            songNumber,
          },
        });
      }
    }
  }

  pairs.sort((x, y) => y.score - x.score);
  return { pairs: pairs.slice(0, limit), scanned: maxN };
}
