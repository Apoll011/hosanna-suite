import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_PRINT_OPTIONS,
  resolveOrgPrintSettings,
  resolvePrintOptions,
} from "../src/options";

test("print option layers sanitize values and use the last valid field", () => {
  assert.deepEqual(
    resolvePrintOptions(
      { fontSize: 25, showChords: false, templateFamily: "unknown" },
      { fontSize: 12, customFooter: "Prepared by Hosanna" },
    ),
    {
      ...DEFAULT_PRINT_OPTIONS,
      fontSize: 12,
      showChords: false,
      customFooter: "Prepared by Hosanna",
    },
  );
});

test("organization print defaults omit per-document song inclusion", () => {
  const defaults = resolveOrgPrintSettings({ includeSongs: false, showChords: false });

  assert.equal(defaults.showChords, false);
  assert.equal("includeSongs" in defaults, false);
});
