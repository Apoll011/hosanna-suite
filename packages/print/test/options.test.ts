import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_PRINT_OPTIONS,
  mergeOrgPrintSettingsMetadata,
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

test("merging organization print defaults preserves surrounding metadata and unknown fields", () => {
  const metadata = {
    description: "Sunday services",
    settings: {
      general: { locale: "pt-PT" },
      print: { legacyFooter: "Keep this", showChords: false },
      custom: { enabled: true },
    },
    customMetadata: "Keep this too",
  };
  const merged = mergeOrgPrintSettingsMetadata(metadata, {
    ...DEFAULT_PRINT_OPTIONS,
    showChords: true,
  });
  const mergedSettings = merged.settings as Record<string, unknown>;
  const mergedPrint = mergedSettings.print as Record<string, unknown>;

  assert.equal(merged.description, metadata.description);
  assert.equal(merged.customMetadata, metadata.customMetadata);
  assert.deepEqual(mergedSettings.general, metadata.settings.general);
  assert.deepEqual(mergedSettings.custom, metadata.settings.custom);
  assert.equal(mergedPrint.legacyFooter, "Keep this");
  assert.equal(mergedPrint.showChords, true);
  assert.equal("includeSongs" in mergedPrint, false);
});
