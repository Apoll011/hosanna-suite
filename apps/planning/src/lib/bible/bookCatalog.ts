/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { BibleBook } from "./types";

export interface CanonicalBook {
  pt: string;
  en: string;
  aliases: string[];
}

export const CANONICAL_BOOKS: readonly CanonicalBook[] = [
  { pt: "Gênesis", en: "Genesis", aliases: ["gn", "gen", "ge"] },
  { pt: "Êxodo", en: "Exodus", aliases: ["ex", "exo", "exod"] },
  { pt: "Levítico", en: "Leviticus", aliases: ["lv", "lev"] },
  { pt: "Números", en: "Numbers", aliases: ["nm", "num"] },
  { pt: "Deuteronômio", en: "Deuteronomy", aliases: ["dt", "deut", "deu"] },
  { pt: "Josué", en: "Joshua", aliases: ["js", "jos", "josh"] },
  { pt: "Juízes", en: "Judges", aliases: ["jz", "juiz", "judg", "jdg"] },
  { pt: "Rute", en: "Ruth", aliases: ["rt", "rut"] },
  { pt: "1 Samuel", en: "1 Samuel", aliases: ["1 sm", "1 sam", "1samuel"] },
  { pt: "2 Samuel", en: "2 Samuel", aliases: ["2 sm", "2 sam", "2samuel"] },
  { pt: "1 Reis", en: "1 Kings", aliases: ["1 rs", "1 reis", "1 kgs", "1 kings"] },
  { pt: "2 Reis", en: "2 Kings", aliases: ["2 rs", "2 reis", "2 kgs", "2 kings"] },
  { pt: "1 Crônicas", en: "1 Chronicles", aliases: ["1 cr", "1 cron", "1 chr", "1 chron"] },
  { pt: "2 Crônicas", en: "2 Chronicles", aliases: ["2 cr", "2 cron", "2 chr", "2 chron"] },
  { pt: "Esdras", en: "Ezra", aliases: ["ed", "esd", "ezr"] },
  { pt: "Neemias", en: "Nehemiah", aliases: ["ne", "nee", "neh"] },
  { pt: "Ester", en: "Esther", aliases: ["et", "est", "esth"] },
  { pt: "Jó", en: "Job", aliases: ["jo", "job"] },
  { pt: "Salmos", en: "Psalms", aliases: ["sl", "salmo", "sal", "ps", "psa", "psalm", "pss"] },
  { pt: "Provérbios", en: "Proverbs", aliases: ["pv", "prov"] },
  { pt: "Eclesiastes", en: "Ecclesiastes", aliases: ["ec", "ecl", "ecles", "eccl", "eccles"] },
  {
    pt: "Cantares",
    en: "Song of Solomon",
    aliases: [
      "ct",
      "cant",
      "canticos",
      "canticodoscanticos",
      "cantaresdesalomao",
      "song",
      "songofsolomon",
      "songofsongs",
      "canticles",
    ],
  },
  { pt: "Isaías", en: "Isaiah", aliases: ["is", "isa"] },
  { pt: "Jeremias", en: "Jeremiah", aliases: ["jr", "jer"] },
  { pt: "Lamentações", en: "Lamentations", aliases: ["lm", "lam"] },
  { pt: "Ezequiel", en: "Ezekiel", aliases: ["ez", "eze", "ezek"] },
  { pt: "Daniel", en: "Daniel", aliases: ["dn", "dan"] },
  { pt: "Oseias", en: "Hosea", aliases: ["os", "ose", "hos"] },
  { pt: "Joel", en: "Joel", aliases: ["jl", "joe"] },
  { pt: "Amós", en: "Amos", aliases: ["am", "amo"] },
  { pt: "Obadias", en: "Obadiah", aliases: ["ob", "oba", "obad"] },
  { pt: "Jonas", en: "Jonah", aliases: ["jn", "jon", "jonas"] },
  { pt: "Miqueias", en: "Micah", aliases: ["mq", "miq", "mic"] },
  { pt: "Naum", en: "Nahum", aliases: ["na", "nah"] },
  { pt: "Habacuque", en: "Habakkuk", aliases: ["hc", "hab"] },
  { pt: "Sofonias", en: "Zephaniah", aliases: ["sf", "sof", "zeph"] },
  { pt: "Ageu", en: "Haggai", aliases: ["ag", "age", "hag"] },
  { pt: "Zacarias", en: "Zechariah", aliases: ["zc", "zac", "zech"] },
  { pt: "Malaquias", en: "Malachi", aliases: ["ml", "mal"] },
  { pt: "Mateus", en: "Matthew", aliases: ["mt", "mat", "matt"] },
  { pt: "Marcos", en: "Mark", aliases: ["mc", "mar", "mark"] },
  { pt: "Lucas", en: "Luke", aliases: ["lc", "luc", "luke"] },
  { pt: "João", en: "John", aliases: ["joao", "john", "jhn"] },
  { pt: "Atos", en: "Acts", aliases: ["at", "ato", "acts", "act"] },
  { pt: "Romanos", en: "Romans", aliases: ["rm", "rom"] },
  {
    pt: "1 Coríntios",
    en: "1 Corinthians",
    aliases: ["1 co", "1 cor", "1 corintios", "1 corinthians"],
  },
  {
    pt: "2 Coríntios",
    en: "2 Corinthians",
    aliases: ["2 co", "2 cor", "2 corintios", "2 corinthians"],
  },
  { pt: "Gálatas", en: "Galatians", aliases: ["gl", "gal"] },
  { pt: "Efésios", en: "Ephesians", aliases: ["ef", "efe", "eph"] },
  { pt: "Filipenses", en: "Philippians", aliases: ["fp", "fl", "fil", "phil"] },
  { pt: "Colossenses", en: "Colossians", aliases: ["cl", "col"] },
  {
    pt: "1 Tessalonicenses",
    en: "1 Thessalonians",
    aliases: ["1 ts", "1 tess", "1 thess", "1 thessalonians"],
  },
  {
    pt: "2 Tessalonicenses",
    en: "2 Thessalonians",
    aliases: ["2 ts", "2 tess", "2 thess", "2 thessalonians"],
  },
  { pt: "1 Timóteo", en: "1 Timothy", aliases: ["1 tm", "1 tim", "1 timoteo", "1 timothy"] },
  { pt: "2 Timóteo", en: "2 Timothy", aliases: ["2 tm", "2 tim", "2 timoteo", "2 timothy"] },
  { pt: "Tito", en: "Titus", aliases: ["tt", "tit"] },
  { pt: "Filemom", en: "Philemon", aliases: ["fm", "filemon", "phlm", "philem"] },
  { pt: "Hebreus", en: "Hebrews", aliases: ["hb", "heb"] },
  { pt: "Tiago", en: "James", aliases: ["tg", "tia", "jas", "jam"] },
  { pt: "1 Pedro", en: "1 Peter", aliases: ["1 pe", "1 ped", "1 pet", "1 peter"] },
  { pt: "2 Pedro", en: "2 Peter", aliases: ["2 pe", "2 ped", "2 pet", "2 peter"] },
  { pt: "1 João", en: "1 John", aliases: ["1 jo", "1 joao", "1 john", "1 jhn"] },
  { pt: "2 João", en: "2 John", aliases: ["2 jo", "2 joao", "2 john", "2 jhn"] },
  { pt: "3 João", en: "3 John", aliases: ["3 jo", "3 joao", "3 john", "3 jhn"] },
  { pt: "Judas", en: "Jude", aliases: ["jd", "jud", "jude"] },
  {
    pt: "Apocalipse",
    en: "Revelation",
    aliases: ["ap", "apo", "rev", "revelation", "revelations"],
  },
];

