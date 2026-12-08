// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Canonical demo dataset.
 *
 * Every date is computed relative to "now" so the demo never looks stale.
 * IDs are index-based and stable across locales and app reloads, which keeps
 * cross-app references (service songs, agenda links, member assignees) valid.
 *
 * The output uses the real workspace document types, so seeded records obey
 * the same shape/constraints as organisation data.
 */

import type {
  AgendaEventDocType,
  AvailabilityBlockoutDocType,
  CollectionDocType,
  FolderDocType,
  ResponsibilityDefinitionDocType,
  ServiceDocType,
  SongDocType,
} from "@hosanna/workspace-data/db/schemas";
import type {
  ResponsibilityAssignment,
  ResponsibilityStatus,
  ServiceElement,
} from "@hosanna/workspace-data/types";
import { DEMO_PEOPLE, DEMO_PRIMARY_MEMBER_ID } from "./people";

export interface DemoData {
  folders: FolderDocType[];
  songs: SongDocType[];
  collections: CollectionDocType[];
  services: ServiceDocType[];
  agendaEvents: AgendaEventDocType[];
  responsibilityDefinitions: ResponsibilityDefinitionDocType[];
  availabilityBlockouts: AvailabilityBlockoutDocType[];
}

type DemoLocale = "pt" | "en" | "es";

interface LocalizedSong {
  title: string;
  artist: string;
  tags: string[];
}

interface LocalizedCollection {
  name: string;
  description: string;
  color: string;
  icon: string;
  songIndexes: number[];
}

interface LocaleLibrary {
  folders: string[];
  songs: LocalizedSong[];
  collections: LocalizedCollection[];
  serviceNames: string[];
  serviceNotes: Array<string | null>;
  agendaEventTypes: string[];
  agendaTitles: string[];
  locations: Array<string | null>;
  elementTitles: Record<"welcome" | "scripture" | "message" | "announcement" | "custom", string>;
  passages: string[];
  sermonTitles: string[];
  lyric: {
    verse: (title: string) => [string, string];
    chorus: (title: string) => [string, string];
  };
}

const ptLyrics: LocaleLibrary["lyric"] = {
  verse: (_title) => [
    `Senhor, em Ti encontramos vida e esperança`,
    `Tua fidelidade é o tema deste louvor a Ti`,
  ],
  chorus: (title) => [`Digno és de toda honra e glória`, `${title}, para sempre Te adorarei`],
};

const enLyrics: LocaleLibrary["lyric"] = {
  verse: (_title) => [
    `Lord, in You we find our life and hope`,
    `Your faithfulness is the theme of this song`,
  ],
  chorus: (title) => [`Worthy of all honor and glory`, `${title}, forever we will worship You`],
};

const esLyrics: LocaleLibrary["lyric"] = {
  verse: (_title) => [
    `Señor, en Ti encontramos vida y esperanza`,
    `Tu fidelidad es el tema de esta canción`,
  ],
  chorus: (title) => [`Digno de toda honra y gloria`, `${title}, por siempre te adoraré`],
};

