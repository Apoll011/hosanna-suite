// SPDX-License-Identifier: AGPL-3.0-only

const PRIORITY_TRANSLATIONS = ["ARA", "NVI", "NTLH", "ARK", "ARC"];

export interface BibleTranslation {
  short_name: string;
  full_name: string;
}

export const FALLBACK_TRANSLATIONS: BibleTranslation[] = [
  { short_name: "ARA", full_name: "Almeida Revista e Atualizada" },
  { short_name: "NVI", full_name: "Nova Versão Internacional" },
  { short_name: "NTLH", full_name: "Nova Tradução na Linguagem de Hoje" },
  { short_name: "ARC", full_name: "Almeida Revista e Corrigida" },
  { short_name: "NVT", full_name: "Nova Versão Transformadora" },
  { short_name: "KJV", full_name: "King James Version" },
];

export function sortTranslations(translations: BibleTranslation[]): BibleTranslation[] {
  const priority = new Map(PRIORITY_TRANSLATIONS.map((id, i) => [id, i]));
  return [...translations].sort((a, b) => {
    const pa = priority.get(a.short_name) ?? 999;
    const pb = priority.get(b.short_name) ?? 999;
    if (pa !== pb) return pa - pb;
    return a.full_name.localeCompare(b.full_name);
  });
}

export function normalizeBookName(name: string): string {
  let normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  normalized = normalized.replace(/^(primeira|primeiro|1|i)\s+/, "1");
  normalized = normalized.replace(/^(segunda|segundo|2|ii)\s+/, "2");
  normalized = normalized.replace(/^(terceira|terceiro|3|iii)\s+/, "3");

  return normalized.replace(/\s+/g, "");
}

const BOOK_NAME_MAP: Record<string, number> = {
  genesis: 1,
  gn: 1,
  exodo: 2,
  ex: 2,
  levitico: 3,
  lv: 3,
  numeros: 4,
  nm: 4,
  deuteronomio: 5,
  dt: 5,
  josue: 6,
  js: 6,
  juizes: 7,
  jz: 7,
  rute: 8,
  rt: 8,
  "1samuel": 9,
  "1sm": 9,
  "2samuel": 10,
  "2sm": 10,
  "1reis": 11,
  "1rs": 11,
  "2reis": 12,
  "2rs": 12,
  "1cronicas": 13,
  "1cr": 13,
  "2cronicas": 14,
  "2cr": 14,
  esdras: 15,
  ed: 15,
  neemias: 16,
  ne: 16,
  ester: 17,
  et: 17,
  jo: 18,
  job: 18,
  salmos: 19,
  salmo: 19,
  sl: 19,
  proverbios: 20,
  pv: 20,
  eclesiastes: 21,
  ec: 21,
  canticos: 22,
  cantares: 22,
  ct: 22,
  canticodoscanticos: 22,
  cantaresdesalomao: 22,
  isaias: 23,
  is: 23,
  jeremias: 24,
  jr: 24,
  lamentacoes: 25,
  lm: 25,
  ezequiel: 26,
  ez: 26,
  daniel: 27,
  dn: 27,
  oseias: 28,
  os: 28,
  joel: 29,
  jl: 29,
  amos: 30,
  am: 30,
  obadias: 31,
  ob: 31,
  jonas: 32,
  jn: 32,
  miqueias: 33,
  mq: 33,
  naum: 34,
  na: 34,
  habacuque: 35,
  hc: 35,
  sofonias: 36,
  sf: 36,
  ageu: 37,
  ag: 37,
  zacarias: 38,
  zc: 38,
  malaquias: 39,
  ml: 39,
  mateus: 40,
  mt: 40,
  marcos: 41,
  mc: 41,
  lucas: 42,
  lc: 42,
  joao: 43,
  atos: 44,
  at: 44,
  romanos: 45,
  rm: 45,
  "1corintios": 46,
  "1co": 46,
  "2corintios": 47,
  "2co": 47,
  galatas: 48,
  gl: 48,
  efesios: 49,
  ef: 49,
  filipenses: 50,
  fp: 50,
  fl: 50,
  colossenses: 51,
  cl: 51,
  "1tessalonicenses": 52,
  "1ts": 52,
  "2tessalonicenses": 53,
  "2ts": 53,
  "1timoteo": 54,
  "1tm": 54,
  "2timoteo": 55,
  "2tm": 55,
  tito: 56,
  tt: 56,
  filemom: 57,
  fm: 57,
  filemon: 57,
  hebreus: 58,
  hb: 58,
  tiago: 59,
  tg: 59,
  "1pedro": 60,
  "1pe": 60,
  "2pedro": 61,
  "2pe": 61,
  "1joao": 62,
  "1jo": 62,
  "2joao": 63,
  "2jo": 63,
  "3joao": 64,
  "3jo": 64,
  judas: 65,
  jd: 65,
  apocalipse: 66,
  ap: 66,
};

