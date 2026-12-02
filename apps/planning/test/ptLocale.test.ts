import assert from "node:assert/strict";
import { test } from "node:test";

import { pt as planningMessages } from "../src/lib/i18n/locales/pt";
import { pt as activePortugueseMessages } from "../src/lib/i18n/locales";

function collectStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (value && typeof value === "object") return Object.values(value).flatMap(collectStrings);
  return [];
}

test("Planning Portuguese locale does not carry Studio branding", () => {
  assert.ok(
    collectStrings(planningMessages).every((value) => !value.includes("Hosanna Studio")),
  );
});

test("active Portuguese workspace copy uses European Portuguese terms and spelling", () => {
  assert.equal(
    activePortugueseMessages.serviceModals.bible.acceptedFormats,
    "Formatos aceites: Salmos 23, João 3:16, Génesis 1:1-5, 1 João 3:16",
  );
  assert.equal(activePortugueseMessages.serviceModals.bible.searchBtn, "Pesquisar");
  assert.equal(activePortugueseMessages.serviceModals.bible.searchingBtn, "A pesquisar...");
  assert.equal(
    activePortugueseMessages.serviceModals.bible.genericError,
    "Erro ao pesquisar a passagem. Verifique a sua ligação à internet.",
  );
  assert.equal(activePortugueseMessages.explorer.songsCount, "{count} músicas");
  assert.equal(activePortugueseMessages.explorer.itemsCount, "{count} itens");
});
