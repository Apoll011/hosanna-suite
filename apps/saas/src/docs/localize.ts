// SPDX-License-Identifier: AGPL-3.0-only
import type { Locale } from "@/i18n";

import type { Localized } from "./types";

export function localize(value: Localized, language: Locale): string {
  return value[language] ?? value.pt;
}
