// SPDX-License-Identifier: AGPL-3.0-only
import type { Language } from "@hosanna/i18n";

import type { Localized } from "./types";

export function localize(value: Localized, language: Language): string {
  return value[language] ?? value.pt;
}