const LOCALE_DATA: Record<DemoLocale, LocaleLibrary> = {
  pt: {
    folders: [
      "Hinos Clássicos",
      "Louvores Contemporâneos",
      "Natal e Páscoa",
      "Especiais",
      "Juventude",
      "Coral",
      "Adoração Profunda",
      "Hinos de Louvor",
      "Missões",
      "Infantil",
    ],
    songs: [
      { title: "Digno És", artist: "Hosanna! Music", tags: ["louvor", "adoração", "destaque"] },
      { title: "Grande é o Senhor", artist: "Igreja Universal", tags: ["hino", "clássico"] },
      { title: "Santo Espírito", artist: "Fernandinho", tags: ["adoração", "contemporâneo"] },
      { title: "Nada Além do Sangue", artist: "Vineyard", tags: ["adoração"] },
      { title: "Oceanos", artist: "Hillsong UNITED", tags: ["contemporâneo", "adoração"] },
      { title: "Tão Profundo", artist: "Aline Barros", tags: ["louvor"] },
      { title: "Quão Grande és Tu", artist: "Tradicional", tags: ["hino", "clássico"] },
      { title: "Maravilhosa Graça", artist: "Tradicional", tags: ["hino", "graça"] },
      { title: "Glória no Alto", artist: "Coral Betel", tags: ["louvor", "natal"] },
      { title: "Aleluia", artist: "Vários", tags: ["adoração", "louvor"] },
      { title: "Preciso de Ti", artist: "Comunidade da Graça", tags: ["adoração"] },
      { title: "Brilha Jesus", artist: "Diante do Trono", tags: ["louvor", "contemporâneo"] },
      { title: "A Ele a Glória", artist: "Tradicional", tags: ["hino"] },
      { title: "Resgate", artist: "Ana Paula Valadão", tags: ["adoração", "contemporâneo"] },
      { title: "Bondade de Deus", artist: "Isaías Saad", tags: ["adoração", "destaque"] },
      { title: "Lugar Secreto", artist: "Gabriela Rocha", tags: ["adoração"] },
      { title: "Teu Sangue", artist: "Fernandinho", tags: ["adoração"] },
      { title: "Cordeiro de Deus", artist: "Ministério Zoe", tags: ["louvor"] },
      { title: "Vitorioso És", artist: "Gabriel Guedes", tags: ["louvor"] },
      { title: "Emmanuel", artist: "Ministério Vida", tags: ["natal", "adoração"] },
      { title: "Deus é Amor", artist: "Vineyard", tags: ["adoração"] },
      { title: "Teu Nome é Santo", artist: "Coral Betel", tags: ["louvor", "coral"] },
      { title: "Cristo Vive", artist: "Tradicional", tags: ["hino", "clássico"] },
      { title: "Fogo de Deus", artist: "Fernandinho", tags: ["adoração", "contemporâneo"] },
      { title: "Casa do Pai", artist: "Ministério Zoe", tags: ["louvor"] },
      { title: "Santo é o Senhor", artist: "Diante do Trono", tags: ["adoração", "destaque"] },
      { title: "Ninguém Como Tu", artist: "Gabriela Rocha", tags: ["adoração"] },
      { title: "Vitória em Cristo", artist: "Comunidade da Graça", tags: ["louvor"] },
      { title: "Paz Como um Rio", artist: "Tradicional", tags: ["hino", "paz"] },
      { title: "Tua Graça Me Basta", artist: "Isaías Saad", tags: ["adoração", "graça"] },
      {
        title: "Vem, Espírito Santo",
        artist: "Ministério Vida",
        tags: ["adoração", "pentecostes"],
      },
      { title: "Aleluia ao Rei", artist: "Coral Betel", tags: ["coral", "natal"] },
    ],
    collections: [
      {
        name: "Favoritos da Igreja",
        description: "Louvores mais pedidos pela congregação",
        color: "violet",
        icon: "star",
        songIndexes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      },
      {
        name: "Setlist do Domingo",
        description: "Repertório preparado para o próximo culto",
        color: "amber",
        icon: "music",
        songIndexes: [0, 4, 7, 10, 14, 15, 18],
      },
      {
        name: "Oração e Adoração",
        description: "Canções para momentos de oração",
        color: "sky",
        icon: "heart",
        songIndexes: [1, 6, 10, 16],
      },
      {
        name: "Natal",
        description: "Repertório para a celebração de Natal",
        color: "rose",
        icon: "gift",
        songIndexes: [8, 19, 1],
      },
      {
        name: "Juventude",
        description: "Louvores para encontros de jovens",
        color: "emerald",
        icon: "users",
        songIndexes: [12, 13, 15, 17, 18],
      },
      {
        name: "Coral",
        description: "Arranjos para o coral da igreja",
        color: "indigo",
        icon: "book",
        songIndexes: [2, 7, 9, 13, 19],
      },
      {
        name: "Manhã de Domingo",
        description: "Louvor para abrir o culto",
        color: "teal",
        icon: "sun",
        songIndexes: [3, 5, 10, 13, 22],
      },
      {
        name: "Clássicos do Coral",
        description: "Hinos em arranjo coral",
        color: "slate",
        icon: "users",
        songIndexes: [8, 9, 14, 21, 23],
      },
    ],
    serviceNames: [
      "Culto Dominical",
      "Culto da Manhã",
      "Culto da Tarde",
      "Culto Especial",
      "Culto de Oração",
      "Ensaio Geral",
      "Culto de Celebração",
      "Culto Jovem",
    ],
    serviceNotes: [
      "Verificar o sistema de som e a afinação dos instrumentos antes do culto.",
      "Preparar o ambiente com antecedência e revisar a ordem do culto.",
      null,
      "Culto especial de aniversário da igreja, com participação do coral.",
      "Ensaio aberto com a participação da banda e do coral.",
      "Reunião de oração com foco nas missões da igreja.",
      "Culto especial com celebração da Santa Ceia.",
      "Preparar apresentação das crianças e ensaio do coral infantil.",
    ],
    agendaEventTypes: [
      "Culto Dominical",
      "Reunião de Líderes",
      "Ensaio",
      "Culto de Oração",
      "Evento Especial",
      "Ensaio do Coral",
    ],
    agendaTitles: [
      "Culto Dominical",
      "Reunião de Líderes",
      "Ensaio da Banda",
      "Culto de Oração e Jejum",
      "Evento de Celebração",
      "Ensaio do Coral",
    ],
    locations: ["Templo Principal", "Salão de Reuniões", "Sala de Ensaio", null, "Praça Central"],
    elementTitles: {
      welcome: "Boas-vindas",
      scripture: "Leitura Bíblica",
      message: "Mensagem",
      announcement: "Avisos",
      custom: "Momento Especial",
    },
    passages: ["João 3:16", "Salmos 23", "Romanos 8:28", "Filipenses 4:13", "Isaías 40:31"],
    sermonTitles: [
      "A Graça de Deus",
      "O Poder da Fé",
      "Renovação Espiritual",
      "A Promessa de Deus",
    ],
    lyric: ptLyrics,
  },
  en: {
    folders: [
      "Classic Hymns",
      "Contemporary Worship",
      "Christmas & Easter",
      "Special Songs",
      "Youth",
      "Choir",
      "Deep Worship",
      "Praise Hymns",
      "Missions",
      "Kids",
    ],
    songs: [
      { title: "Worthy is the Lamb", artist: "Hillsong", tags: ["worship", "praise"] },
      {
        title: "Great is Thy Faithfulness",
        artist: "Traditional",
        tags: ["hymn", "classic"],
      },
      { title: "Holy Spirit", artist: "Francesca Battistelli", tags: ["worship"] },
      { title: "Nothing But the Blood", artist: "Vineyard", tags: ["worship"] },
      { title: "Oceans", artist: "Hillsong UNITED", tags: ["contemporary", "worship"] },
      { title: "So Much Deeper", artist: "Various", tags: ["praise"] },
      { title: "How Great Thou Art", artist: "Traditional", tags: ["hymn", "classic"] },
      { title: "Amazing Grace", artist: "Traditional", tags: ["hymn", "grace"] },
      { title: "Gloria in Excelsis", artist: "Church Choir", tags: ["praise", "christmas"] },
      { title: "Alleluia", artist: "Various", tags: ["worship", "praise"] },
      { title: "I Need Thee", artist: "Community Church", tags: ["worship"] },
      { title: "Shine Jesus Shine", artist: "Graham Kendrick", tags: ["praise"] },
      { title: "To God Be the Glory", artist: "Traditional", tags: ["hymn"] },
      { title: "Rescue", artist: "Lauren Daigle", tags: ["worship"] },
      { title: "Goodness of God", artist: "Bethel Music", tags: ["worship"] },
      { title: "Secret Place", artist: "Gabriela Rocha", tags: ["worship"] },
      { title: "Your Blood", artist: "Hillsong", tags: ["worship"] },
      { title: "Lamb of God", artist: "Ministry Zoe", tags: ["praise"] },
      { title: "Victorious", artist: "Elevation Worship", tags: ["praise"] },
      { title: "Emmanuel", artist: "Life Ministry", tags: ["christmas", "worship"] },
      { title: "God is Love", artist: "Vineyard", tags: ["worship"] },
      { title: "Holy is Your Name", artist: "Church Choir", tags: ["praise", "choir"] },
      { title: "Christ is Risen", artist: "Traditional", tags: ["hymn", "classic"] },
      { title: "Fire of God", artist: "Hillsong", tags: ["worship", "contemporary"] },
      { title: "Father's House", artist: "Ministry Zoe", tags: ["praise"] },
      { title: "Holy is the Lord", artist: "Elevation Worship", tags: ["worship", "featured"] },
      { title: "No One Like You", artist: "Gabriela Rocha", tags: ["worship"] },
      { title: "Victory in Christ", artist: "Community Church", tags: ["praise"] },
      { title: "Peace Like a River", artist: "Traditional", tags: ["hymn", "peace"] },
      { title: "Your Grace is Enough", artist: "Bethel Music", tags: ["worship", "grace"] },
      { title: "Come, Holy Spirit", artist: "Life Ministry", tags: ["worship", "pentecost"] },
      { title: "Alleluia to the King", artist: "Church Choir", tags: ["choir", "christmas"] },
    ],
    collections: [
      {
        name: "Church Favorites",
        description: "Most requested songs by the congregation",
        color: "violet",
        icon: "star",
        songIndexes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      },
      {
        name: "Sunday Setlist",
        description: "Prepared for the next Sunday service",
        color: "amber",
        icon: "music",
        songIndexes: [0, 4, 7, 10, 14, 15, 18],
      },
      {
        name: "Prayer Worship",
        description: "Songs for prayer and reflection",
        color: "sky",
        icon: "heart",
        songIndexes: [1, 6, 10, 16],
      },
      {
        name: "Christmas",
        description: "Songs for the Christmas celebration",
        color: "rose",
        icon: "gift",
        songIndexes: [8, 19, 1],
      },
      {
        name: "Youth",
        description: "Worship for youth gatherings",
        color: "emerald",
        icon: "users",
        songIndexes: [12, 13, 15, 17, 18],
      },
      {
        name: "Choir",
        description: "Arrangements for the church choir",
        color: "indigo",
        icon: "book",
        songIndexes: [2, 7, 9, 13, 19],
      },
      {
        name: "Sunday Morning",
        description: "Praise to open the service",
        color: "teal",
        icon: "sun",
        songIndexes: [3, 5, 10, 13, 22],
      },
      {
        name: "Choir Classics",
        description: "Hymns arranged for choir",
        color: "slate",
        icon: "users",
        songIndexes: [8, 9, 14, 21, 23],
      },
    ],
    serviceNames: [
      "Sunday Service",
      "Morning Service",
      "Evening Service",
      "Special Service",
      "Prayer Service",
      "Full Rehearsal",
      "Celebration Service",
      "Youth Service",
    ],
    serviceNotes: [
      "Check the sound system and tune instruments before the service.",
      "Prepare the room in advance and review the order of service.",
      null,
      "Special church anniversary service with the choir.",
      "Open rehearsal with the band and choir.",
      "Prayer meeting focused on the church missions.",
      "Special service with communion.",
      "Prepare the children's presentation and junior choir rehearsal.",
    ],
    agendaEventTypes: [
      "Sunday Service",
      "Leaders Meeting",
      "Rehearsal",
      "Prayer Service",
      "Special Event",
      "Choir Rehearsal",
    ],
    agendaTitles: [
      "Sunday Service",
      "Leaders Meeting",
      "Band Rehearsal",
      "Prayer and Fasting Service",
      "Celebration Event",
      "Choir Rehearsal",
    ],
    locations: ["Main Sanctuary", "Meeting Hall", "Rehearsal Room", null, "Town Square"],
    elementTitles: {
      welcome: "Welcome",
      scripture: "Scripture Reading",
      message: "Message",
      announcement: "Announcements",
      custom: "Special Moment",
    },
    passages: ["John 3:16", "Psalm 23", "Romans 8:28", "Philippians 4:13", "Isaiah 40:31"],
    sermonTitles: ["God's Grace", "The Power of Faith", "Spiritual Renewal", "God's Promise"],
    lyric: enLyrics,
  },
  es: {
    folders: [
      "Himnos Clásicos",
      "Alabanza Contemporánea",
      "Navidad y Pascua",
      "Especiales",
      "Juventud",
      "Coro",
      "Adoración Profunda",
      "Himnos de Alabanza",
      "Misiones",
      "Infantil",
    ],
    songs: [
      { title: "Digno Eres", artist: "Hosanna! Music", tags: ["alabanza", "adoración"] },
      {
        title: "Grande es tu Fidelidad",
        artist: "Tradicional",
        tags: ["himno", "clásico"],
      },
      { title: "Espíritu Santo", artist: "Fernandinho", tags: ["adoración"] },
      { title: "Nada Más que la Sangre", artist: "Vineyard", tags: ["adoración"] },
      { title: "Océanos", artist: "Hillsong UNITED", tags: ["adoración"] },
      { title: "Tan Profundo", artist: "Aline Barros", tags: ["alabanza"] },
      { title: "Cuán Grande es Él", artist: "Tradicional", tags: ["himno", "clásico"] },
      { title: "Sublime Gracia", artist: "Tradicional", tags: ["himno", "gracia"] },
      { title: "Gloria en las Alturas", artist: "Coro Betel", tags: ["alabanza", "navidad"] },
      { title: "Aleluya", artist: "Varios", tags: ["adoración", "alabanza"] },
      { title: "Te Necesito", artist: "Comunidad de la Gracia", tags: ["adoración"] },
      { title: "Brilla Jesús", artist: "Ante el Trono", tags: ["alabanza"] },
      { title: "A Él la Gloria", artist: "Tradicional", tags: ["himno"] },
      { title: "Rescate", artist: "Ana Paula Valadão", tags: ["adoración"] },
      { title: "Bondad de Dios", artist: "Isaías Saad", tags: ["adoración"] },
      { title: "Lugar Secreto", artist: "Gabriela Rocha", tags: ["adoración"] },
      { title: "Tu Sangre", artist: "Fernandinho", tags: ["adoración"] },
      { title: "Cordero de Dios", artist: "Ministerio Zoe", tags: ["alabanza"] },
      { title: "Victorioso Eres", artist: "Gabriel Guedes", tags: ["alabanza"] },
      { title: "Emanuel", artist: "Ministerio Vida", tags: ["navidad", "adoración"] },
      { title: "Dios es Amor", artist: "Vineyard", tags: ["adoración"] },
      { title: "Santo es tu Nombre", artist: "Coro Betel", tags: ["alabanza", "coro"] },
      { title: "Cristo Vive", artist: "Tradicional", tags: ["himno", "clásico"] },
      { title: "Fuego de Dios", artist: "Fernandinho", tags: ["adoración", "contemporáneo"] },
      { title: "Casa del Padre", artist: "Ministerio Zoe", tags: ["alabanza"] },
      { title: "Santo es el Señor", artist: "Ante el Trono", tags: ["adoración", "destaque"] },
      { title: "Nadie Como Tú", artist: "Gabriela Rocha", tags: ["adoración"] },
      { title: "Victoria en Cristo", artist: "Comunidad de la Gracia", tags: ["alabanza"] },
      { title: "Paz Como un Río", artist: "Tradicional", tags: ["himno", "paz"] },
      { title: "Tu Gracia Me Basta", artist: "Isaías Saad", tags: ["adoración", "gracia"] },
      {
        title: "Ven, Espíritu Santo",
        artist: "Ministerio Vida",
        tags: ["adoración", "pentecostés"],
      },
      { title: "Aleluya al Rey", artist: "Coro Betel", tags: ["coro", "navidad"] },
    ],
    collections: [
      {
        name: "Favoritos de la Iglesia",
        description: "Las canciones más pedidas por la congregación",
        color: "violet",
        icon: "star",
        songIndexes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      },
      {
        name: "Lista del Domingo",
        description: "Repertorio preparado para el próximo culto",
        color: "amber",
        icon: "music",
        songIndexes: [0, 4, 7, 10, 14, 15, 18],
      },
      {
        name: "Oración y Adoración",
        description: "Canciones para momentos de oración",
        color: "sky",
        icon: "heart",
        songIndexes: [1, 6, 10, 16],
      },
      {
        name: "Navidad",
        description: "Repertorio para la celebración de Navidad",
        color: "rose",
        icon: "gift",
        songIndexes: [8, 19, 1],
      },
      {
        name: "Juventud",
        description: "Alabanza para encuentros de jóvenes",
        color: "emerald",
        icon: "users",
        songIndexes: [12, 13, 15, 17, 18],
      },
      {
        name: "Coro",
        description: "Arreglos para el coro de la iglesia",
        color: "indigo",
        icon: "book",
        songIndexes: [2, 7, 9, 13, 19],
      },
      {
        name: "Mañana de Domingo",
        description: "Alabanza para abrir el culto",
        color: "teal",
        icon: "sun",
        songIndexes: [3, 5, 10, 13, 22],
      },
      {
        name: "Clásicos del Coro",
        description: "Himnos arreglados para coro",
        color: "slate",
        icon: "users",
        songIndexes: [8, 9, 14, 21, 23],
      },
    ],
    serviceNames: [
      "Culto Dominical",
      "Culto Matutino",
      "Culto Vespertino",
      "Culto Especial",
      "Culto de Oración",
      "Ensayo General",
      "Culto de Celebración",
      "Culto Juvenil",
    ],
    serviceNotes: [
      "Verificar el sistema de sonido y afinar los instrumentos antes del culto.",
      "Preparar el ambiente con anticipación y revisar el orden del culto.",
      null,
      "Culto especial de aniversario de la iglesia con participación del coro.",
      "Ensayo abierto con la participación de la banda y el coro.",
      "Reunión de oración enfocada en las misiones de la iglesia.",
      "Culto especial con celebración de la Santa Cena.",
      "Preparar la presentación de los niños y el ensayo del coro infantil.",
    ],
    agendaEventTypes: [
      "Culto Dominical",
      "Reunión de Líderes",
      "Ensayo",
      "Culto de Oración",
      "Evento Especial",
      "Ensayo del Coro",
    ],
    agendaTitles: [
      "Culto Dominical",
      "Reunión de Líderes",
      "Ensayo de la Banda",
      "Culto de Oración y Ayuno",
      "Evento de Celebración",
      "Ensayo del Coro",
    ],
    locations: ["Templo Principal", "Salón de Reuniones", "Sala de Ensayo", null, "Plaza Central"],
    elementTitles: {
      welcome: "Bienvenida",
      scripture: "Lectura Bíblica",
      message: "Mensaje",
      announcement: "Avisos",
      custom: "Momento Especial",
    },
    passages: ["Juan 3:16", "Salmos 23", "Romanos 8:28", "Filipenses 4:13", "Isaías 40:31"],
    sermonTitles: [
      "La Gracia de Dios",
      "El Poder de la Fe",
      "Renovación Espiritual",
      "La Promesa de Dios",
    ],
    lyric: esLyrics,
  },
};

