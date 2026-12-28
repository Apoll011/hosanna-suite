// SPDX-License-Identifier: AGPL-3.0-only
// oxlint-disable max-lines
import type { DocTopic, Localized } from "../types";
import { CHORDPRO_DIRECTIVE_GROUPS } from "../data/chordpro-directives";
import { CHORDPRO_LINT_BLOCK } from "../data/chordpro-linter";
import { CHORDPRO_SNIPPET_BLOCKS } from "../data/chordpro-snippets";

const l = (pt: string, en: string, es: string): Localized => ({ pt, en, es });

export const topic: DocTopic = {
  slug: "chordpro",
  category: "music",
  icon: "music",
  order: 10,
  updated: "2026-12-03",
  title: l("ChordPro", "ChordPro", "ChordPro"),
  summary: l(
    "O formato aberto por trás das cifras do Hosanna: diretivas, secções, tons, grelhas, atalhos e validação.",
    "The open format behind Hosanna charts: directives, sections, keys, grids, shortcuts and validation.",
    "El formato abierto detrás de las cifras de Hosanna: directivas, secciones, tonos, rejillas, atajos y validación.",
  ),
  sections: [
    {
      id: "visao-geral",
      title: l("O que é o ChordPro", "What ChordPro is", "Qué es ChordPro"),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "ChordPro é um formato de texto simples para cifras: a letra é escrita tal como se canta e cada acorde entra entre parênteses retos, imediatamente antes da sílaba onde muda. Nada de acordes a flutuar por cima do texto nem de ficheiros diferentes por tom.",
            "ChordPro is a plain-text format for charts: you write the lyrics as they are sung and each chord sits in square brackets right before the syllable where it changes. No chords floating above the text and no separate file per key.",
            "ChordPro es un formato de texto simple para cifras: la letra se escribe tal como se canta y cada acorde va entre corchetes, justo antes de la sílaba donde cambia. Sin acordes flotando sobre el texto ni archivos distintos por tono.",
          ),
        },
        {
          kind: "lyric",
          label: "Digno és, Senhor",
          lines: [
            { chord: "G", text: "Digno és, Senhor," },
            { chord: "C", text: "de todo o louvor," },
            { chord: "G", text: "hoje e sempre," },
            { chord: "D", text: "amém." },
          ],
          note: l(
            "Letra em serifa, acordes em monoespaçado: a mesma regra da vista da canção.",
            "Serif lyrics, monospace chords: the same rule as the song view.",
            "Letra en serif, acordes en monoespaciado: la misma regla que la vista de la canción.",
          ),
        },
        {
          kind: "callout",
          tone: "tip",
          title: l("Um acorde, uma posição", "One chord, one position", "Un acorde, una posición"),
          text: l(
            "Escreva o acorde imediatamente antes da sílaba onde a harmonia muda. Se mudar a palavra, o acorde acompanha-a sem trabalho manual.",
            "Write the chord right before the syllable where the harmony changes. If the wording changes, the chord travels with it automatically.",
            "Escribe el acorde justo antes de la sílaba donde cambia la armonía. Si cambia la letra, el acorde la acompaña sin trabajo manual.",
          ),
        },
        {
          kind: "list",
          items: [
            l(
              "Tudo num ficheiro de texto aberto: fácil de importar, exportar e versionar.",
              "Everything in an open text file: easy to import, export and version.",
              "Todo en un archivo de texto abierto: fácil de importar, exportar y versionar.",
            ),
            l(
              "Transposição, capotraste e diagramas calculados a partir do mesmo conteúdo.",
              "Transpose, capo and diagrams all derived from the same content.",
              "Transposición, capotraste y diagramas calculados a partir del mismo contenido.",
            ),
            l(
              "As mesmas cifras servem a app móvel, o Studio e o PDF impresso.",
              "The same charts serve the mobile app, Studio and the printed PDF.",
              "Las mismas cifras sirven a la app móvil, Studio y el PDF impreso.",
            ),
            l(
              "A equipa não fica presa a um formato proprietário.",
              "Your team is never locked into a proprietary format.",
              "El equipo nunca queda atado a un formato propietario.",
            ),
          ],
        },
      ],
    },
    {
      id: "sintaxe",
      title: l("Anatomia de uma cifra", "Anatomy of a chart", "Anatomía de una cifra"),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "Uma cifra tem três camadas: metadados no topo, secções que agrupam a letra e linhas de letra com acordes. As diretivas são instruções entre chaves e começam sempre por letra minúscula.",
            "A chart has three layers: metadata at the top, sections that group the lyrics, and lyric lines with chords. Directives are instructions between braces and always start lowercase.",
            "Una cifra tiene tres capas: metadatos arriba, secciones que agrupan la letra y líneas de letra con acordes. Las directivas son instrucciones entre llaves y empiezan siempre en minúscula.",
          ),
        },
        {
          kind: "code",
          label: "digno-es-senhor.chordpro",
          code: `{title: Digno és, Senhor}
{artist: Equipa de Louvor}
{key: G}
{tempo: 74}
{time: 4/4}
{capo: 0}
{duration: 4:10}

{start_of_verse: Verso 1}
[G]Digno és, Se[C]nhor,
[G]de todo o lou[D]vor,
{end_of_verse}

{start_of_chorus: Refrão}
[C]Hoje e sem[G]pre,
[D]amém, amém.
{end_of_chorus}

{start_of_verse: Verso 2}
[G]Toda a cria[C]ção
[G]canta em u[D]nião.
{end_of_verse}

{chorus}`,
        },
        {
          kind: "table",
          columns: [
            l("Elemento", "Element", "Elemento"),
            l("Escrita", "Written as", "Se escribe"),
            l("Efeito", "Effect", "Efecto"),
          ],
          monoColumns: [1],
          rows: [
            [
              l("Acorde", "Chord", "Acorde"),
              "[G]",
              l(
                "Coloca o acorde antes da sílaba seguinte.",
                "Places the chord before the next syllable.",
                "Coloca el acorde antes de la sílaba siguiente.",
              ),
            ],
            [
              l("Nota de linha", "Line note", "Nota de línea"),
              "# comentário",
              l(
                "Linha ignorada na vista. Não é uma diretiva.",
                "Line ignored in the view. Not a directive.",
                "Línea ignorada en la vista. No es una directiva.",
              ),
            ],
            [
              l("Diretiva", "Directive", "Directiva"),
              "{key: G}",
              l(
                "Instrução para o Hosanna. O valor vem depois dos dois pontos.",
                "Instruction for Hosanna. The value comes after the colon.",
                "Instrucción para Hosanna. El valor va después de los dos puntos.",
              ),
            ],
            [
              l("Bloco", "Block", "Bloque"),
              "{start_of_verse} … {end_of_verse}",
              l(
                "Agrupa a letra numa secção com cabeçalho próprio.",
                "Groups lyrics into a section with its own header.",
                "Agrupa la letra en una sección con cabecera propia.",
              ),
            ],
          ],
        },
        {
          kind: "callout",
          tone: "warning",
          title: l("Acordes em som real", "Chords are sounding pitch", "Acordes en sonido real"),
          text: l(
            "No Hosanna, [G] é o acorde que se ouve. O capotraste muda apenas as formas mostradas no instrumento; a harmonia escrita não é reescrita.",
            "In Hosanna, [G] is the chord you hear. The capo only shifts the shapes shown on the instrument; the written harmony is not rewritten.",
            "En Hosanna, [G] es el acorde que se oye. El capotraste solo cambia las formas mostradas en el instrumento; la armonía escrita no se reescribe.",
          ),
        },
      ],
    },
    {
      id: "essenciais",
      title: l(
        "As essenciais em cinco minutos",
        "The essentials in five minutes",
        "Las esenciales en cinco minutos",
      ),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "Se só tiver cinco minutos, comece por estas diretivas. Cada uma muda a forma como a equipa encontra, lê e prepara a canção.",
            "If you only have five minutes, start with these directives. Each one changes how the team finds, reads and rehearses the song.",
            "Si solo tienes cinco minutos, empieza por estas directivas. Cada una cambia cómo el equipo encuentra, lee y prepara la canción.",
          ),
        },
        {
          kind: "table",
          columns: [
            l("Objetivo", "Goal", "Objetivo"),
            l("Diretiva", "Directive", "Directiva"),
            l("Exemplo", "Example", "Ejemplo"),
          ],
          monoColumns: [1, 2],
          rows: [
            [
              l("Título e pesquisa", "Title and search", "Título y búsqueda"),
              "{title}",
              "{title: Digno és, Senhor}",
            ],
            [
              l("Autor ou banda", "Artist or band", "Autor o banda"),
              "{artist}",
              "{artist: Equipa de Louvor}",
            ],
            [l("Tom da cifra", "Chart key", "Tono de la cifra"), "{key}", "{key: G}"],
            [l("Metrónomo", "Metronome", "Metrónomo"), "{tempo}", "{tempo: 74}"],
            [l("Compasso", "Time signature", "Compás"), "{time}", "{time: 4/4}"],
            [l("Capotraste inicial", "Starting capo", "Capotraste inicial"), "{capo}", "{capo: 0}"],
            [
              l("Tempo no culto", "Service duration", "Duración en el culto"),
              "{duration}",
              "{duration: 4:10}",
            ],
            [
              l("Número do hinário", "Hymnal number", "Número del himnario"),
              "{song_number}",
              "{song_number: 147}",
            ],
            [
              l("Versos", "Verses", "Estrofas"),
              "{start_of_verse} … {end_of_verse}",
              "{start_of_verse: Verso 1}",
            ],
            [
              l("Refrões", "Choruses", "Estribillos"),
              "{start_of_chorus} … {end_of_chorus}",
              "{chorus}",
            ],
            [
              l("Referência de ensaio", "Rehearsal reference", "Referencia de ensayo"),
              "{youtube}",
              "{youtube: https://youtu.be/…}",
            ],
          ],
        },
        {
          kind: "code",
          label: "essenciais.chordpro",
          code: `{title: Digno és, Senhor}
{artist: Equipa de Louvor}
{key: G}
{tempo: 74}
{time: 4/4}
{capo: 0}
{duration: 4:10}
{song_number: 147}

{start_of_verse: Verso 1}
[G]Digno és, Se[C]nhor
{end_of_verse}

{start_of_chorus: Refrão}
[C]Hoje e sem[G]pre
{end_of_chorus}

{chorus}`,
        },
        {
          kind: "callout",
          tone: "tip",
          title: l("Metadados contam", "Metadata counts", "Los metadatos cuentan"),
          text: l(
            "Título, artista, número, vídeo e duração aumentam a pontuação da canção na biblioteca. A fórmula está em Qualidade e análise.",
            "Title, artist, number, video and duration raise the song score in the library. The formula is under Quality and analysis.",
            "Título, artista, número, vídeo y duración aumentan la puntuación de la canción en la biblioteca. La fórmula está en Calidad y análisis.",
          ),
        },
      ],
    },
    {
      id: "diretivas",
      title: l("Referência de diretivas", "Directive reference", "Referencia de directivas"),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "Todas as diretivas que o Hosanna lê, agrupadas por função: a diretiva, a sintaxe, os valores aceites, um exemplo e o que faz.",
            "Every directive Hosanna reads, grouped by purpose: the directive, its syntax, accepted values, an example and what it does.",
            "Todas las directivas que Hosanna lee, agrupadas por función: la directiva, la sintaxis, los valores aceptados, un ejemplo y qué hace.",
          ),
        },
        {
          kind: "paragraph",
          text: l(
            "Diretivas desconhecidas com valor são guardadas como metadados e preservadas no ficheiro; sem valor, são ignoradas. As de layout e tipografia são aceites mas não alteram a vista.",
            "Unknown directives with a value are stored as metadata and preserved in the file; without a value they are ignored. Layout and typography directives are accepted but do not change the view.",
            "Las directivas desconocidas con valor se guardan como metadatos y se conservan en el archivo; sin valor, se ignoran. Las de diseño y tipografía se aceptan pero no cambian la vista.",
          ),
        },
        { kind: "directives", groups: CHORDPRO_DIRECTIVE_GROUPS },
      ],
    },
    {
      id: "seccoes",
      title: l("Secções e estrutura", "Sections and structure", "Secciones y estructura"),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "As secções dão cabeçalho e cor à letra. Use pares start_of_ / end_of_ para versos, refrões e pontes; o nome depois dos dois pontos é livre.",
            "Sections give the lyrics a header and colour. Use start_of_ / end_of_ pairs for verses, choruses and bridges; the label after the colon is free text.",
            "Las secciones dan cabecera y color a la letra. Usa pares start_of_ / end_of_ para estrofas, estribillos y puentes; el nombre después de los dos puntos es libre.",
          ),
        },
        {
          kind: "code",
          label: "seccoes.chordpro",
          code: `{start_of_verse: Verso 1}
[G]Digno és, Senhor,
{end_of_verse}

{start_of_chorus: Refrão}
[C]Hoje e sempre,
{repeat: 2}
{end_of_chorus}

{start_of_bridge: Ponte}
[D]Amém, amém.
{end_of_bridge}`,
        },
        {
          kind: "paragraph",
          text: l(
            "Depois do primeiro refrão já não é preciso copiar a letra. {chorus} repete o último refrão definido, com um nome opcional para o cabeçalho.",
            "After the first chorus you no longer need to copy the lyrics. {chorus} repeats the last defined chorus, with an optional label for the header.",
            "Después del primer estribillo ya no hace falta copiar la letra. {chorus} repite el último estribillo definido, con un nombre opcional para la cabecera.",
          ),
        },
        {
          kind: "code",
          label: "repetir-refrao.chordpro",
          code: `{start_of_verse: Verso 2}
[G]Toda a criação
{end_of_verse}

{chorus: Refrão final}`,
        },
        {
          kind: "callout",
          tone: "warning",
          title: l("Não aninhe secções", "Do not nest sections", "No anides secciones"),
          text: l(
            "Feche o verso antes de abrir o refrão. O linter avisa com nested-section, mismatched-block-end e unclosed-block quando a ordem se perde.",
            "Close the verse before opening the chorus. The linter reports nested-section, mismatched-block-end and unclosed-block when the order breaks.",
            "Cierra la estrofa antes de abrir el estribillo. El linter avisa con nested-section, mismatched-block-end y unclosed-block cuando se pierde el orden.",
          ),
        },
        {
          kind: "paragraph",
          text: l(
            "Quando a equipa toca a mesma canção em arranjos diferentes, envolva cada alternativa em start_of_version. Cada versão herda os metadados da anterior e aparece no seletor do Hosanna.",
            "When the team plays the same song in different arrangements, wrap each alternative in start_of_version. Each version inherits the previous metadata and appears in the Hosanna selector.",
            "Cuando el equipo toca la misma canción en arreglos distintos, envuelve cada alternativa en start_of_version. Cada versión hereda los metadatos anteriores y aparece en el selector de Hosanna.",
          ),
        },
        {
          kind: "code",
          label: "versoes.chordpro",
          code: `{title: Digno és, Senhor}
{key: G}

{start_of_version: Acústico}
[G]Digno és, Senhor
{end_of_version}

{start_of_version: Banda}
[A]Digno és, Senhor
{end_of_version}`,
        },
        {
          kind: "callout",
          tone: "tip",
          title: l(
            "Uma canção, vários arranjos",
            "One song, several arrangements",
            "Una canción, varios arreglos",
          ),
          text: l(
            "O keyshift nunca é herdado por uma variante. O capotraste só é herdado quando o tom da variante coincide com o tom principal.",
            "A variant never inherits keyshift. Capo is only inherited when the variant key matches the main key.",
            "Una variante nunca hereda el keyshift. El capotraste solo se hereda cuando el tono de la variante coincide con el tono principal.",
          ),
        },
      ],
    },
    {
      id: "comentarios",
      title: l("Comentários e avisos", "Comments and cues", "Comentarios y avisos"),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "Há duas formas de falar com a equipa sem alterar a letra: linhas começadas por # (ignoradas na vista) e as diretivas de comentário, que aparecem na cifra.",
            "There are two ways to talk to the team without changing the lyrics: lines starting with # (ignored in the view) and comment directives, which appear on the chart.",
            "Hay dos formas de hablar con el equipo sin cambiar la letra: líneas que empiezan por # (ignoradas en la vista) y las directivas de comentario, que aparecen en la cifra.",
          ),
        },
        {
          kind: "code",
          label: "comentarios.chordpro",
          code: `# Notas de ensaio: só na fonte, nunca na cifra
{comment: Solo de guitarra|warning}
[G]Digno és, Senhor,
{comment_italic: Mais suave aqui|tip}
[C]de todo o louvor,
{comment_box: Entra bateria|success}`,
        },
        {
          kind: "table",
          columns: [
            l("Diretiva", "Directive", "Directiva"),
            l("Aparência", "Look", "Aspecto"),
            l("Quando usar", "When to use", "Cuándo usar"),
          ],
          monoColumns: [0],
          rows: [
            [
              "{comment} · {c}",
              l("Linha de texto simples.", "Plain text line.", "Línea de texto simple."),
              l(
                "Indicações de arranjo para quem toca.",
                "Arrangement notes for the players.",
                "Indicaciones de arreglo para quien toca.",
              ),
            ],
            [
              "{comment_italic} · {ci}",
              l("Itálico discreto.", "Quiet italics.", "Cursiva discreta."),
              l(
                "Dinâmicas e entradas suaves.",
                "Dynamics and soft entries.",
                "Dinámicas y entradas suaves.",
              ),
            ],
            [
              "{comment_box} · {cb}",
              l(
                "Caixa destacada com ícone.",
                "Highlighted box with an icon.",
                "Caja destacada con icono.",
              ),
              l(
                "Avisos que não podem passar despercebidos.",
                "Cues that must not be missed.",
                "Avisos que no deben pasarse por alto.",
              ),
            ],
          ],
        },
        {
          kind: "paragraph",
          text: l(
            "Qualquer comentário aceita um estilo no fim, depois de uma barra vertical: info (predefinido), warning, success ou tip. Também pode escrever |style=tip.",
            "Any comment accepts a style suffix after a vertical bar: info (default), warning, success or tip. You can also write |style=tip.",
            "Cualquier comentario acepta un estilo al final, tras una barra vertical: info (por defecto), warning, success o tip. También puedes escribir |style=tip.",
          ),
        },
        {
          kind: "callout",
          tone: "note",
          title: l("Cuidado com {cb}", "Careful with {cb}", "Cuidado con {cb}"),
          text: l(
            "{cb} é comment_box, não column_break. Para layout use sempre {column_break}.",
            "{cb} is comment_box, not column_break. For layout always use {column_break}.",
            "{cb} es comment_box, no column_break. Para diseño usa siempre {column_break}.",
          ),
        },
      ],
    },
    {
      id: "tons-e-capotraste",
      title: l(
        "Tons, transposição e capotraste",
        "Keys, transpose and capo",
        "Tonos, transposición y capotraste",
      ),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "A cifra guarda uma única versão, escrita em som real. Tom, transposição e capotraste são definidos por diretiva e depois ajustados por músico na barra de ferramentas. As definições da barra ganham sempre sobre a diretiva e nunca reescrevem o texto.",
            "A chart stores one version, written at sounding pitch. Key, transpose and capo come from directives and are then adjusted per musician in the toolbar. Toolbar settings always win over the directive and never rewrite the text.",
            "La cifra guarda una única versión, escrita en sonido real. Tono, transposición y capotraste se definen por directiva y luego cada músico los ajusta en la barra de herramientas. Los ajustes de la barra siempre ganan a la directiva y nunca reescriben el texto.",
          ),
        },
        {
          kind: "code",
          label: "tons.chordpro",
          code: `{key: G}
{original_key: A}
{capo: 2}
{key_shift: 1}`,
        },
        {
          kind: "table",
          columns: [
            l("Diretiva", "Directive", "Directiva"),
            l("O que faz", "What it does", "Qué hace"),
          ],
          monoColumns: [0],
          rows: [
            [
              "{key}",
              l(
                "Declara o tom da cifra. Base da transposição e da análise harmónica.",
                "Declares the chart key. The basis for transpose and harmonic analysis.",
                "Declara el tono de la cifra. Base de la transposición y del análisis armónico.",
              ),
            ],
            [
              "{original_key}",
              l(
                "Regista o tom da gravação quando a igreja canta noutro.",
                "Records the recording key when the church sings in another one.",
                "Registra el tono de la grabación cuando la iglesia canta en otro.",
              ),
            ],
            [
              "{capo}",
              l(
                "Desloca as formas do instrumento. Em instrumentos sem capotraste fica oculto e o som não muda.",
                "Shifts the instrument shapes. On instruments without a capo it is hidden and the sounding pitch stays the same.",
                "Desplaza las formas del instrumento. En instrumentos sin capotraste queda oculto y el sonido no cambia.",
              ),
            ],
            [
              "{key_shift}",
              l(
                "Define a transposição inicial em semitons, positiva ou negativa.",
                "Sets the initial transposition in semitones, positive or negative.",
                "Define la transposición inicial en semitonos, positiva o negativa.",
              ),
            ],
          ],
        },
        {
          kind: "callout",
          tone: "tip",
          title: l("Formas com capotraste", "Shapes with a capo", "Formas con capotraste"),
          text: l(
            "No violão e no ukulele, o Hosanna mostra as formas relativas ao capotraste e o indicador Capo N · formas em TOM. O piano mantém os acordes em som real.",
            "On guitar and ukulele, Hosanna shows capo-relative shapes with a Capo N · shapes in KEY indicator. Piano keeps chords at sounding pitch.",
            "En guitarra y ukelele, Hosanna muestra las formas relativas al capotraste con el indicador Capo N · formas en TONO. El piano mantiene los acordes en sonido real.",
          ),
        },
      ],
    },
    {
      id: "grelhas-e-tablaturas",
      title: l("Grelhas e tablaturas", "Grids and tablature", "Rejillas y tablaturas"),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "Para introduções e instrumentais, use uma grelha de compassos. As barras verticais separam compassos e os acordes entram entre parênteses retos.",
            "For intros and instrumentals, use a bar grid. Vertical bars separate measures and chords go in square brackets.",
            "Para introducciones e instrumentales, usa una rejilla de compases. Las barras verticales separan compases y los acordes van entre corchetes.",
          ),
        },
        {
          kind: "code",
          label: "intro.chordpro",
          code: `{start_of_grid: Intro}
|| [G] | [C] | [D] | [G] ||
{end_of_grid}`,
        },
        {
          kind: "table",
          columns: [l("Barra", "Bar", "Barra"), l("Significado", "Meaning", "Significado")],
          monoColumns: [0],
          rows: [
            ["|", l("Mudança de compasso.", "Measure change.", "Cambio de compás.")],
            [
              "||",
              l(
                "Início ou fim de secção.",
                "Start or end of a section.",
                "Inicio o fin de sección.",
              ),
            ],
            ["|:", l("Início de repetição.", "Start of a repeat.", "Inicio de repetición.")],
            [":|", l("Fim de repetição.", "End of a repeat.", "Fin de repetición.")],
          ],
        },
        {
          kind: "paragraph",
          text: l(
            "A tablatura usa o mesmo bloco de abertura e fecho. O Hosanna não reformata nada dentro do bloco: os espaços que escrever são os espaços que ficam.",
            "Tablature uses the same opening and closing block. Hosanna does not reformat anything inside it: the spacing you type is the spacing you get.",
            "La tablatura usa el mismo bloque de apertura y cierre. Hosanna no reformatea nada dentro del bloque: los espacios que escribes son los que quedan.",
          ),
        },
        {
          kind: "code",
          label: "riff.chordpro",
          code: `{start_of_tab: Riff de intro}
e|-----------------0--2--3-------|
B|-------0--1--3-----------------|
G|----0--------------------------|
D|-------------------------------|
A|-------------------------------|
E|-------------------------------|
{end_of_tab}`,
        },
        {
          kind: "callout",
          tone: "warning",
          title: l("Use fonte monoespaçada", "Keep it monospaced", "Usa fuente monoespaciada"),
          text: l(
            "Nunca alinhe tablaturas com tabs misturadas. Escreva com espaços para que a linha continue direita em qualquer ecrã ou impressão.",
            "Never align tab with mixed tabs. Use spaces so the line stays straight on any screen or print.",
            "Nunca alinees tablaturas con tabulaciones mezcladas. Usa espacios para que la línea siga recta en cualquier pantalla o impresión.",
          ),
        },
      ],
    },
    {
      id: "atalhos",
      title: l("Atalhos e snippets", "Shortcuts and snippets", "Atajos y snippets"),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "O editor do Hosanna foi feito para escrever cifras depressa. Os atalhos funcionam no editor de canções da app e no Studio.",
            "The Hosanna editor is built for fast chart writing. These shortcuts work in the app's song editor and in Studio.",
            "El editor de Hosanna está hecho para escribir cifras rápido. Estos atajos funcionan en el editor de canciones de la app y en Studio.",
          ),
        },
        {
          kind: "table",
          columns: [l("Atalho", "Shortcut", "Atajo"), l("Ação", "Action", "Acción")],
          monoColumns: [0],
          rows: [
            [
              "Alt + V",
              l(
                "Envolver a seleção num verso.",
                "Wrap the selection in a verse.",
                "Envolver la selección en una estrofa.",
              ),
            ],
            [
              "Alt + R",
              l(
                "Envolver a seleção num refrão.",
                "Wrap the selection in a chorus.",
                "Envolver la selección en un estribillo.",
              ),
            ],
            [
              "Alt + P",
              l(
                "Envolver a seleção numa ponte.",
                "Wrap the selection in a bridge.",
                "Envolver la selección en un puente.",
              ),
            ],
            ["Alt + T", l("Abrir a transposição.", "Open transpose.", "Abrir la transposición.")],
            ["Ctrl/Cmd + S", l("Guardar a canção.", "Save the song.", "Guardar la canción.")],
            [
              "Ctrl/Cmd + Shift + F",
              l(
                "Formatar a seleção ou o documento.",
                "Format the selection or the document.",
                "Formatear la selección o el documento.",
              ),
            ],
          ],
        },
        {
          kind: "paragraph",
          text: l(
            "Ao escrever [, o editor sugere os acordes que já usou na canção. A seleção também pode ser envolvida pelo botão direito do rato, sem decorar atalhos.",
            "When you type [, the editor suggests the chords already used in the song. You can also wrap a selection from the right-click menu, without memorising shortcuts.",
            "Al escribir [, el editor sugiere los acordes que ya usaste en la canción. También puedes envolver una selección desde el menú contextual, sin memorizar atajos.",
          ),
        },
        {
          kind: "paragraph",
          text: l(
            "Os snippets são expansões de texto: escreva o nome e prima Tab. Todos os nomes abaixo existem no editor, incluindo as formas curtas.",
            "Snippets are text expansions: type the name and press Tab. Every name below exists in the editor, including the short forms.",
            "Los snippets son expansiones de texto: escribe el nombre y pulsa Tab. Todos los nombres siguientes existen en el editor, incluidas las formas cortas.",
          ),
        },
        ...CHORDPRO_SNIPPET_BLOCKS,
      ],
    },
    {
      id: "validacao",
      title: l(
        "Validação e mensagens do linter",
        "Validation and linter messages",
        "Validación y mensajes del linter",
      ),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "O linter corre enquanto escreve e sublinha o problema exato. Na app e no Studio as mensagens aparecem no idioma da interface: português, inglês ou espanhol.",
            "The linter runs as you type and underlines the exact problem. In the app and Studio, messages follow the interface language: Portuguese, English or Spanish.",
            "El linter se ejecuta mientras escribes y subraya el problema exacto. En la app y en Studio, los mensajes aparecen en el idioma de la interfaz: portugués, inglés o español.",
          ),
        },
        CHORDPRO_LINT_BLOCK,
        {
          kind: "callout",
          tone: "tip",
          title: l("Formate primeiro", "Format first", "Formatea primero"),
          text: l(
            "Antes de corrigir à mão, use Ctrl/Cmd + Shift + F. O formatador resolve espaços, aliases de diretiva e grafia de acordes, e deixa o linter com menos ruído.",
            "Before fixing by hand, use Ctrl/Cmd + Shift + F. The formatter normalises spacing, directive aliases and chord spelling, which leaves the linter with less noise.",
            "Antes de corregir a mano, usa Ctrl/Cmd + Shift + F. El formateador normaliza espacios, alias de directiva y grafía de acordes, y deja al linter con menos ruido.",
          ),
        },
        {
          kind: "paragraph",
          text: l(
            "Avisos não impedem guardar. Erros de sintaxe, como um acorde sem fecho ou secções cruzadas, devem ser corrigidos antes de partilhar a cifra com a equipa.",
            "Warnings never block saving. Syntax errors, such as an unclosed chord or crossed sections, should be fixed before sharing the chart with the team.",
            "Los avisos nunca bloquean el guardado. Los errores de sintaxis, como un acorde sin cierre o secciones cruzadas, deben corregirse antes de compartir la cifra con el equipo.",
          ),
        },
      ],
    },
    {
      id: "qualidade-e-analise",
      title: l(
        "Qualidade e análise da canção",
        "Song quality and analysis",
        "Calidad y análisis de la canción",
      ),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "Cada canção tem uma pontuação de 0 a 100 na biblioteca. É calculada pelo próprio ficheiro, sem intervenção manual, e a lista de campos em falta diz exatamente o que corrigir.",
            "Every song has a 0 to 100 score in the library. It is computed from the file itself, with no manual input, and the list of missing fields says exactly what to fix.",
            "Cada canción tiene una puntuación de 0 a 100 en la biblioteca. Se calcula desde el propio archivo, sin intervención manual, y la lista de campos ausentes dice exactamente qué corregir.",
          ),
        },
        {
          kind: "table",
          columns: [
            l("Critério", "Criterion", "Criterio"),
            l("Pontos", "Points", "Puntos"),
            l("Como cumprir", "How to satisfy it", "Cómo cumplirlo"),
          ],
          monoColumns: [1, 2],
          rows: [
            [
              l("Sem erros de sintaxe", "No syntax errors", "Sin errores de sintaxis"),
              "10",
              l(
                "Corrija o que o linter assinala.",
                "Fix what the linter reports.",
                "Corrige lo que señala el linter.",
              ),
            ],
            [
              l("Pelo menos um verso", "At least one verse", "Al menos una estrofa"),
              "10",
              "{start_of_verse} … {end_of_verse}",
            ],
            [
              l("Pelo menos um acorde", "At least one chord", "Al menos un acorde"),
              "10",
              "[C] na letra",
            ],
            [l("Título", "Title", "Título"), "15", "{title}"],
            [l("Artista", "Artist", "Artista"), "15", "{artist}"],
            [
              l(
                "Tom declarado ou detetado",
                "Declared or detected key",
                "Tono declarado o detectado",
              ),
              "5",
              "{key}",
            ],
            [l("Andamento", "Tempo", "Tempo"), "5", "{tempo}"],
            [l("Número do hinário", "Hymnal number", "Número del himnario"), "10", "{song_number}"],
            [l("Vídeo de referência", "Reference video", "Vídeo de referencia"), "15", "{youtube}"],
            [l("Duração", "Duration", "Duración"), "5", "{duration}"],
            [l("Total", "Total", "Total"), "100", "—"],
          ],
        },
        {
          kind: "callout",
          tone: "note",
          title: l(
            "O que a pontuação não mede",
            "What the score does not measure",
            "Lo que la puntuación no mide",
          ),
          text: l(
            "A pontuação mede completude documental, não a qualidade musical, teológica ou pastoral da canção. Uma canção de 100 pontos ainda pode estar mal arranjada.",
            "The score measures documentation completeness, not the musical, theological or pastoral quality of the song. A 100-point song can still be badly arranged.",
            "La puntuación mide la completitud documental, no la calidad musical, teológica o pastoral de la canción. Una canción de 100 puntos aún puede estar mal arreglada.",
          ),
        },
        {
          kind: "subheading",
          text: l("Como o tom é detetado", "How the key is detected", "Cómo se detecta el tono"),
        },
        {
          kind: "paragraph",
          text: l(
            "O tom detetado é independente do {key} declarado. O Hosanna testa as 12 raízes em modo maior e menor e escolhe a escala que melhor explica os acordes usados: cada acorde dentro da escala soma 2 pontos, fora subtrai 3, e a qualidade do acorde soma mais 1 quando coincide com o grau esperado.",
            "The detected key is independent from the declared {key}. Hosanna tests all 12 roots in major and minor mode and picks the scale that best explains the chords used: each chord inside the scale adds 2 points, one outside subtracts 3, and chord quality adds 1 when it matches the expected degree.",
            "El tono detectado es independiente del {key} declarado. Hosanna prueba las 12 raíces en modo mayor y menor y elige la escala que mejor explica los acordes usados: cada acorde dentro de la escala suma 2 puntos, fuera resta 3, y la calidad del acorde suma 1 cuando coincide con el grado esperado.",
          ),
        },
        {
          kind: "paragraph",
          text: l(
            "A análise também devolve o número de acordes, os acordes únicos, o número de secções, o comprimento da letra e se existem tablaturas, comentários ou variantes. Estes dados alimentam filtros e indicadores da biblioteca.",
            "The analysis also returns the chord count, unique chords, number of sections, lyric length and whether the song has tabs, comments or variants. These values feed library filters and indicators.",
            "El análisis también devuelve el número de acordes, los acordes únicos, el número de secciones, la longitud de la letra y si existen tablaturas, comentarios o variantes. Estos datos alimentan filtros e indicadores de la biblioteca.",
          ),
        },
        {
          kind: "callout",
          tone: "tip",
          title: l(
            "Tom declarado vs. detetado",
            "Declared vs. detected key",
            "Tono declarado vs. detectado",
          ),
          text: l(
            "Se a canção modular e o campo {key} ficar desatualizado, a vista continua a respeitar o valor declarado. O tom detetado serve para comparar e sinalizar divergências.",
            "If the song modulates and the {key} field goes stale, the view still respects the declared value. The detected key exists to compare and flag divergences.",
            "Si la canción modula y el campo {key} queda desactualizado, la vista sigue respetando el valor declarado. El tono detectado sirve para comparar y señalar divergencias.",
          ),
        },
      ],
    },
    {
      id: "biblioteca",
      title: l(
        "Biblioteca, pastas e coleções",
        "Library, folders and collections",
        "Biblioteca, carpetas y colecciones",
      ),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "No Hosanna, cada cifra vive numa biblioteca partilhada pela igreja. A mesma canção pode estar em pastas, coleções e cultos sem ser copiada para cada sítio.",
            "In Hosanna, every chart lives in a library shared by the church. The same song can sit in folders, collections and services without being copied to each place.",
            "En Hosanna, cada cifra vive en una biblioteca compartida por la iglesia. La misma canción puede estar en carpetas, colecciones y cultos sin copiarse en cada sitio.",
          ),
        },
        {
          kind: "cards",
          items: [
            {
              title: l("Biblioteca", "Library", "Biblioteca"),
              text: l(
                "Todas as canções da igreja, com pesquisa por título, artista, tom e número.",
                "Every church song, searchable by title, artist, key and number.",
                "Todas las canciones de la iglesia, con búsqueda por título, artista, tono y número.",
              ),
              code: "{title} · {artist} · {key} · {song_number}",
            },
            {
              title: l("Pastas", "Folders", "Carpetas"),
              text: l(
                "Organização estável por equipa, ministério ou temporada.",
                "Stable organisation by team, ministry or season.",
                "Organización estable por equipo, ministerio o temporada.",
              ),
            },
            {
              title: l("Coleções", "Collections", "Colecciones"),
              text: l(
                "Listas reutilizáveis para ensaios, retiros e coletâneas impressas.",
                "Reusable lists for rehearsals, retreats and printed songbooks.",
                "Listas reutilizables para ensayos, retiros y cancioneros impresos.",
              ),
              code: "{new_song}",
            },
            {
              title: l("Etiquetas", "Tags", "Etiquetas"),
              text: l(
                "Filtros transversais como adoração, entrada ou ceia.",
                "Cross-cutting filters such as worship, opening or communion.",
                "Filtros transversales como adoración, entrada o comunión.",
              ),
              code: "{tags: adoração, entrada}",
            },
          ],
        },
        {
          kind: "callout",
          tone: "note",
          title: l("Números e CCLI", "Numbers and CCLI", "Números y CCLI"),
          text: l(
            "{song_number} e {ccli} ficam no documento, viajam no import e export, e aparecem nos relatórios de licenciamento do Studio.",
            "{song_number} and {ccli} live in the document, travel through import and export, and appear in Studio licensing reports.",
            "{song_number} y {ccli} viven en el documento, viajan en la importación y exportación, y aparecen en los informes de licencias de Studio.",
          ),
        },
      ],
    },
    {
      id: "importar-e-exportar",
      title: l("Importar e exportar", "Import and export", "Importar y exportar"),
      blocks: [
        {
          kind: "paragraph",
          text: l(
            "O ChordPro é o formato de troca do Hosanna. Pode trazer cifras de outras ferramentas e voltar a levá-las, sem perder o que o Hosanna não conhece.",
            "ChordPro is Hosanna's interchange format. You can bring charts in from other tools and take them back out, without losing what Hosanna does not understand.",
            "ChordPro es el formato de intercambio de Hosanna. Puedes traer cifras de otras herramientas y volver a llevarlas, sin perder lo que Hosanna no conoce.",
          ),
        },
        {
          kind: "list",
          items: [
            l(
              "Importação direta de ficheiros .chordpro, .cho e .crd.",
              "Direct import of .chordpro, .cho and .crd files.",
              "Importación directa de archivos .chordpro, .cho y .crd.",
            ),
            l(
              "Conversão de texto simples e cifras de sites comuns para ChordPro.",
              "Plain text and charts from common sites converted to ChordPro.",
              "Conversión de texto simple y cifras de sitios comunes a ChordPro.",
            ),
            l(
              "Importação assistida a partir de foto, galeria ou PDF no Studio.",
              "Assisted import from a photo, gallery or PDF in Studio.",
              "Importación asistida desde foto, galería o PDF en Studio.",
            ),
            l(
              "Exportação em ChordPro, para backup ou para outra ferramenta.",
              "ChordPro export, for backup or another tool.",
              "Exportación en ChordPro, para copia de seguridad u otra herramienta.",
            ),
            l(
              "Exportação em PDF com o tom, capotraste e diagramas atuais de cada músico.",
              "PDF export with each musician's current key, capo and diagrams.",
              "Exportación en PDF con el tono, capotraste y diagramas actuales de cada músico.",
            ),
          ],
        },
        {
          kind: "callout",
          tone: "warning",
          title: l(
            "O que volta tal como entrou",
            "What comes back unchanged",
            "Lo que vuelve tal como entró",
          ),
          text: l(
            "Diretivas desconhecidas e diretivas x_ são preservadas no ficheiro, mesmo quando o Hosanna não as apresenta. Layout de outras ferramentas não é aplicado.",
            "Unknown directives and x_ directives are preserved in the file, even when Hosanna does not display them. Layout from other tools is not applied.",
            "Las directivas desconocidas y las directivas x_ se conservan en el archivo, aunque Hosanna no las muestre. El diseño de otras herramientas no se aplica.",
          ),
        },
        {
          kind: "paragraph",
          text: l(
            "Antes de exportar uma coletânea, confirme que cada canção fecha as suas secções e que os títulos e números estão preenchidos. O PDF usa esses campos no índice e nos cabeçalhos.",
            "Before exporting a songbook, check that every song closes its sections and that titles and numbers are filled in. The PDF uses those fields in the index and headers.",
            "Antes de exportar un cancionero, comprueba que cada canción cierra sus secciones y que los títulos y números están completos. El PDF usa esos campos en el índice y las cabeceras.",
          ),
        },
      ],
    },
  ],
};