export interface BibleCatalog {
  books: readonly BibleBook[];
  byKey: Map<string, BibleBook>;
  aliasEntries: Array<{ key: string; book: BibleBook }>;
}

export function normalizeBibleText(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export function normalizeBookKey(value: string): string {
  let key = normalizeBibleText(value)
    .replace(/[.]/g, " ")
    .replace(/^(\d+)[ªº]\s*/u, "$1 ")
    .replace(/^(primeiro|primeira|first|1st)\s+/u, "1 ")
    .replace(/^(segundo|segunda|second|2nd)\s+/u, "2 ")
    .replace(/^(terceiro|terceira|third|3rd)\s+/u, "3 ")
    .replace(/^iii\s+/u, "3 ")
    .replace(/^ii\s+/u, "2 ")
    .replace(/^i\s+/u, "1 ");
  key = key.replace(/\s+/g, " ").trim();
  return key;
}

export function buildBibleCatalog(books: readonly BibleBook[]): BibleCatalog {
  const byKey = new Map<string, BibleBook>();
  const aliasEntries: Array<{ key: string; book: BibleBook }> = [];
  const useCanonicalOrder = books.length === CANONICAL_BOOKS.length;

  books.forEach((book, index) => {
    const canonical = useCanonicalOrder
      ? CANONICAL_BOOKS[index]
      : CANONICAL_BOOKS.find(
          (entry) =>
            normalizeBookKey(entry.pt) === normalizeBookKey(book.name) ||
            normalizeBookKey(entry.en) === normalizeBookKey(book.name),
        );

    const keys = new Set<string>([normalizeBookKey(book.name)]);
    if (canonical) {
      keys.add(normalizeBookKey(canonical.pt));
      keys.add(normalizeBookKey(canonical.en));
      for (const alias of canonical.aliases) keys.add(normalizeBookKey(alias));
    }

    for (const key of keys) {
      if (!key) continue;
      if (!byKey.has(key)) {
        byKey.set(key, book);
        aliasEntries.push({ key, book });
      }
    }
  });

  return { books, byKey, aliasEntries };
}

export function getBookSuggestions(input: string, catalog: BibleCatalog, limit = 6): BibleBook[] {
  const key = normalizeBookKey(input);
  if (!key || key.length < 2 || key.includes(":")) return [];

  const numberMatch = /^(.+?)\s+\d/.exec(key);
  let query = key;
  if (numberMatch) {
    const possibleBook = numberMatch[1];
    if (catalog.byKey.has(possibleBook)) return [];
    query = possibleBook;
  }
  if (query.length < 2) return [];

  const seen = new Set<string>();
  const results: BibleBook[] = [];
  for (const entry of catalog.aliasEntries) {
    if (!entry.key.startsWith(query)) continue;
    if (seen.has(entry.book.name)) continue;
    seen.add(entry.book.name);
    results.push(entry.book);
    if (results.length >= limit) break;
  }
  return results;
}