const SUPPORTED_LOCALES: readonly DemoLocale[] = ["pt", "en", "es"];

function resolveLocale(locale: string): DemoLocale {
  const lang = locale.split("-")[0]?.toLowerCase();
  return (SUPPORTED_LOCALES as readonly string[]).includes(lang ?? "")
    ? (lang as DemoLocale)
    : "pt";
}

const deterministicId = (kind: string, index: number) => `demo-${kind}-${index + 1}`;

function toLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

/** Nearest upcoming Sunday (or today when it is Sunday). */
function nextSunday(from: Date): Date {
  const d = new Date(from);
  const dow = d.getDay();
  return addDays(d, dow === 0 ? 0 : 7 - dow);
}

const SAMPLE_CHORD_PROGRESSIONS = [
  "G  C  Em  D",
  "C  G  Am  F",
  "D  A  Bm  G",
  "Em  C  G  D",
  "F  C  Gm  Bb",
];

function makeSongContent(
  locale: DemoLocale,
  title: string,
  artist: string,
  index: number,
  lyric: LocaleLibrary["lyric"],
): string {
  const progression = SAMPLE_CHORD_PROGRESSIONS[index % SAMPLE_CHORD_PROGRESSIONS.length]!;
  const [c1, c2, c3, c4] = progression.split("  ").map((c) => `[${c}]`);
  const [verse1, verse2] = lyric.verse(title);
  const [chorus1, chorus2] = lyric.chorus(title);
  return [
    `{title: ${title}}`,
    `{artist: ${artist}}`,
    `{key: ${progression.split("  ")[0]}}`,
    `{tempo: ${68 + (index % 5) * 4}}`,
    "",
    "{start_of_verse: Verso 1}",
    `${c1}${verse1}`,
    `${c2}${verse2}`,
    "{end_of_verse}",
    "",
    "{start_of_chorus: Refrão}",
    `${c3}${chorus1}`,
    `${c4}${chorus2}`,
    "{end_of_chorus}",
    "{repeat: 2}",
  ].join("\n");
}

