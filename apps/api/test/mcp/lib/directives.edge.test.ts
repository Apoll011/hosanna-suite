// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { AuthInfo, McpServer } from "@modelcontextprotocol/server";
import {
  getChordProCapabilities,
  explainChordProDirective,
} from "../../../src/mcp/lib/capabilities.js";
import { keyCanonicalWarning } from "../../../src/mcp/lib/keyCanonical.js";
import {
  getCompletedPublish,
  getPublishProgress,
  setCompletedPublish,
  setPublishProgress,
} from "../../../src/mcp/lib/publishProgress.js";
import {
  studioNavigateDirective,
  studioPrintDirective,
  STUDIO_NAVIGATE_KINDS,
  STUDIO_PRINT_KINDS,
} from "../../../src/mcp/lib/studioActions.js";
import {
  allPackPermissions,
  allPackToolGates,
  allPackToolNames,
  clearDomainPacks,
  getDomainPack,
  listDomainPacks,
  packForTool,
  registerAllDomainPacks,
  registerDomainPack,
  toolGateByName,
} from "../../../src/mcp/domains/registry.js";
import type { DomainPack } from "../../../src/mcp/domains/types.js";
import { registerServicePrompts } from "../../../src/mcp/prompts/services.js";
import { registerSongPrompts } from "../../../src/mcp/prompts/songs.js";
import { registerSystemPrompts } from "../../../src/mcp/prompts/system.js";

afterEach(() => clearDomainPacks());

describe("ChordPro capability manifest", () => {
  it("exposes directives and features with a stable version", () => {
    const manifest = getChordProCapabilities();
    assert.equal(manifest.version, "1.7.0");
    assert.ok(manifest.directives.length > 40);
    assert.ok(manifest.features.length >= 10);
    assert.ok(manifest.features.some((f) => f.support === "not_implemented"));
  });

  it("looks up directives by name, alias, and case", () => {
    assert.equal(explainChordProDirective("title")?.name, "title");
    assert.equal(explainChordProDirective("t")?.name, "title");
    assert.equal(explainChordProDirective("  SOV ")?.name, "start_of_verse");
    assert.equal(explainChordProDirective("comment")?.name, "comment");
    assert.equal(explainChordProDirective("c")?.name, "comment");
    assert.equal(explainChordProDirective("nope"), undefined);
  });
});

describe("keyCanonicalWarning", () => {
  it("accepts every canonical major and minor key", () => {
    for (const key of [
      "C",
      "C#",
      "Db",
      "D",
      "Eb",
      "E",
      "F",
      "F#",
      "Gb",
      "G",
      "Ab",
      "A",
      "Bb",
      "B",
    ]) {
      assert.equal(keyCanonicalWarning(key), null, key);
      assert.equal(keyCanonicalWarning(`${key}m`), null, `${key}m`);
    }
    assert.equal(keyCanonicalWarning(" am "), null);
  });

  it("ignores missing and empty keys", () => {
    assert.equal(keyCanonicalWarning(null), null);
    assert.equal(keyCanonicalWarning(undefined), null);
    assert.equal(keyCanonicalWarning(""), null);
    assert.equal(keyCanonicalWarning("   "), null);
  });

  it("suggests a canonical spelling for enharmonic and decorated keys", () => {
    for (const [input, suggestion] of [
      ["A#", "Bb"],
      ["D#", "Eb"],
      ["G#", "Ab"],
      ["C##", "Db"],
      ["A#m", "Bbm"],
      ["G#m", "Abm"],
      ["F##m", "Gb"],
      ["G major", "G"],
      ["Bb-C", "Bb"],
    ] as const) {
      const warning = keyCanonicalWarning(input);
      assert.ok(warning, input);
      assert.equal(warning.code, "key_not_canonical");
      assert.equal(warning.key, input);
      assert.equal(warning.suggestion, suggestion, input);
      assert.match(warning.message, /not canonical/);
      assert.match(warning.message, new RegExp(suggestion));
    }
  });

  it("explains keys without a single canonical pitch class", () => {
    const warning = keyCanonicalWarning("H");
    assert.ok(warning);
    assert.equal(warning.suggestion, null);
    assert.match(warning.message, /not a single canonical pitch class/);

    const unknownRoot = keyCanonicalWarning("X");
    assert.ok(unknownRoot);
    assert.equal(unknownRoot.suggestion, null);
  });
});

