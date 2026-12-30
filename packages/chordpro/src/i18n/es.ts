// SPDX-License-Identifier: AGPL-3.0-only
export const chordProEs = {
  emptyChord: "Acorde vacío: '[]'.",
  unknownChordRoot: (chord: string) => `Acorde no reconocido: "${chord}".`,
  unknownChordQuality: (chord: string) =>
    `Calidad de acorde no reconocida en "${chord}" (asumida como mayor).`,
  unmatchedBracketClose: "']' de cierre sin '[' correspondiente.",
  unclosedBracket: "Acorde sin cerrar: falta ']'.",
  unclosedDirective: "Directiva sin cerrar: falta '}'.",
  emptyDirective: "Directiva vacía '{}'.",
  emptyDirectiveValue: (name: string) => `'{${name}}' requiere un valor no vacío.`,
  missingColonSeparator: (directive: string) =>
    `Posible directiva malformada (falta el separador ':'): "{${directive}}".`,
  chorusRecallWithoutChorus:
    "'{chorus}' repite el estribillo anterior, pero no hay ningún '{start_of_chorus}' previo.",
  nestedSection: (name: string, parentName: string, parentLine: number) =>
    `La sección '${name}' se abrió dentro de '${parentName}' (abierta en la línea ${parentLine}) sin cerrar la sección anterior.`,
  nestedVersionBlock:
    "Los bloques '{start_of_version}' anidados no son compatibles; cierra la versión actual antes de abrir otra.",
  interlockedBlocks: (
    closingRaw: string,
    closingName: string,
    innerName: string,
    innerLine: number,
  ) =>
    `Secciones entrelazadas incorrectamente: '{${closingRaw}}' intenta cerrar '${closingName}', pero la sección interior '${innerName}' (abierta en la línea ${innerLine}) sigue abierta.`,
  unmatchedBlockEnd: (rawName: string, name: string) =>
    `'{${rawName}}' sin una sección '${name}' abierta correspondiente.`,
  mismatchedBlockEnd: (expected: string, line: number, found: string) =>
    `Se esperaba el cierre de '${expected}' (abierta en la línea ${line}), pero se encontró '{${found}}'.`,
  unclosedBlock: (name: string) =>
    `Sección '${name}' abierta aquí nunca se cerró (falta la directiva de cierre correspondiente).`,
  nonNumericValue: (name: string, value: string) =>
    `El valor de '${name}' debe ser numérico, encontrado "${value}".`,
  invalidTempoRange: (value: string) =>
    `El valor de tempo debe estar entre 20 y 400 BPM, encontrado "${value}".`,
  invalidCapoRange: (value: string) =>
    `El valor de capo debe ser un entero entre 0 y 11, encontrado "${value}".`,
  invalidKeyshiftValue: (value: string) =>
    `El valor de keyshift debe ser un entero con signo, encontrado "${value}".`,
  invalidTimeSignature: (value: string) =>
    `Formato de compás no válido: "${value}"; use numerador/denominador (ej.: 4/4, 6/8).`,
  invalidKey: (value: string) =>
    `Tonalidad musical no válida: "${value}"; use una nota válida (ej.: G, C#m, Bb, Re menor).`,
  invalidYear: (value: string) => `Año no válido: "${value}"; use un año de 4 dígitos (ej.: 2024).`,
  invalidDuration: (value: string) => `Formato de duración no válido: "${value}"; use mm:ss.`,
  invalidYoutube: (value: string) => `Enlace o ID de YouTube no válido: "${value}".`,
  invalidCcli: (value: string) => `El número CCLI debe ser numérico, encontrado "${value}".`,
  invalidRepeat: (value: string) =>
    `Valor de repetición no válido: "${value}"; use un número positivo (ej.: 2 o 2x).`,
  invalidSize: (name: string, value: string) => `Tamaño no válido para '${name}': "${value}".`,
  invalidColor: (name: string, value: string) => `Color no válido para '${name}': "${value}".`,
  editor: {
    transposeTitle: "Transponer tonalidad",
    currentKey: "Tono actual",
    targetKey: "Nuevo tono",
    semitones: (count: number) => `${count > 0 ? `+${count}` : count} semitonos`,
    selectionHint: "Solo se transpondrá el texto seleccionado.",
    fullSongHint: "Sin selección: se transpondrá toda la canción actual.",
    preview: "Vista previa",
    cancel: "Cancelar",
    transpose: "Transponer",
    wrapSelectionIn: "Envolver selección en",
    wrapVerse: "Envolver en Verso",
    wrapChorus: "Envolver en Coro",
    wrapBridge: "Envolver en Puente",
    close: "Cerrar",
  },
};