const SHOWCASE_SONG_CONTENT: Record<DemoLocale, string> = {
  pt: `{title: Digno És}
{artist: Hosanna! Music}
{key: G}
{original_key: F}
{capo: 1}
{tempo: 72}
{time: 4/4}
{duration: 4:35}
{ccli: 1234567}
{youtube: https://youtube.com/watch?v=demo}

{c: Intro suave, apenas piano}

{start_of_verse: Verso 1}
[G]Tu és digno, [C]Senhor e [D]Rei
[Em]Toda honra [C]a Ti [D]pertence
[G]Reinas para [C]sempre, [D]eternamente
[Em]Nada se com[C]para ao Teu [D]amor
{end_of_verse}

{start_of_verse: Verso 2}
[G]Vim adorar-[C]Te, de [D]coração
[Em]Render[C]-me diante do Teu [D]trono
[G]Tua presença [C]enche este [D]lugar
[Em]Glória e [C]louvor ao Teu [D]nome
{end_of_verse}

{start_of_chorus: Refrão}
[C]Digno és, [G]digno és
[D]O Cordeiro que foi [Em]morto
[C]Digno és, [G]digno és
[D]De receber [G]toda honra
{end_of_chorus}
{repeat: 2}

{start_of_bridge: Ponte}
[Em]Santo, [C]santo, [G]santo é o [D]Senhor
[Em]Digno, [C]digno, [G]digno é o [D]Senhor
{end_of_bridge}
{repeat: 3}

{c: Instrumental — banda entra em conjunto}

{start_of_grid: Grade instrumental}
|: [G]  [C]  |  [D]  [Em] :|
{end_of_grid}

{cb: Nota de regência: reduzir dinâmica na última repetição do refrão}

{start_of_version: Acoustic}
{c: Versão acústica, violão e voz}
{start_of_verse: Verso 1}
[D]Tu és digno, [G]Senhor e [A]Rei
[Bm]Toda honra [G]a Ti [A]pertence
{end_of_verse}
{end_of_version}
`,
  en: `{title: Worthy is the Lamb}
{artist: Hillsong}
{key: G}
{original_key: F}
{capo: 1}
{tempo: 72}
{time: 4/4}
{duration: 4:35}
{ccli: 1234567}
{youtube: https://youtube.com/watch?v=demo}

{c: Soft intro, piano only}

{start_of_verse: Verse 1}
[G]You are worthy, [C]Lord and [D]King
[Em]Every honor [C]belongs to [D]You
[G]You reign for[C]ever, [D]eternally
[Em]Nothing com[C]pares to Your [D]love
{end_of_verse}

{start_of_verse: Verse 2}
[G]I have come to [C]worship [D]You
[Em]Falling [C]down before Your [D]throne
[G]Your presence [C]fills this [D]place
[Em]Glory and [C]praise to Your [D]name
{end_of_verse}

{start_of_chorus: Chorus}
[C]Worthy is, [G]worthy is
[D]The Lamb who once was [Em]slain
[C]Worthy is, [G]worthy is
[D]To receive [G]all the honor
{end_of_chorus}
{repeat: 2}

{start_of_bridge: Bridge}
[Em]Holy, [C]holy, [G]holy is the [D]Lord
[Em]Worthy, [C]worthy, [G]worthy is the [D]Lord
{end_of_bridge}
{repeat: 3}

{c: Instrumental — full band comes in}

{start_of_grid: Instrumental grid}
|: [G]  [C]  |  [D]  [Em] :|
{end_of_grid}

{cb: Conductor's note: pull back dynamics on the final chorus repeat}

{start_of_version: Acoustic}
{c: Acoustic version, guitar and vocals}
{start_of_verse: Verse 1}
[D]You are worthy, [G]Lord and [A]King
[Bm]Every honor [G]belongs to [A]You
{end_of_verse}
{end_of_version}
`,
  es: `{title: Digno Eres}
{artist: Hosanna! Music}
{key: G}
{original_key: F}
{capo: 1}
{tempo: 72}
{time: 4/4}
{duration: 4:35}
{ccli: 1234567}
{youtube: https://youtube.com/watch?v=demo}

{c: Intro suave, solo piano}

{start_of_verse: Verso 1}
[G]Tú eres digno, [C]Señor y [D]Rey
[Em]Todo honor [C]te per[D]tenece
[G]Reinas para [C]siempre, [D]eternamente
[Em]Nada se com[C]para a Tu [D]amor
{end_of_verse}

{start_of_verse: Verso 2}
[G]Vengo a adorar[C]te, de [D]corazón
[Em]Postrán[C]dome ante Tu [D]trono
[G]Tu presencia [C]llena este [D]lugar
[Em]Gloria y [C]alabanza a Tu [D]nombre
{end_of_verse}

{start_of_chorus: Coro}
[C]Digno eres, [G]digno eres
[D]El Cordero que fue [Em]inmolado
[C]Digno eres, [G]digno eres
[D]De recibir [G]todo el honor
{end_of_chorus}
{repeat: 2}

{start_of_bridge: Puente}
[Em]Santo, [C]santo, [G]santo es el [D]Señor
[Em]Digno, [C]digno, [G]digno es el [D]Señor
{end_of_bridge}
{repeat: 3}

{c: Instrumental — entra la banda completa}

{start_of_grid: Grilla instrumental}
|: [G]  [C]  |  [D]  [Em] :|
{end_of_grid}

{cb: Nota de dirección: bajar la dinámica en la última repetición del coro}

{start_of_version: Acoustic}
{c: Versión acústica, guitarra y voz}
{start_of_verse: Verso 1}
[D]Tú eres digno, [G]Señor y [A]Rey
[Bm]Todo honor [G]te per[A]tenece
{end_of_verse}
{end_of_version}
`,
};

const HYMN_SHOWCASE_CONTENT: Record<DemoLocale, string> = {
  pt: `{title: Grande é o Senhor}
{artist: Igreja Universal}
{key: D}
{capo: 2}
{tempo: 80}
{time: 3/4}
{duration: 3:50}
{ccli: 7654321}

{c: Tocar com dedilhado suave}

{start_of_tab: Dedilhado}
e|----0-----0-----0------|
B|--1-----1-----1--------|
G|0-----0-----0----------|
D|-----------------------|
A|-----------------------|
E|3----------------------|
{end_of_tab}

{start_of_verse: Verso 1}
[D]Grande é o [G]Senhor e [D]digno de [A]louvor
[D]Na cidade [G]do nosso [A]Deus, [D]no Seu monte [A]santo
{end_of_verse}

{start_of_chorus: Refrão}
[G]Grande é o [D]Senhor, [A]grande é o [D]Senhor
[G]Digno é de [D]toda a [A]honra e [D]glória
{end_of_chorus}
{repeat: 2}

{cb: Terminar em ritardando na última repetição}

{start_of_version: Choir}
{c: Arranjo coral em quatro vozes}
{start_of_chorus: Refrão}
[G]Grande é o [D]Senhor, [A]grande é o [D]Senhor
[G]Digno é de [D]toda a [A]honra e [D]glória
{end_of_chorus}
{end_of_version}
`,
  en: `{title: Great is Thy Faithfulness}
{artist: Traditional}
{key: D}
{capo: 2}
{tempo: 80}
{time: 3/4}
{duration: 3:50}
{ccli: 7654321}

{c: Play with a gentle fingerstyle pattern}

{start_of_tab: Fingerstyle intro}
e|----0-----0-----0------|
B|--1-----1-----1--------|
G|0-----0-----0----------|
D|-----------------------|
A|-----------------------|
E|3----------------------|
{end_of_tab}

{start_of_verse: Verse 1}
[D]Great is the [G]Lord and [D]worthy of [A]praise
[D]In the city [G]of our [A]God, [D]on His holy [A]mountain
{end_of_verse}

{start_of_chorus: Chorus}
[G]Great is the [D]Lord, [A]great is the [D]Lord
[G]Worthy of [D]all the [A]honor and [D]glory
{end_of_chorus}
{repeat: 2}

{cb: End with a ritardando on the final repeat}

{start_of_version: Choir}
{c: Four-part choir arrangement}
{start_of_chorus: Chorus}
[G]Great is the [D]Lord, [A]great is the [D]Lord
[G]Worthy of [D]all the [A]honor and [D]glory
{end_of_chorus}
{end_of_version}
`,
  es: `{title: Grande es tu Fidelidad}
{artist: Tradicional}
{key: D}
{capo: 2}
{tempo: 80}
{time: 3/4}
{duration: 3:50}
{ccli: 7654321}

{c: Tocar con arpegio suave}

{start_of_tab: Introducción con arpegio}
e|----0-----0-----0------|
B|--1-----1-----1--------|
G|0-----0-----0----------|
D|-----------------------|
A|-----------------------|
E|3----------------------|
{end_of_tab}

{start_of_verse: Verso 1}
[D]Grande es el [G]Señor y [D]digno de [A]alabanza
[D]En la ciudad [G]de nuestro [A]Dios, [D]en Su monte [A]santo
{end_of_verse}

{start_of_chorus: Coro}
[G]Grande es el [D]Señor, [A]grande es el [D]Señor
[G]Digno es de [D]todo el [A]honor y [D]gloria
{end_of_chorus}
{repeat: 2}

{cb: Terminar con un ritardando en la última repetición}

{start_of_version: Choir}
{c: Arreglo coral a cuatro voces}
{start_of_chorus: Coro}
[G]Grande es el [D]Señor, [A]grande es el [D]Señor
[G]Digno es de [D]todo el [A]honor y [D]gloria
{end_of_chorus}
{end_of_version}
`,
};

