// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";

import { en } from "@/i18n/en";
import { es } from "@/i18n/es";
import { pt } from "@/i18n/pt";

function strings(v: unknown, path = ""): [string, string][] {
  if (typeof v === "string") return [[path, v]];
  if (Array.isArray(v)) return v.flatMap((x, i) => strings(x, `${path}[${i}]`));
  if (v && typeof v === "object")
    return Object.entries(v).flatMap(([k, x]) => strings(x, `${path}.${k}`));
  return [];
}

describe("dictionaries", () => {
  it("never use the em dash in website copy", () => {
    for (const d of [en, pt, es]) {
      expect(
        strings(d)
          .filter(([, s]) => s.includes("\u2014"))
          .map(([p]) => p),
      ).toEqual([]);
    }
  });
});