describe("Studio directives", () => {
  it("builds a navigate directive with defaults", () => {
    assert.deepEqual(studioNavigateDirective({ kind: "song", id: "s1" }), {
      studioNavigate: true,
      kind: "song",
      id: "s1",
      route: undefined,
      reason: "navigate",
      note: "Studio will navigate the open tab. Not used on MCP hosts.",
    });
    assert.equal(studioNavigateDirective({ kind: "route" }).id, null);
    assert.equal(
      studioNavigateDirective({ kind: "settings", route: "/settings", reason: "open" }).reason,
      "open",
    );
    assert.ok(STUDIO_NAVIGATE_KINDS.includes("teams"));
  });

  it("builds a print directive with defaults", () => {
    assert.deepEqual(studioPrintDirective({ kind: "song", ids: ["a", "b"] }), {
      studioPrint: true,
      kind: "song",
      ids: ["a", "b"],
      title: undefined,
      options: {},
      reason: "print",
      note: "Studio will open the print/PDF modal. Not used on MCP hosts.",
    });
    assert.deepEqual(
      studioPrintDirective({ kind: "event", ids: ["e"], options: { a: 1 } }).options,
      {
        a: 1,
      },
    );
    assert.ok(STUDIO_PRINT_KINDS.includes("event"));
  });
});

describe("publish progress cache", () => {
  it("round-trips progress and completes a publish request", async () => {
    assert.equal(await getPublishProgress("org-1", "missing"), undefined);

    await setPublishProgress("org-1", "req-1", {
      phase: "service_saved",
      serviceId: "svc-1",
      serviceUpdatedAt: "2026-01-01T00:00:00.000Z",
    });
    const progress = await getPublishProgress("org-1", "req-1");
    assert.equal(progress?.phase, "service_saved");
    assert.equal(progress?.serviceId, "svc-1");
    assert.equal(typeof progress?.at, "number");

    await setCompletedPublish("org-1", "req-1", { ok: true });
    assert.deepEqual(await getCompletedPublish("org-1", "req-1"), { ok: true });
    assert.equal(await getPublishProgress("org-1", "req-1"), undefined);
  });
});

describe("MCP domain registry", () => {
  function pack(id: string, toolName: string): DomainPack {
    return {
      id,
      label: id,
      description: id,
      permissions: ["song.access"],
      tools: [
        {
          name: toolName,
          title: toolName,
          description: toolName,
          permission: "song.access",
          inputSchema: {},
        },
      ],
    } as unknown as DomainPack;
  }

  it("registers, lists, and looks up packs and tools", () => {
    const songPack = pack("songs", "songs_list");
    const servicePack = pack("services", "services_list");
    registerDomainPack(songPack);
    registerDomainPack(servicePack);

    assert.deepEqual(listDomainPacks(), [songPack, servicePack]);
    assert.equal(getDomainPack("songs"), songPack);
    assert.equal(getDomainPack("missing"), undefined);
    assert.deepEqual(allPackToolNames(), ["songs_list", "services_list"]);
    assert.deepEqual(allPackToolGates(), [...songPack.tools, ...servicePack.tools]);
    assert.equal(toolGateByName("services_list"), servicePack.tools[0]);
    assert.equal(toolGateByName("missing"), undefined);
    assert.equal(packForTool("songs_list"), songPack);
    assert.equal(packForTool("missing"), undefined);
    assert.deepEqual(allPackPermissions(), ["song.access"]);
  });

  it("rejects duplicate pack ids and clears state for reloads", () => {
    registerDomainPack(pack("songs", "songs_list"));
    assert.throws(() => registerDomainPack(pack("songs", "songs_other")), /already registered/);
    clearDomainPacks();
    assert.deepEqual(listDomainPacks(), []);
    assert.deepEqual(allPackToolNames(), []);
    assert.deepEqual(allPackPermissions(), []);
  });

  it("runs every pack register hook", () => {
    const calls: string[] = [];
    const withRegister = pack("a", "a_tool");
    withRegister.register = (_server: McpServer, authInfo?: AuthInfo) => {
      calls.push(`a:${authInfo ? "auth" : "anon"}`);
    };
    const withoutRegister = pack("b", "b_tool");
    registerDomainPack(withRegister);
    registerDomainPack(withoutRegister);

    registerAllDomainPacks({} as McpServer, {} as AuthInfo);
    assert.deepEqual(calls, ["a:auth"]);
  });
});