const FOLDER_PARENTS: Array<number | null> = [null, null, null, null, null, null, 1, 0, null, null];

const FOLDER_ASSIGNMENT: Array<number | null> = [
  null,
  null,
  0,
  0,
  0,
  1,
  1,
  1,
  1,
  2,
  2,
  3,
  3,
  4,
  4,
  4,
  5,
  5,
  1,
  0,
  7,
  5,
  6,
  5,
  1,
  8,
  6,
  1,
  0,
  4,
  6,
  5,
];

interface ServiceBlueprint {
  offsetDays: number;
  nameIndex: number;
  archived: boolean;
  notesIndex: number;
  songIndexes: number[];
  passageIndex: number;
  sermonIndex: number;
  hasCustom?: boolean;
  draft?: boolean;
  trashed?: boolean;
  /** Aligned with `songIndexes`; `null` keeps the default version. */
  songVariants?: Array<string | null>;
}

const SERVICE_BLUEPRINTS: ServiceBlueprint[] = [
  {
    offsetDays: -35,
    nameIndex: 3,
    archived: false,
    notesIndex: 3,
    songIndexes: [1, 5, 11],
    passageIndex: 4,
    sermonIndex: 2,
    hasCustom: true,
  },
  {
    offsetDays: -28,
    nameIndex: 3,
    archived: true,
    notesIndex: 3,
    songIndexes: [1, 6, 10],
    passageIndex: 0,
    sermonIndex: 2,
    hasCustom: true,
  },
  {
    offsetDays: -21,
    nameIndex: 0,
    archived: true,
    notesIndex: 2,
    songIndexes: [0, 2, 8],
    passageIndex: 1,
    sermonIndex: 0,
  },
  {
    offsetDays: -14,
    nameIndex: 0,
    archived: true,
    notesIndex: 0,
    songIndexes: [3, 7, 12],
    passageIndex: 2,
    sermonIndex: 1,
  },
  {
    offsetDays: -7,
    nameIndex: 0,
    archived: true,
    notesIndex: 1,
    songIndexes: [4, 9, 14],
    passageIndex: 3,
    sermonIndex: 3,
    hasCustom: true,
  },
  {
    offsetDays: -3,
    nameIndex: 4,
    archived: false,
    notesIndex: 2,
    songIndexes: [6, 11],
    passageIndex: 4,
    sermonIndex: 0,
  },
  {
    offsetDays: 0,
    nameIndex: 0,
    archived: false,
    notesIndex: 0,
    songIndexes: [0, 4, 15],
    passageIndex: 0,
    sermonIndex: 1,
  },
  {
    offsetDays: 7,
    nameIndex: 0,
    archived: false,
    notesIndex: 1,
    songIndexes: [1, 5, 16],
    passageIndex: 1,
    sermonIndex: 2,
  },
  {
    offsetDays: 14,
    nameIndex: 0,
    archived: false,
    notesIndex: 2,
    songIndexes: [2, 12, 17],
    passageIndex: 2,
    sermonIndex: 3,
    hasCustom: true,
  },
  {
    offsetDays: 21,
    nameIndex: 0,
    archived: false,
    notesIndex: 3,
    songIndexes: [3, 13, 18],
    passageIndex: 3,
    sermonIndex: 0,
  },
  {
    offsetDays: 28,
    nameIndex: 3,
    archived: false,
    notesIndex: 3,
    songIndexes: [0, 9, 19],
    passageIndex: 4,
    sermonIndex: 1,
    hasCustom: true,
  },
  {
    offsetDays: 35,
    nameIndex: 0,
    archived: false,
    notesIndex: 6,
    songIndexes: [1, 8, 21],
    passageIndex: 0,
    sermonIndex: 2,
    draft: true,
  },
  {
    offsetDays: 42,
    nameIndex: 6,
    archived: false,
    notesIndex: 5,
    songIndexes: [0, 22, 25],
    passageIndex: 1,
    sermonIndex: 3,
    songVariants: ["acoustic", null, null],
  },
  {
    offsetDays: 49,
    nameIndex: 7,
    archived: false,
    notesIndex: 7,
    songIndexes: [1, 24, 29],
    passageIndex: 2,
    sermonIndex: 0,
    hasCustom: true,
    songVariants: ["choir", null, null],
  },
  {
    offsetDays: -42,
    nameIndex: 1,
    archived: true,
    notesIndex: 5,
    songIndexes: [2, 7],
    passageIndex: 3,
    sermonIndex: 1,
  },
  {
    offsetDays: -49,
    nameIndex: 0,
    archived: true,
    notesIndex: 2,
    songIndexes: [6, 9, 12],
    passageIndex: 4,
    sermonIndex: 2,
  },
  {
    offsetDays: 5,
    nameIndex: 2,
    archived: false,
    notesIndex: 6,
    songIndexes: [1, 6, 10],
    passageIndex: 3,
    sermonIndex: 0,
    draft: true,
    trashed: true,
  },
  {
    offsetDays: 56,
    nameIndex: 0,
    archived: false,
    notesIndex: 0,
    songIndexes: [2, 11, 20],
    passageIndex: 0,
    sermonIndex: 1,
    draft: true,
  },
  {
    offsetDays: 63,
    nameIndex: 3,
    archived: false,
    notesIndex: 3,
    songIndexes: [0, 14, 26],
    passageIndex: 2,
    sermonIndex: 2,
    songVariants: ["acoustic", null, null],
  },
  {
    offsetDays: -56,
    nameIndex: 0,
    archived: true,
    notesIndex: 1,
    songIndexes: [4, 15, 19],
    passageIndex: 1,
    sermonIndex: 0,
  },
  {
    offsetDays: -63,
    nameIndex: 4,
    archived: true,
    notesIndex: 4,
    songIndexes: [5, 17],
    passageIndex: 3,
    sermonIndex: 3,
  },
];

interface EventBlueprint {
  offsetDays: number;
  titleIndex: number;
  typeIndex: number;
  time: string;
  durationMinutes: number;
  locationIndex: number;
  reminder: { enabled: boolean; label: string };
  linkedServiceOffset?: number;
  color: AgendaEventDocType["color"];
  trashed?: boolean;
  responsibilities: Array<{ definitionId: string; memberIndexes: number[] }>;
}

