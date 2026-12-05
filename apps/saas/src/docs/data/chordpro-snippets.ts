// SPDX-License-Identifier: AGPL-3.0-only
import type { DocBlock, Localized } from "../types";

const l = (pt: string, en: string, es: string): Localized => ({ pt, en, es });

interface SnippetGroup {
  title: Localized;
  rows: { trigger: string; expands: string }[];
}

const GROUPS: SnippetGroup[] = [
  {
    title: l("Modelo completo", "Full template", "Plantilla completa"),
    rows: [
      {
        trigger: "!",
        expands: "{title} · {artist} · {key} · {tempo} · verso · refrão · {chorus}",
      },
    ],
  },
  {
    title: l("Metadados", "Metadata", "Metadatos"),
    rows: [
      { trigger: "title · t", expands: "{title: Título}" },
      { trigger: "subtitle · st", expands: "{subtitle: Subtítulo}" },
      { trigger: "artist · a", expands: "{artist: Artista}" },
      { trigger: "composer", expands: "{composer: Compositor}" },
      { trigger: "lyricist", expands: "{lyricist: Letrista}" },
      { trigger: "arranger", expands: "{arranger: Arranjador}" },
      { trigger: "translator", expands: "{translator: Tradutor}" },
      { trigger: "album", expands: "{album: Álbum}" },
      { trigger: "year", expands: "{year: 2024}" },
      { trigger: "copyright", expands: "{copyright: © 2024 Artista}" },
      { trigger: "ccli", expands: "{ccli: 0000000}" },
      { trigger: "key · k", expands: "{key: C}" },
      { trigger: "original_key", expands: "{original_key: C}" },
      { trigger: "capo", expands: "{capo: 0}" },
      { trigger: "keyshift", expands: "{key_shift: 0}" },
      { trigger: "tempo", expands: "{tempo: 120}" },
      { trigger: "time", expands: "{time: 4/4}" },
      { trigger: "duration", expands: "{duration: 3:30}" },
      { trigger: "youtube", expands: "{youtube: https://youtu.be/…}" },
      { trigger: "song_number · number", expands: "{song_number: 1}" },
      { trigger: "tags", expands: "{tags: tag1, tag2}" },
      { trigger: "keynote", expands: "{key_note: Nota de tom}" },
      { trigger: "meta", expands: "{meta: campo valor}" },
    ],
  },
  {
    title: l("Comentários", "Comments", "Comentarios"),
    rows: [
      { trigger: "comment", expands: "{comment: Comentário}" },
      { trigger: "ci · comment_italic", expands: "{comment_italic: Comentário}" },
      { trigger: "comment_box", expands: "{comment_box: Comentário}" },
    ],
  },
  {
    title: l("Secções", "Sections", "Secciones"),
    rows: [
      { trigger: "verse", expands: "{start_of_verse: Verso 1} … {end_of_verse}" },
      { trigger: "sov · eov", expands: "{start_of_verse} · {end_of_verse}" },
      { trigger: "chorus", expands: "{start_of_chorus} … {end_of_chorus}" },
      { trigger: "soc · eoc", expands: "{start_of_chorus} · {end_of_chorus}" },
      { trigger: "bridge", expands: "{start_of_bridge} … {end_of_bridge}" },
      { trigger: "sob · eob", expands: "{start_of_bridge} · {end_of_bridge}" },
      { trigger: "cc · repeat_chorus", expands: "{chorus}" },
      { trigger: "intro", expands: "{start_of_part: Intro} … {end_of_part}" },
      { trigger: "part · sop · eop", expands: "{start_of_part} · {end_of_part}" },
      { trigger: "outro · soe · eoe", expands: "{start_of_outro} · {end_of_outro}" },
      { trigger: "lead · sol · eol", expands: "{start_of_lead} · {end_of_lead}" },
      { trigger: "refrain · sor · eor", expands: "{start_of_refrain} · {end_of_refrain}" },
      { trigger: "middle · som · eom", expands: "{start_of_middle} · {end_of_middle}" },
      { trigger: "version", expands: "{start_of_version: Nome} … {end_of_version}" },
    ],
  },
  {
    title: l("Grelhas e tablaturas", "Grids and tablature", "Rejillas y tablaturas"),
    rows: [
      { trigger: "tab · sot · eot", expands: "{start_of_tab} … {end_of_tab}" },
      { trigger: "grid", expands: "||[Em]|[C]|[D]|[G]||" },
      { trigger: "sog · eog", expands: "{start_of_grid} · {end_of_grid}" },
    ],
  },
  {
    title: l("Ajudas rápidas", "Quick helpers", "Ayudas rápidas"),
    rows: [
      { trigger: "[", expands: "[Am]" },
      { trigger: "||", expands: "||[Am]|[C]|[G]|[F]||" },
      { trigger: "repeat · re", expands: "{repeat: 2}" },
      { trigger: "define · d", expands: "{define: Am base-fret 1 frets x 0 2 2 1 0}" },
    ],
  },
  {
    title: l("Layout e tipografia", "Layout and typography", "Diseño y tipografía"),
    rows: [
      { trigger: "column_break · cb", expands: "{column_break}" },
      { trigger: "new_page · np", expands: "{new_page}" },
      { trigger: "new_physical_page", expands: "{new_physical_page}" },
      { trigger: "textsize", expands: "{textsize: 12}" },
      { trigger: "chordsize", expands: "{chordsize: 10}" },
      { trigger: "tabsize", expands: "{tabsize: 10}" },
      { trigger: "gridsize", expands: "{gridsize: 10}" },
      { trigger: "textcolor", expands: "{textcolor: #000000}" },
      { trigger: "chordcolor", expands: "{chordcolor: #1a56db}" },
    ],
  },
];

export const CHORDPRO_SNIPPET_BLOCKS: DocBlock[] = GROUPS.flatMap((group) => [
  { kind: "subheading" as const, text: group.title },
  {
    kind: "table" as const,
    columns: [l("Escreva", "Type", "Escribe"), l("Expande para", "Expands to", "Se expande a")],
    monoColumns: [0, 1],
    rows: group.rows.map(({ trigger, expands }) => [trigger, expands]),
  },
]);