export const PRETTY_BOOK_NAMES: Record<number, string> = {
  1: "Gênesis",
  2: "Êxodo",
  3: "Levítico",
  4: "Números",
  5: "Deuteronômio",
  6: "Josué",
  7: "Juízes",
  8: "Rute",
  9: "1 Samuel",
  10: "2 Samuel",
  11: "1 Reis",
  12: "2 Reis",
  13: "1 Crônicas",
  14: "2 Crônicas",
  15: "Esdras",
  16: "Neemias",
  17: "Ester",
  18: "Jó",
  19: "Salmos",
  20: "Provérbios",
  21: "Eclesiastes",
  22: "Cânticos",
  23: "Isaías",
  24: "Jeremias",
  25: "Lamentações",
  26: "Ezequiel",
  27: "Daniel",
  28: "Oseias",
  29: "Joel",
  30: "Amós",
  31: "Obadias",
  32: "Jonas",
  33: "Miqueias",
  34: "Naum",
  35: "Habacuque",
  36: "Sofonias",
  37: "Ageu",
  38: "Zacarias",
  39: "Malaquias",
  40: "Mateus",
  41: "Marcos",
  42: "Lucas",
  43: "João",
  44: "Atos",
  45: "Romanos",
  46: "1 Coríntios",
  47: "2 Coríntios",
  48: "Gálatas",
  49: "Efésios",
  50: "Filipenses",
  51: "Colossenses",
  52: "1 Tessalonicenses",
  53: "2 Tessalonicenses",
  54: "1 Timóteo",
  55: "2 Timóteo",
  56: "Tito",
  57: "Filemom",
  58: "Hebreus",
  59: "Tiago",
  60: "1 Pedro",
  61: "2 Pedro",
  62: "1 João",
  63: "2 João",
  64: "3 João",
  65: "Judas",
  66: "Apocalipse",
};

export interface ParsedPassage {
  bookId: number;
  chapter: number;
  startVerse?: number;
  endVerse?: number;
  raw: string;
}

export async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(id);
    return response;
  } catch (error) {
    clearTimeout(id);
    throw error;
  }
}

export function extractVerseText(
  chapterVerses: Array<{ verse?: string | number; text?: string }>,
  startVerse?: number,
  endVerse?: number,
): string {
  const lines: string[] = [];
  for (const item of chapterVerses) {
    const vn = parseInt(item.verse as string, 10);
    if (startVerse !== undefined && vn < startVerse) continue;
    if (endVerse !== undefined && vn > endVerse) continue;

    const cleanText = (item.text || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/\s+/g, " ")
      .trim();

    lines.push(`${vn} ${cleanText}`);
  }
  return lines.join("\n");
}

export function parsePassageInput(input: string): ParsedPassage | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const match = trimmed.match(/^(.+?)\s+(\d+)(?:[:.,]\s*(\d+)(?:\s*[-–,]\s*(\d+))?)?$/);
  if (!match) return null;

  const rawBookStr = match[1];
  const chapter = parseInt(match[2], 10);
  const startVerse = match[3] ? parseInt(match[3], 10) : undefined;
  const endVerse = match[4] ? parseInt(match[4], 10) : startVerse;

  const normalized = normalizeBookName(rawBookStr);
  const bookId = BOOK_NAME_MAP[normalized];

  if (!bookId) return null;

  return { bookId, chapter, startVerse, endVerse, raw: trimmed };
}