const EVENT_BLUEPRINTS: EventBlueprint[] = [
  {
    offsetDays: -21,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: false, label: "" },
    linkedServiceOffset: -21,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [1] },
      { definitionId: "preacher", memberIndexes: [0] },
      { definitionId: "sound", memberIndexes: [4] },
    ],
  },
  {
    offsetDays: -14,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: false, label: "" },
    linkedServiceOffset: -14,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [2] },
      { definitionId: "preacher", memberIndexes: [6] },
      { definitionId: "projection", memberIndexes: [5] },
    ],
  },
  {
    offsetDays: -10,
    titleIndex: 1,
    typeIndex: 1,
    time: "19:30",
    durationMinutes: 60,
    locationIndex: 1,
    reminder: { enabled: true, label: "1 dia antes" },
    color: "purple",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [0] },
      { definitionId: "welcome", memberIndexes: [9] },
    ],
  },
  {
    offsetDays: -7,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: false, label: "" },
    linkedServiceOffset: -7,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [1, 3] },
      { definitionId: "preacher", memberIndexes: [6] },
      { definitionId: "sound", memberIndexes: [4] },
    ],
  },
  {
    offsetDays: -3,
    titleIndex: 3,
    typeIndex: 3,
    time: "19:00",
    durationMinutes: 75,
    locationIndex: 0,
    reminder: { enabled: true, label: "2 horas antes" },
    linkedServiceOffset: -3,
    color: "yellow",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [2] },
      { definitionId: "welcome", memberIndexes: [9] },
    ],
  },
  {
    offsetDays: 0,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: true, label: "1 hora antes" },
    linkedServiceOffset: 0,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [1] },
      { definitionId: "preacher", memberIndexes: [0] },
      { definitionId: "sound", memberIndexes: [4] },
      { definitionId: "projection", memberIndexes: [5] },
      { definitionId: "welcome", memberIndexes: [9] },
    ],
  },
  {
    offsetDays: 2,
    titleIndex: 2,
    typeIndex: 2,
    time: "19:30",
    durationMinutes: 120,
    locationIndex: 2,
    reminder: { enabled: true, label: "30 min antes" },
    color: "green",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [1] },
      { definitionId: "sound", memberIndexes: [4] },
      { definitionId: "lighting", memberIndexes: [5] },
    ],
  },
  {
    offsetDays: 4,
    titleIndex: 5,
    typeIndex: 5,
    time: "18:00",
    durationMinutes: 90,
    locationIndex: 2,
    reminder: { enabled: true, label: "1 hora antes" },
    color: "orange",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [2] },
      { definitionId: "media", memberIndexes: [5] },
    ],
  },
  {
    offsetDays: 7,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: true, label: "1 dia antes" },
    linkedServiceOffset: 7,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [3] },
      { definitionId: "preacher", memberIndexes: [6] },
      { definitionId: "sound", memberIndexes: [4] },
      { definitionId: "projection", memberIndexes: [5] },
    ],
  },
  {
    offsetDays: 10,
    titleIndex: 1,
    typeIndex: 1,
    time: "19:30",
    durationMinutes: 60,
    locationIndex: 1,
    reminder: { enabled: true, label: "1 dia antes" },
    color: "purple",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [0] },
      { definitionId: "welcome", memberIndexes: [7] },
    ],
  },
  {
    offsetDays: 14,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: true, label: "1 dia antes" },
    linkedServiceOffset: 14,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [1, 8] },
      { definitionId: "preacher", memberIndexes: [0] },
      { definitionId: "sound", memberIndexes: [4] },
      { definitionId: "welcome", memberIndexes: [9] },
    ],
  },
  {
    offsetDays: 21,
    titleIndex: 4,
    typeIndex: 4,
    time: "18:30",
    durationMinutes: 150,
    locationIndex: 4,
    reminder: { enabled: true, label: "1 semana antes" },
    linkedServiceOffset: 21,
    color: "red",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [1, 3, 8] },
      { definitionId: "preacher", memberIndexes: [6] },
      { definitionId: "sound", memberIndexes: [4] },
      { definitionId: "projection", memberIndexes: [5] },
      { definitionId: "welcome", memberIndexes: [7, 9] },
      { definitionId: "drums", memberIndexes: [3] },
      { definitionId: "bass", memberIndexes: [8] },
      { definitionId: "vocals", memberIndexes: [2, 9] },
    ],
  },
  {
    offsetDays: 28,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: false, label: "" },
    linkedServiceOffset: 28,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [2] },
      { definitionId: "preacher", memberIndexes: [0] },
      { definitionId: "sound", memberIndexes: [5] },
    ],
  },
  {
    offsetDays: 35,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: true, label: "1 dia antes" },
    linkedServiceOffset: 35,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [1, 8] },
      { definitionId: "preacher", memberIndexes: [7] },
      { definitionId: "sound", memberIndexes: [4] },
      { definitionId: "welcome", memberIndexes: [10] },
    ],
  },
  {
    offsetDays: 42,
    titleIndex: 3,
    typeIndex: 3,
    time: "19:00",
    durationMinutes: 75,
    locationIndex: 1,
    reminder: { enabled: true, label: "2 horas antes" },
    linkedServiceOffset: 42,
    color: "purple",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [2, 9] },
      { definitionId: "preacher", memberIndexes: [0] },
      { definitionId: "projection", memberIndexes: [5] },
    ],
  },
  {
    offsetDays: 49,
    titleIndex: 4,
    typeIndex: 4,
    time: "18:30",
    durationMinutes: 120,
    locationIndex: 4,
    reminder: { enabled: true, label: "1 semana antes" },
    linkedServiceOffset: 49,
    color: "red",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [1, 3] },
      { definitionId: "preacher", memberIndexes: [6] },
      { definitionId: "sound", memberIndexes: [4] },
      { definitionId: "lighting", memberIndexes: [5] },
      { definitionId: "welcome", memberIndexes: [7, 10] },
    ],
  },
  {
    offsetDays: -42,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: false, label: "" },
    linkedServiceOffset: -42,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [2] },
      { definitionId: "preacher", memberIndexes: [7] },
    ],
  },
  {
    offsetDays: -49,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: false, label: "" },
    linkedServiceOffset: -49,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [1] },
      { definitionId: "sound", memberIndexes: [4] },
    ],
  },
  {
    offsetDays: 3,
    titleIndex: 2,
    typeIndex: 2,
    time: "19:30",
    durationMinutes: 120,
    locationIndex: 2,
    reminder: { enabled: false, label: "" },
    color: "gray",
    trashed: true,
    responsibilities: [
      { definitionId: "leader", memberIndexes: [3] },
      { definitionId: "media", memberIndexes: [5] },
    ],
  },
  {
    offsetDays: 56,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: true, label: "1 dia antes" },
    linkedServiceOffset: 56,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [1] },
      { definitionId: "preacher", memberIndexes: [6] },
      { definitionId: "sound", memberIndexes: [12] },
      { definitionId: "drums", memberIndexes: [3] },
    ],
  },
  {
    offsetDays: 63,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: true, label: "1 dia antes" },
    linkedServiceOffset: 63,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [2, 8] },
      { definitionId: "preacher", memberIndexes: [7] },
      { definitionId: "projection", memberIndexes: [12] },
      { definitionId: "vocals", memberIndexes: [10, 11] },
    ],
  },
  {
    offsetDays: -56,
    titleIndex: 0,
    typeIndex: 0,
    time: "10:00",
    durationMinutes: 90,
    locationIndex: 0,
    reminder: { enabled: false, label: "" },
    linkedServiceOffset: -56,
    color: "blue",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [3] },
      { definitionId: "sound", memberIndexes: [5] },
    ],
  },
  {
    offsetDays: -63,
    titleIndex: 3,
    typeIndex: 3,
    time: "19:00",
    durationMinutes: 75,
    locationIndex: 1,
    reminder: { enabled: false, label: "" },
    linkedServiceOffset: -63,
    color: "yellow",
    responsibilities: [
      { definitionId: "leader", memberIndexes: [10] },
      { definitionId: "welcome", memberIndexes: [13] },
    ],
  },
];

interface DemoResponsibilityDefinition {
  id: string;
  label: string;
  icon: string;
  color: string;
  description?: string | null;
  instructions?: string | null;
  teamIds?: string[];
  memberIds?: string[];
  strategy?: string;
  strategyConfig?: Record<string, unknown>;
  archived?: boolean;
  incompatibleWith?: string[];
  assignmentRules?: ResponsibilityDefinitionDocType["assignmentRules"];
}

