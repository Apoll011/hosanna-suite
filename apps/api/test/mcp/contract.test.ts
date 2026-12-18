// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DOC_RESOURCES,
  listResources,
  listSkills,
  SKILL_NAMES,
} from "../../src/mcp/lib/docsAccess.js";
import {
  ALL_MCP_TOOL_NAMES,
  MCP_TOOL_GROUPS,
  STUDIO_ONLY_TOOLS,
} from "../../src/mcp/lib/toolCatalog.js";
import { HOSANNA_MCP_VERSION } from "../../src/mcp/version.js";
import { createHosannaMcpServer, MCP_SERVER_INFO } from "../../src/mcp/server.js";
import { MCP_BRAND } from "../../src/mcp/brand.js";
import { summarizeDomainsForUser } from "../../src/mcp/domains/discovery.js";

describe("MCP contract", () => {
  it("publishes stable brand metadata for Hosanna", () => {
    assert.equal(MCP_BRAND.name, "Hosanna");
    assert.match(MCP_BRAND.accentColor, /^#[0-9a-f]{6}$/i);
    assert.ok(MCP_BRAND.principles.length >= 5);
    assert.ok(new URL(MCP_BRAND.website).protocol === "https:");
  });

  it("server version matches package catalog", () => {
    assert.equal(MCP_SERVER_INFO.version, HOSANNA_MCP_VERSION);
    assert.match(HOSANNA_MCP_VERSION, /^\d+\.\d+\.\d+$/);
  });

  it("advertised schema resources are listable and distinct", () => {
    const uris = listResources().map((r) => r.uri);
    for (const schema of [
      "hosanna://schemas/song",
      "hosanna://schemas/service",
      "hosanna://schemas/service-element-types",
    ]) {
      assert.ok(uris.includes(schema), `missing ${schema}`);
    }
    assert.equal(new Set(uris).size, uris.length);
  });

  it("DOC_RESOURCES entries appear in listResources", () => {
    const uris = new Set(listResources().map((r) => r.uri));
    for (const doc of DOC_RESOURCES) {
      assert.ok(uris.has(doc.uri), `DOC_RESOURCES uri missing from list: ${doc.uri}`);
    }
  });

  it("every skill name is listed and exists on disk", () => {
    const skills = listSkills();
    assert.equal(skills.length, SKILL_NAMES.length);
    for (const s of skills) {
      assert.equal(s.exists, true, `skill missing on disk: ${s.name}`);
      assert.ok(s.uri.startsWith("hosanna://skills/"));
    }
  });

  it("domain discovery includes descriptions and stable app ownership", () => {
    const domains = summarizeDomainsForUser(null);
    assert.ok(domains.length > 0);
    for (const domain of domains) {
      assert.ok(domain.description.trim().length > 20, `missing description for ${domain.id}`);
      assert.ok(domain.app, `missing owning app for ${domain.id}`);
      assert.ok(domain.tools.length > 0, `missing tools for ${domain.id}`);
    }
  });

  it("tool catalog has unique names; studio-only tools stay off core MCP", () => {
    assert.equal(
      new Set(ALL_MCP_TOOL_NAMES).size,
      ALL_MCP_TOOL_NAMES.length,
      "duplicate tool names in catalog",
    );
    for (const required of [
      "members_resolve",
      "services_publish",
      "songs_validate_many",
      "services_get_many",
      "library_overview",
    ]) {
      assert.ok(ALL_MCP_TOOL_NAMES.includes(required), `catalog missing ${required}`);
    }
    for (const studio of STUDIO_ONLY_TOOLS) {
      assert.equal(
        ALL_MCP_TOOL_NAMES.includes(studio),
        false,
        `${studio} must not be a core MCP tool`,
      );
    }
    assert.ok(MCP_TOOL_GROUPS.services.includes("services_publish"));
  });

  it("createHosannaMcpServer registers without throw", () => {
    const server = createHosannaMcpServer();
    assert.ok(server);
  });
});