type CapturedPrompt = {
  name: string;
  handler: (args: Record<string, string | undefined>) => unknown;
};

function fakeServer(captured: CapturedPrompt[]): McpServer {
  return {
    registerPrompt(
      name: string,
      _config: unknown,
      handler: (args: Record<string, string | undefined>) => unknown,
    ) {
      captured.push({ name, handler });
    },
  } as unknown as McpServer;
}

function promptText(result: unknown): string {
  const messages = (result as { messages: Array<{ content: { text: string } }> }).messages;
  return messages.map((m) => m.content.text).join("\n");
}

describe("MCP prompts", () => {
  it("registers the system prompt and selects skills per job", () => {
    const captured: CapturedPrompt[] = [];
    registerSystemPrompts(fakeServer(captured));
    assert.equal(captured.length, 1);
    const system = captured[0]!;
    assert.equal(system.name, "hosanna_system");

    const general = promptText(system.handler({}));
    assert.match(general, /Job: general/);
    assert.match(general, /hosanna-safe-data/);
    assert.match(general, /hosanna:\/\/skills\/chordpro-create/);
    assert.match(general, /hosanna:\/\/skills\/services-create-edit/);

    const cases: Array<[string, string]> = [
      ["create_song", "chordpro-create"],
      ["edit_song", "songs-edit-fix"],
      ["fix_song", "songs-edit-fix"],
      ["review_song", "songs-validate-review"],
      ["transpose_arrange", "songs-transpose-arrange"],
      ["explain_chordpro", "chordpro-directives-variants"],
      ["create_service", "services-create-edit"],
      ["edit_service", "services-create-edit"],
      ["plan_service", "services-plan-complete"],
    ];
    for (const [job, skill] of cases) {
      const text = promptText(system.handler({ job }));
      assert.match(text, new RegExp(`Job: ${job}`), job);
      assert.match(text, new RegExp(skill), job);
    }
  });

  it("registers song prompts with title, artist, and instructions", () => {
    const captured: CapturedPrompt[] = [];
    registerSongPrompts(fakeServer(captured));
    assert.ok(captured.length >= 2);
    const create = captured.find((p) => p.name === "songs_create");
    assert.ok(create);
    const text = promptText(
      create.handler({ title: "Amazing Grace", artist: "John Newton", instructions: "Slow" }),
    );
    assert.match(text, /Amazing Grace/);
    assert.match(text, /John Newton/);
    assert.match(text, /Slow/);
    assert.match(text, /Never fabricate lyrics/);
  });

  it("registers service prompts with the hard rules", () => {
    const captured: CapturedPrompt[] = [];
    registerServicePrompts(fakeServer(captured));
    const create = captured.find((p) => p.name === "services_create");
    assert.ok(create);
    const text = promptText(create.handler({ name: "Sunday", date: "2026-03-01" }));
    assert.match(text, /Sunday/);
    assert.match(text, /2026-03-01/);
    assert.match(text, /Use only songs that exist/);
  });
});