const DEMO_RESPONSIBILITY_DEFINITIONS: DemoResponsibilityDefinition[] = [
  {
    id: "leader",
    label: "Liderança de Louvor",
    icon: "mic",
    color: "violet",
    description: "Conduz a banda e a congregação durante o culto.",
    teamIds: ["demo-team-worship"],
    strategy: "rotate",
    strategyConfig: { count: 1 },
    assignmentRules: {
      version: 1,
      rules: [
        {
          id: "demo-rule-weekend",
          name: "Culto de domingo",
          conditionType: "weekday",
          conditions: { weekdays: [0] },
          strategy: "rotate",
          strategyConfig: { count: 1 },
        },
      ],
    },
  },
  {
    id: "preacher",
    label: "Pregação",
    icon: "book",
    color: "amber",
    description: "Responsável pela mensagem do culto.",
    teamIds: ["demo-team-pastoral"],
    memberIds: [DEMO_PRIMARY_MEMBER_ID, "demo-member-7"],
    strategy: "manual",
    strategyConfig: {},
  },
  {
    id: "sound",
    label: "Som",
    icon: "volume",
    color: "sky",
    teamIds: ["demo-team-production"],
    strategy: "rotate",
    strategyConfig: { count: 1 },
  },
  {
    id: "projection",
    label: "Projeção",
    icon: "monitor",
    color: "emerald",
    teamIds: ["demo-team-production"],
    strategy: "rotate",
    strategyConfig: { count: 1 },
    incompatibleWith: ["lighting"],
  },
  {
    id: "welcome",
    label: "Recepção",
    icon: "heart",
    color: "rose",
    teamIds: ["demo-team-pastoral"],
    strategy: "all",
    strategyConfig: {},
  },
  {
    id: "lighting",
    label: "Iluminação",
    icon: "light",
    color: "indigo",
    teamIds: ["demo-team-production"],
    strategy: "manual",
    strategyConfig: {},
    incompatibleWith: ["projection"],
  },
  {
    id: "media",
    label: "Transmissão",
    icon: "camera",
    color: "cyan",
    teamIds: ["demo-team-production"],
    strategy: "manual",
    strategyConfig: {},
  },
  {
    id: "drums",
    label: "Bateria",
    icon: "drum",
    color: "orange",
    teamIds: ["demo-team-worship"],
    strategy: "rotate",
    strategyConfig: { count: 2 },
  },
  {
    id: "bass",
    label: "Baixo",
    icon: "guitar",
    color: "lime",
    teamIds: ["demo-team-worship"],
    strategy: "periodRotate",
    strategyConfig: { count: 1, period: "week", interval: 1 },
  },
  {
    id: "vocals",
    label: "Backing Vocals",
    icon: "users",
    color: "fuchsia",
    teamIds: ["demo-team-worship"],
    strategy: "rotate",
    strategyConfig: { count: 2 },
  },
  {
    id: "kids",
    label: "Ministério Infantil",
    icon: "smile",
    color: "yellow",
    description: "Cuida das crianças durante o culto.",
    teamIds: ["demo-team-pastoral"],
    archived: true,
  },
  {
    id: "prayer",
    label: "Intercessão",
    icon: "hands",
    color: "stone",
    archived: true,
  },
];

function buildResponsibilityDefinitions(nowIso: string): ResponsibilityDefinitionDocType[] {
  return DEMO_RESPONSIBILITY_DEFINITIONS.map((definition, index) => ({
    id: `demo-responsibility-definition-${definition.id}`,
    label: definition.label,
    icon: definition.icon,
    color: definition.color,
    description: definition.description ?? null,
    instructions: definition.instructions ?? null,
    sortOrder: index,
    teamIds: definition.teamIds ?? [],
    memberIds: definition.memberIds ?? [],
    strategy: definition.strategy ?? "manual",
    strategyConfig: definition.strategyConfig ?? {},
    assignmentRules: definition.assignmentRules,
    incompatibleDefinitionIds: (definition.incompatibleWith ?? []).map(
      (key) => `demo-responsibility-definition-${key}`,
    ),
    archivedAt: definition.archived ? nowIso : null,
    createdAt: nowIso,
    updatedAt: nowIso,
    isDeleted: false,
    _deleted: false,
  }));
}

function buildResponsibilities(
  eventIndex: number,
  blueprint: EventBlueprint,
  definitionIdByKey: Map<string, string>,
  now: Date,
): ResponsibilityAssignment[] {
  const isPast = blueprint.offsetDays < 0;
  const assignedByUserId = DEMO_PEOPLE[6]?.userId ?? DEMO_PEOPLE[0]!.userId;

  return blueprint.responsibilities.map((responsibility, responsibilityIndex) => {
    const id = `demo-responsibility-s${eventIndex + 1}-${responsibilityIndex + 1}`;
    const assignees = responsibility.memberIndexes.map((memberIndex, memberSlot) => {
      const person = DEMO_PEOPLE[memberIndex] ?? DEMO_PEOPLE[0]!;
      const seed = eventIndex * 3 + responsibilityIndex + memberSlot;
      const responseStatus: ResponsibilityStatus = isPast
        ? seed % 6 === 3
          ? "declined"
          : "accepted"
        : seed % 4 === 0
          ? "pending"
          : seed % 9 === 5
            ? "declined"
            : "accepted";

      return {
        type: "member" as const,
        memberId: person.memberId,
        notified: eventIndex < 5,
        responseStatus,
        responseAt:
          responseStatus === "pending" ? undefined : addDays(now, -(memberSlot + 1)).toISOString(),
        assignedByUserId,
      };
    });

    const status: ResponsibilityStatus = assignees.some(
      (assignee) => assignee.responseStatus === "declined",
    )
      ? "declined"
      : assignees.some((assignee) => assignee.responseStatus === "pending")
        ? "pending"
        : "accepted";

    return {
      id,
      definitionId:
        definitionIdByKey.get(responsibility.definitionId) ?? responsibility.definitionId,
      assignees,
      source: "manual" as const,
      status,
    };
  });
}

function buildElements(
  serviceIndex: number,
  blueprint: ServiceBlueprint,
  songs: SongDocType[],
  library: LocaleLibrary,
): ServiceElement[] {
  const elements: ServiceElement[] = [];
  let position = 0;

  const push = (element: Omit<ServiceElement, "id" | "position">) => {
    elements.push({
      id: `demo-element-s${serviceIndex + 1}-${position + 1}`,
      position,
      ...element,
    });
    position += 1;
  };

  push({ type: "welcome", title: library.elementTitles.welcome, duration: 5 });

  const addSong = (songIndex: number, variantSlot: number) => {
    const song = songs[songIndex];
    if (!song) return;
    push({
      type: "song",
      title: song.title,
      songId: song.id,
      variantId: blueprint.songVariants?.[variantSlot] ?? undefined,
      duration: 5,
      notes: position === 2 ? "Introdução apenas com piano e violão." : undefined,
    });
  };

  addSong(blueprint.songIndexes[0] ?? 0, 0);
  push({
    type: "scripture",
    title: library.elementTitles.scripture,
    passage: library.passages[blueprint.passageIndex % library.passages.length],
    duration: 5,
  });
  addSong(blueprint.songIndexes[1] ?? 1, 1);

  if (blueprint.hasCustom) {
    push({
      type: "custom",
      title: library.elementTitles.custom,
      content: "Apresentação especial preparada pela equipe de louvor.",
      duration: 8,
    });
  }

  push({
    type: "announcement",
    title: library.elementTitles.announcement,
    content: "Avisos da semana e próximos encontros da igreja.",
    duration: 5,
  });
  push({
    type: "message",
    title: library.sermonTitles[blueprint.sermonIndex % library.sermonTitles.length],
    duration: 40,
  });

  if (blueprint.songIndexes.length > 2) {
    addSong(blueprint.songIndexes[2]!, 2);
  }

  return elements;
}

