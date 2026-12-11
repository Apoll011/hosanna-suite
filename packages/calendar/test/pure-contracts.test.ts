// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cn } from "../src/lib/cn.js";
import { COLOR_MAP, ICON_MAP, getAvatarGradient, getInitials } from "../src/utils/icon-map.js";

describe("calendar responsibility icon and color maps", () => {
  it("maps each supported icon key to a component and each color to all tokens", () => {
    assert.deepEqual(Object.keys(ICON_MAP).sort(), [
      "book",
      "camera",
      "custom",
      "heart",
      "light",
      "mic",
      "monitor",
      "music",
      "users",
      "volume",
    ]);
    for (const [key, icon] of Object.entries(ICON_MAP)) {
      assert.equal(typeof icon, "object", key);
    }
    assert.deepEqual(Object.keys(COLOR_MAP).sort(), [
      "amber",
      "cyan",
      "emerald",
      "indigo",
      "rose",
      "sky",
      "slate",
      "violet",
    ]);
    for (const color of Object.values(COLOR_MAP)) {
      assert.match(color.bg, /^bg-/);
      assert.match(color.text, /^text-/);
      assert.match(color.ring, /^ring-/);
    }
  });

  it("creates stable avatar gradients and initials for blank, single, and compound names", () => {
    assert.equal(getAvatarGradient(""), "from-blue-600 to-indigo-600");
    assert.equal(getAvatarGradient("Rebeca Lima"), getAvatarGradient("Rebeca Lima"));
    assert.notEqual(getAvatarGradient("Rebeca Lima"), getAvatarGradient("Samuel Costa"));
    assert.equal(getInitials(""), "?");
    assert.equal(getInitials("   "), "?");
    assert.equal(getInitials("hosanna"), "HO");
    assert.equal(getInitials("  Maria   da Silva "), "MS");
    assert.equal(getInitials("🎵"), "🎵");
  });
});

describe("calendar class merging", () => {
  it("merges conflicting Tailwind utilities and preserves variants", () => {
    assert.equal(cn("p-2", "p-4"), "p-4");
    assert.equal(cn("text-sm", { "text-lg": true, hidden: false }), "text-lg");
    assert.equal(cn("hover:bg-red-500", "hover:bg-blue-500"), "hover:bg-blue-500");
    assert.equal(cn(["flex", ["items-center", null]], undefined), "flex items-center");
  });
});
