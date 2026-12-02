// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_ACCENT_COLOR,
  DEFAULT_GENERAL,
  PRESET_COLORS,
  orgInitials,
  readOrgAppearance,
  readOrgGeneral,
  roleDescription,
  roleGroupLabel,
  roleLabel,
} from "../lib/organization/ui.js";

describe("organization labels and initials", () => {
  it("builds initials for blank, single-word, and long organization names", () => {
    assert.equal(orgInitials(undefined), "·");
    assert.equal(orgInitials("  "), "·");
    assert.equal(orgInitials("Grace"), "G");
    assert.equal(orgInitials("  Grace   Church "), "GC");
    assert.equal(orgInitials("First Second Third"), "FS");
  });

  it("localizes known, legacy, mixed, and unknown roles", () => {
    const keys: string[] = [];
    const translate = (key: string) => {
      keys.push(key);
      return `t:${key}`;
    };
    assert.equal(
      roleDescription("music.editor", translate),
      "t:settings.roleDescriptions.musicEditor",
    );
    assert.equal(
      roleDescription("MUSIC.EDITOR", translate),
      "t:settings.roleDescriptions.musicEditor",
    );
    assert.equal(roleDescription("new.role", translate), "");
    assert.equal(
      roleLabel("owner, team_leader,unknown, music.editor", translate),
      "t:settings.roles.owner + t:settings.roles.teamLeader + unknown + t:settings.roles.musicEditor",
    );
    assert.equal(roleLabel(" , ", translate), "t:settings.roles.orgMember");
    assert.equal(roleGroupLabel("teams", translate), "t:settings.roleGroups.teams");
    assert.equal(roleGroupLabel("unknown", translate), "t:settings.roleGroups.general");
    assert.ok(keys.length > 0);
  });
});

describe("organization settings normalization", () => {
  it("uses defaults for absent and malformed appearance metadata", () => {
    assert.deepEqual(readOrgAppearance({}), {
      accentColor: DEFAULT_ACCENT_COLOR,
      showBranding: true,
    });
    assert.deepEqual(
      readOrgAppearance({
        settings: {
          appearance: { accentColor: "", showBranding: false },
        },
      }),
      { accentColor: DEFAULT_ACCENT_COLOR, showBranding: false },
    );
    assert.deepEqual(
      readOrgAppearance({
        settings: { appearance: { accentColor: "#123456", showBranding: "false" } },
      }),
      { accentColor: "#123456", showBranding: true },
    );
  });

  it("uses defaults for missing general preferences and preserves typed values", () => {
    assert.deepEqual(readOrgGeneral({}), DEFAULT_GENERAL);
    assert.deepEqual(
      readOrgGeneral({
        settings: {
          general: { locale: "en-US", timezone: "UTC", weekStartsOn: 0 },
        },
      }),
      { locale: "en-US", timezone: "UTC", weekStartsOn: 0 },
    );
    assert.deepEqual(
      readOrgGeneral({ settings: { general: { locale: 1, timezone: null, weekStartsOn: "1" } } }),
      DEFAULT_GENERAL,
    );
  });

  it("keeps preset appearance colors unique and starts with the default accent", () => {
    assert.equal(PRESET_COLORS[0]?.hex, DEFAULT_ACCENT_COLOR);
    assert.equal(new Set(PRESET_COLORS.map(({ hex }) => hex)).size, PRESET_COLORS.length);
  });
});