function buildAvailabilityBlockouts(now: Date, nowIso: string): AvailabilityBlockoutDocType[] {
  const person = (index: number) => DEMO_PEOPLE[index] ?? DEMO_PEOPLE[0]!;
  const today = toLocalDate(now);
  const relativeDay = (offset: number) => toLocalDate(addDays(now, offset));
  const base = {
    createdById: person(0).userId,
    createdAt: nowIso,
    updatedAt: nowIso,
    _deleted: false,
    isDeleted: false,
    purgeAt: null,
  };

  return [
    {
      id: "demo-availability-1",
      memberId: person(1).memberId,
      recurrence: "weekly",
      recurrenceConfig: { weekdays: [1, 3] },
      startDate: today,
      endDate: relativeDay(60),
      reason: "Aulas de música",
      ...base,
    },
    {
      id: "demo-availability-2",
      memberId: person(4).memberId,
      recurrence: "monthlyNthWeekday",
      recurrenceConfig: { nth: -1, weekday: 5 },
      startDate: today,
      endDate: relativeDay(180),
      reason: "Plantão mensal de plantão técnico",
      ...base,
    },
    {
      id: "demo-availability-3",
      memberId: person(9).memberId,
      recurrence: "none",
      recurrenceConfig: {},
      startDate: relativeDay(10),
      endDate: relativeDay(17),
      reason: "Viagem em família",
      ...base,
    },
    {
      id: "demo-availability-4",
      memberId: person(2).memberId,
      recurrence: "weekly",
      recurrenceConfig: { weekdays: [2], until: relativeDay(90) },
      startDate: today,
      endDate: relativeDay(90),
      reason: "Faculdade à noite",
      ...base,
    },
    {
      id: "demo-availability-5",
      memberId: person(6).memberId,
      recurrence: "none",
      recurrenceConfig: {},
      startDate: relativeDay(-5),
      endDate: relativeDay(-1),
      reason: "Retiro pastoral",
      ...base,
      isDeleted: true,
      purgeAt: addDays(now, 25).toISOString(),
    },
  ];
}

export function generateDemoData(locale: string, now: Date = new Date()): DemoData {
  const loc = resolveLocale(locale);
  const library = LOCALE_DATA[loc];
  const nowIso = now.toISOString();

  const folderIds = library.folders.map((_, index) => deterministicId("folder", index));
  const trashedFolderIndex = library.folders.length - 1;
  const folders: FolderDocType[] = library.folders.map((name, index) => {
    const parentIndex = FOLDER_PARENTS[index] ?? null;
    const trashed = index === trashedFolderIndex;
    return {
      id: folderIds[index]!,
      name,
      color: (["violet", "amber", "sky", "rose", "emerald", "indigo"] as const)[index % 6],
      icon: (["music", "star", "heart", "book", "users", "gift"] as const)[index % 6],
      parentId: parentIndex === null ? null : (folderIds[parentIndex] ?? null),
      songCount: 0,
      folderCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
      _deleted: false,
      isDeleted: trashed,
      purgeAt: trashed ? addDays(now, 21).toISOString() : null,
    };
  });

  const songIds = library.songs.map((_, index) => deterministicId("song", index));
  const collectionIds = library.collections.map((_, index) => deterministicId("collection", index));

  const collectionIdsBySong = new Map<string, Set<string>>();
  for (const [collectionIndex, collection] of library.collections.entries()) {
    for (const songIndex of collection.songIndexes) {
      const songId = songIds[songIndex];
      if (!songId) continue;
      const current = collectionIdsBySong.get(songId) ?? new Set<string>();
      current.add(collectionIds[collectionIndex]!);
      collectionIdsBySong.set(songId, current);
    }
  }

  const songs: SongDocType[] = library.songs.map((song, index) => {
    const folderIndex = FOLDER_ASSIGNMENT[index] ?? null;
    const folderName = folderIndex === null ? null : library.folders[folderIndex];
    let content: string;
    if (index === 0) content = SHOWCASE_SONG_CONTENT[loc];
    else if (index === 1) content = HYMN_SHOWCASE_CONTENT[loc];
    else content = makeSongContent(loc, song.title, song.artist, index, library.lyric);

    return {
      id: songIds[index]!,
      title: song.title,
      artist: song.artist,
      content,
      folderId: folderIndex === null ? null : folderIds[folderIndex],
      collectionIds: Array.from(collectionIdsBySong.get(songIds[index]!) ?? []),
      path:
        folderName === null
          ? `${song.title.replace(/\s/g, "_")}.chopro`
          : `${folderName}/${song.title.replace(/\s/g, "_")}.chopro`,
      tags: [...song.tags],
      song_number: index + 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      _deleted: false,
      isDeleted: index === library.songs.length - 1,
      purgeAt: index === library.songs.length - 1 ? addDays(now, 14).toISOString() : null,
    };
  });

  const collections: CollectionDocType[] = library.collections.map((collection, index) => {
    const id = collectionIds[index]!;
    const collectionSongs = songs.filter((song) => song.collectionIds?.includes(id));
    const trashed = index === library.collections.length - 1;
    return {
      id,
      name: collection.name,
      description: collection.description,
      color: collection.color,
      icon: collection.icon,
      songCount: collectionSongs.length,
      songIds: collectionSongs.map((song) => song.id),
      createdAt: nowIso,
      updatedAt: nowIso,
      _deleted: false,
      isDeleted: trashed,
      purgeAt: trashed ? addDays(now, 18).toISOString() : null,
    };
  });

  const sunday = nextSunday(now);
  const serviceIdByOffset = new Map<number, string>();
  const serviceIds = SERVICE_BLUEPRINTS.map((_, index) => deterministicId("service", index));
  SERVICE_BLUEPRINTS.forEach((blueprint, index) => {
    serviceIdByOffset.set(blueprint.offsetDays, serviceIds[index]!);
  });

  const services: ServiceDocType[] = SERVICE_BLUEPRINTS.map((blueprint, index) => {
    const date = toLocalDate(addDays(sunday, blueprint.offsetDays));
    const name = library.serviceNames[blueprint.nameIndex] ?? library.serviceNames[0]!;
    return {
      id: serviceIds[index]!,
      name: `${name} — ${date}`,
      date,
      notes: library.serviceNotes[blueprint.notesIndex] ?? null,
      elements: buildElements(index, blueprint, songs, library),
      archived: blueprint.archived,
      draft: blueprint.draft ?? false,
      createdAt: nowIso,
      updatedAt: nowIso,
      _deleted: false,
      isDeleted: blueprint.trashed ?? false,
      purgeAt: blueprint.trashed ? addDays(new Date(`${date}T12:00:00`), 30).toISOString() : null,
    };
  });

  const responsibilityDefinitions = buildResponsibilityDefinitions(nowIso);
  const definitionIdByKey = new Map(
    responsibilityDefinitions.map((definition) => [
      definition.id.replace("demo-responsibility-definition-", ""),
      definition.id,
    ]),
  );

  const agendaEvents: AgendaEventDocType[] = EVENT_BLUEPRINTS.map((blueprint, index) => {
    const date = toLocalDate(addDays(sunday, blueprint.offsetDays));
    return {
      id: deterministicId("event", index),
      date,
      title: library.agendaTitles[blueprint.titleIndex] ?? library.agendaTitles[0]!,
      type: library.agendaEventTypes[blueprint.typeIndex] ?? library.agendaEventTypes[0]!,
      time: blueprint.time,
      durationMinutes: blueprint.durationMinutes,
      location:
        blueprint.locationIndex === 3 ? null : (library.locations[blueprint.locationIndex] ?? null),
      notes:
        index % 3 === 0 ? "Chegar com 30 minutos de antecedência para a passagem de som." : null,
      color: blueprint.color ?? null,
      reminder: blueprint.reminder,
      linkedServiceId:
        blueprint.linkedServiceOffset === undefined
          ? null
          : (serviceIdByOffset.get(blueprint.linkedServiceOffset) ?? null),
      responsibilities: buildResponsibilities(index, blueprint, definitionIdByKey, now),
      createdAt: nowIso,
      updatedAt: nowIso,
      isDeleted: blueprint.trashed ?? false,
      purgeAt: blueprint.trashed ? addDays(new Date(`${date}T12:00:00`), 30).toISOString() : null,
      _deleted: false,
    };
  });

  return {
    folders,
    songs,
    collections,
    services,
    agendaEvents,
    responsibilityDefinitions,
    availabilityBlockouts: buildAvailabilityBlockouts(now, nowIso),
  };
}

export function getDemoDataCounts(data: DemoData): Record<string, number> {
  return {
    folders: data.folders.length,
    songs: data.songs.length,
    collections: data.collections.length,
    services: data.services.length,
    agendaEvents: data.agendaEvents.length,
    responsibilityDefinitions: data.responsibilityDefinitions.length,
    availabilityBlockouts: data.availabilityBlockouts.length,
  };
}
