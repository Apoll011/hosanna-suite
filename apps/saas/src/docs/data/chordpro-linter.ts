// SPDX-License-Identifier: AGPL-3.0-only
import type { DocBlock, Localized } from "../types";

const l = (pt: string, en: string, es: string): Localized => ({ pt, en, es });

interface LintRow {
  code: string;
  message: Localized;
  fix: Localized;
}

const ROWS: LintRow[] = [
  {
    code: "unclosed-directive",
    message: l(
      "A diretiva abre com { mas não fecha com }.",
      "The directive opens with { but never closes with }.",
      "La directiva abre con { pero no cierra con }.",
    ),
    fix: l(
      "Feche a diretiva na mesma linha: {title: Texto}.",
      "Close the directive on the same line: {title: Text}.",
      "Cierra la directiva en la misma línea: {title: Texto}.",
    ),
  },
  {
    code: "empty-directive",
    message: l("Chaves vazias: {}.", "Empty braces: {}.", "Llaves vacías: {}."),
    fix: l(
      "Remova as chaves ou escreva a diretiva e o valor.",
      "Remove the braces or write the directive and its value.",
      "Elimina las llaves o escribe la directiva y su valor.",
    ),
  },
  {
    code: "empty-directive-value",
    message: l(
      "A diretiva não tem valor depois dos dois pontos.",
      "The directive has no value after the colon.",
      "La directiva no tiene valor después de los dos puntos.",
    ),
    fix: l(
      "Acrescente o valor: {key: G}.",
      "Add the value: {key: G}.",
      "Añade el valor: {key: G}.",
    ),
  },
  {
    code: "missing-colon-separator",
    message: l(
      "Falta o separador : entre a diretiva e o valor.",
      "The : separator between directive and value is missing.",
      "Falta el separador : entre la directiva y el valor.",
    ),
    fix: l(
      "Escreva {title: Texto} em vez de {title Texto}.",
      "Write {title: Text} instead of {title Text}.",
      "Escribe {title: Texto} en lugar de {title Texto}.",
    ),
  },
  {
    code: "unclosed-bracket",
    message: l(
      "O acorde abre com [ mas não tem ].",
      "The chord opens with [ but has no ].",
      "El acorde abre con [ pero no tiene ].",
    ),
    fix: l("Feche o acorde: [C].", "Close the chord: [C].", "Cierra el acorde: [C]."),
  },
  {
    code: "unmatched-bracket-close",
    message: l(
      "Há um ] sem o [ correspondente.",
      "There is a ] without a matching [.",
      "Hay un ] sin el [ correspondiente.",
    ),
    fix: l(
      "Remova o ] ou abra o acorde com [.",
      "Remove the ] or open the chord with [.",
      "Elimina el ] o abre el acorde con [.",
    ),
  },
  {
    code: "empty-chord",
    message: l("Acorde vazio: [].", "Empty chord: [].", "Acorde vacío: []."),
    fix: l(
      "Escreva a nota dentro dos parênteses retos.",
      "Write the note inside the square brackets.",
      "Escribe la nota dentro de los corchetes.",
    ),
  },
  {
    code: "unknown-chord-root",
    message: l(
      "A raiz do acorde não é uma nota reconhecida.",
      "The chord root is not a recognised note.",
      "La raíz del acorde no es una nota reconocida.",
    ),
    fix: l(
      "Use C, F#, Bb, Dó, Ré menor, ou * para texto entre parênteses.",
      "Use C, F#, Bb, or * for bracketed text.",
      "Usa C, F#, Bb o * para texto entre corchetes.",
    ),
  },
  {
    code: "unknown-chord-quality",
    message: l(
      "A qualidade do acorde não é reconhecida e é assumida como maior.",
      "The chord quality is unknown and is assumed to be major.",
      "La calidad del acorde no se reconoce y se asume mayor.",
    ),
    fix: l(
      "Use sufixos conhecidos: m, maj7, m7, sus4, add9, dim, aug.",
      "Use known suffixes: m, maj7, m7, sus4, add9, dim, aug.",
      "Usa sufijos conocidos: m, maj7, m7, sus4, add9, dim, aug.",
    ),
  },
  {
    code: "chorus-recall-without-chorus",
    message: l(
      "{chorus} aparece antes de existir qualquer refrão.",
      "{chorus} appears before any chorus exists.",
      "{chorus} aparece antes de que exista ningún estribillo.",
    ),
    fix: l(
      "Defina primeiro o refrão com {start_of_chorus} … {end_of_chorus}.",
      "Define the chorus first with {start_of_chorus} … {end_of_chorus}.",
      "Define primero el estribillo con {start_of_chorus} … {end_of_chorus}.",
    ),
  },
  {
    code: "nested-section",
    message: l(
      "Uma secção principal foi aberta dentro de outra.",
      "A major section was opened inside another one.",
      "Se abrió una sección principal dentro de otra.",
    ),
    fix: l(
      "Feche a secção anterior antes de abrir a seguinte.",
      "Close the previous section before opening the next one.",
      "Cierra la sección anterior antes de abrir la siguiente.",
    ),
  },
  {
    code: "interlocked-blocks",
    message: l(
      "O fecho de uma secção cruza com outra ainda aberta.",
      "Closing one section crosses another section that is still open.",
      "El cierre de una sección cruza con otra que sigue abierta.",
    ),
    fix: l(
      "Feche as secções pela ordem inversa da abertura.",
      "Close sections in the reverse order they were opened.",
      "Cierra las secciones en orden inverso al de apertura.",
    ),
  },
  {
    code: "unmatched-block-end",
    message: l(
      "Há um fecho de secção sem a abertura correspondente.",
      "A section close has no matching opening directive.",
      "Hay un cierre de sección sin la apertura correspondiente.",
    ),
    fix: l(
      "Remova o fecho ou abra a secção correspondente.",
      "Remove the close or open the matching section.",
      "Elimina el cierre o abre la sección correspondiente.",
    ),
  },
  {
    code: "mismatched-block-end",
    message: l(
      "O fecho pertence a outra secção que está aberta.",
      "The close belongs to a different section that is open.",
      "El cierre pertenece a otra sección que está abierta.",
    ),
    fix: l(
      "Use o fecho certo: {end_of_verse} para versos, {end_of_chorus} para refrões.",
      "Use the right close: {end_of_verse} for verses, {end_of_chorus} for choruses.",
      "Usa el cierre correcto: {end_of_verse} para estrofas, {end_of_chorus} para estribillos.",
    ),
  },
  {
    code: "unclosed-block",
    message: l(
      "A secção aberta nunca foi fechada.",
      "The opened section is never closed.",
      "La sección abierta nunca se cerró.",
    ),
    fix: l(
      "Acrescente o {end_of_…} correspondente.",
      "Add the matching {end_of_…} directive.",
      "Añade el {end_of_…} correspondiente.",
    ),
  },
  {
    code: "invalid-key",
    message: l(
      "O valor de tom não é uma nota válida.",
      "The key value is not a valid note.",
      "El valor de tono no es una nota válida.",
    ),
    fix: l(
      "Use C, G, Bb, C#m ou Dó menor.",
      "Use C, G, Bb, C#m (or Dó menor).",
      "Usa C, G, Bb, C#m o Dó menor.",
    ),
  },
  {
    code: "non-numeric-value",
    message: l(
      "O tempo (BPM) deveria ser numérico.",
      "The tempo (BPM) should be numeric.",
      "El tempo (BPM) debería ser numérico.",
    ),
    fix: l(
      "Escreva apenas o número: {tempo: 72}.",
      "Write only the number: {tempo: 72}.",
      "Escribe solo el número: {tempo: 72}.",
    ),
  },
  {
    code: "invalid-tempo-range",
    message: l(
      "O tempo está fora do intervalo aceite.",
      "The tempo is outside the accepted range.",
      "El tempo está fuera del rango aceptado.",
    ),
    fix: l(
      "Use um valor entre 20 e 400 BPM.",
      "Use a value between 20 and 400 BPM.",
      "Usa un valor entre 20 y 400 BPM.",
    ),
  },
  {
    code: "invalid-capo-range",
    message: l(
      "O capotraste tem de ser um inteiro entre 0 e 11.",
      "The capo must be an integer between 0 and 11.",
      "El capotraste debe ser un entero entre 0 y 11.",
    ),
    fix: l(
      "Corrija a casa: {capo: 0} a {capo: 11}.",
      "Fix the fret: {capo: 0} to {capo: 11}.",
      "Corrige el traste: {capo: 0} a {capo: 11}.",
    ),
  },
  {
    code: "invalid-keyshift-value",
    message: l(
      "O keyshift não é um inteiro com sinal.",
      "The keyshift is not a signed integer.",
      "El keyshift no es un entero con signo.",
    ),
    fix: l(
      "Use {key_shift: -2} ou {key_shift: 3}.",
      "Use {key_shift: -2} or {key_shift: 3}.",
      "Usa {key_shift: -2} o {key_shift: 3}.",
    ),
  },
  {
    code: "invalid-time-signature",
    message: l(
      "O compasso não está no formato numerador/denominador.",
      "The time signature is not in numerator/denominator form.",
      "El compás no está en formato numerador/denominador.",
    ),
    fix: l("Use 4/4, 6/8, C ou C|.", "Use 4/4, 6/8, C or C|.", "Usa 4/4, 6/8, C o C|."),
  },
  {
    code: "invalid-year",
    message: l(
      "O ano não tem quatro dígitos.",
      "The year does not have four digits.",
      "El año no tiene cuatro dígitos.",
    ),
    fix: l(
      "Use um ano entre 1000 e 2099: {year: 2024}.",
      "Use a year between 1000 and 2099: {year: 2024}.",
      "Usa un año entre 1000 y 2099: {year: 2024}.",
    ),
  },
  {
    code: "invalid-duration",
    message: l(
      "A duração não está num formato reconhecido.",
      "The duration is not in a recognised format.",
      "La duración no está en un formato reconocido.",
    ),
    fix: l(
      "Use mm:ss, hh:mm:ss ou segundos: {duration: 4:20}.",
      "Use mm:ss, hh:mm:ss or seconds: {duration: 4:20}.",
      "Usa mm:ss, hh:mm:ss o segundos: {duration: 4:20}.",
    ),
  },
  {
    code: "invalid-youtube-value",
    message: l(
      "O link ou ID do YouTube é inválido.",
      "The YouTube link or ID is invalid.",
      "El enlace o ID de YouTube no es válido.",
    ),
    fix: l(
      "Cole o URL completo ou o ID de 11 caracteres.",
      "Paste the full URL or the 11-character ID.",
      "Pega la URL completa o el ID de 11 caracteres.",
    ),
  },
  {
    code: "invalid-ccli-number",
    message: l(
      "O número CCLI contém caracteres que não são dígitos.",
      "The CCLI number contains non-digit characters.",
      "El número CCLI contiene caracteres que no son dígitos.",
    ),
    fix: l(
      "Escreva apenas os dígitos: {ccli: 14181}.",
      "Write only the digits: {ccli: 14181}.",
      "Escribe solo los dígitos: {ccli: 14181}.",
    ),
  },
  {
    code: "invalid-repeat-value",
    message: l(
      "O valor de repetição não é um número positivo.",
      "The repeat value is not a positive number.",
      "El valor de repetición no es un número positivo.",
    ),
    fix: l(
      "Use {repeat: 2} ou {repeat: 2x}.",
      "Use {repeat: 2} or {repeat: 2x}.",
      "Usa {repeat: 2} o {repeat: 2x}.",
    ),
  },
  {
    code: "invalid-size-value",
    message: l(
      "O tamanho não é um número positivo válido.",
      "The size is not a valid positive number.",
      "El tamaño no es un número positivo válido.",
    ),
    fix: l(
      "Use 12 ou 10pt, sem outras unidades.",
      "Use 12 or 10pt, with no other units.",
      "Usa 12 o 10pt, sin otras unidades.",
    ),
  },
  {
    code: "invalid-color-value",
    message: l(
      "A cor não está num formato reconhecido.",
      "The colour is not in a recognised format.",
      "El color no está en un formato reconocido.",
    ),
    fix: l(
      "Use #111111, um nome de cor ou rgb(...).",
      "Use #111111, a colour name or rgb(...).",
      "Usa #111111, un nombre de color o rgb(...).",
    ),
  },
];

export const CHORDPRO_LINT_BLOCK: DocBlock = {
  kind: "table",
  columns: [
    l("Código", "Code", "Código"),
    l("O que significa", "What it means", "Qué significa"),
    l("Como corrigir", "How to fix", "Cómo corregir"),
  ],
  monoColumns: [0],
  rows: ROWS.map(({ code, message, fix }) => [code, message, fix]),
};
