// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BASELINE_ROLE,
  OWNER_ROLE,
  roles,
} from "../src/authorization/roles.js";
import { CURRENT_DPA_VERSION, CURRENT_TERMS_VERSION } from "../src/legal/terms.js";
import { pluginLocaleOverrides } from "../src/i18n/plugin-locale-overrides.js";

describe("authorization role registry contract", () => {
  it("keeps baseline and owner roles registered as exclusive stable ids", () => {
    assert.equal(BASELINE_ROLE, "org.member");
    assert.equal(OWNER_ROLE, "owner");
    assert.ok(Object.hasOwn(roles, BASELINE_ROLE));
    assert.ok(Object.hasOwn(roles, OWNER_ROLE));
    assert.equal(roles[BASELINE_ROLE], roles["org.member"]);
    assert.equal(roles[OWNER_ROLE], roles.owner);
    assert.equal(roles.admin, roles["org.admin"]);
  });

  it("keeps every registered role object with an authorization method", () => {
    const ids = Object.keys(roles);
    assert.equal(ids.length, 17);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) {
      const role = roles[id as keyof typeof roles];
      assert.equal(typeof role.authorize, "function", id);
    }
  });
});

describe("legal version identifiers", () => {
  it("uses stable, parseable terms and DPA versions", () => {
    assert.match(CURRENT_TERMS_VERSION, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Number.isFinite(Date.parse(`${CURRENT_TERMS_VERSION}T00:00:00Z`)));
    assert.match(CURRENT_DPA_VERSION, /^\d+\.\d+$/);
  });
});

describe("authentication plugin locale overrides", () => {
  it("keeps the same non-empty error code set in each supported language", () => {
    const locales = Object.entries(pluginLocaleOverrides);
    const baseline = Object.keys(locales[0]?.[1] ?? {}).sort();
    assert.ok(baseline.length >= 30);
    for (const [language, messages] of locales) {
      assert.deepEqual(Object.keys(messages).sort(), baseline, language);
      for (const [key, message] of Object.entries(messages)) {
        assert.ok(message.trim().length > 0, `${language}.${key}`);
        assert.equal(message.includes("undefined"), false, `${language}.${key}`);
      }
    }
  });
});
