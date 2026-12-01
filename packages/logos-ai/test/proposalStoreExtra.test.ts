/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { aiProposals, proposalFingerprint } from "../src/proposals/store.ts";

beforeEach(() => aiProposals.resolveAll());

describe("proposal capacity", () => {
  it("keeps the newest 50 proposals", () => {
    for (let i = 0; i < 55; i++) {
      aiProposals.stageSong({ songId: `s${i}`, content: `v${i}` });
    }
    const all = aiProposals.getAll();
    assert.equal(all.length, 50);
    assert.equal(all[0].key, "song:s54");
    assert.equal(all[49].key, "song:s5");
    assert.equal(
      all.some((p) => p.key === "song:s4"),
      false,
    );
  });

  it("replaces an existing proposal without growing the list", () => {
    aiProposals.stageSong({ songId: "a", content: "one" });
    aiProposals.stageSong({ songId: "b", content: "two" });
    aiProposals.stageSong({ songId: "a", content: "three" });
    assert.deepEqual(
      aiProposals.getAll().map((p) => p.key),
      ["song:a", "song:b"],
    );
  });
});

describe("selective resolution", () => {
  it("resolves only the requested keys", () => {
    aiProposals.stageSong({ songId: "a", content: "A" });
    aiProposals.stageSong({ songId: "b", content: "B" });
    aiProposals.stageSong({ songId: "c", content: "C" });

    aiProposals.resolveAll(["song:a", "song:c"], "accepted");
    assert.deepEqual(
      aiProposals.getAll().map((p) => p.key),
      ["song:b"],
    );
    assert.equal(aiProposals.statusOf("song:a", "A"), "accepted");
    assert.equal(aiProposals.statusOf("song:c", "C"), "accepted");
    assert.equal(aiProposals.statusOf("song:b", "B"), "pending");
  });

  it("notifies even when no keys match", () => {
    aiProposals.stageSong({ songId: "a", content: "A" });
    let calls = 0;
    const off = aiProposals.subscribe(() => calls++);
    aiProposals.resolveAll(["missing"]);
    assert.equal(calls, 1);
    assert.equal(aiProposals.getAll().length, 1);
    off();
  });

  it("resolving a missing key is silent", () => {
    let calls = 0;
    const off = aiProposals.subscribe(() => calls++);
    aiProposals.resolve("song:missing");
    assert.equal(calls, 0);
    off();
  });
});

describe("service proposal status", () => {
  const elements = [{ id: "e1", type: "song", title: "A" }];

  it("compares element payloads by JSON shape", () => {
    aiProposals.stageService({ serviceId: "svc", elements });
    assert.equal(aiProposals.statusOf("service:svc", JSON.stringify(elements)), "pending");
    assert.equal(
      aiProposals.statusOf("service:svc", JSON.stringify([{ id: "e1", type: "song" }])),
      "stale",
    );
    assert.equal(
      aiProposals.statusOf(
        "service:svc",
        JSON.stringify([...elements, { id: "e2", type: "header" }]),
      ),
      "stale",
    );
  });

  it("keeps accepted and declined service outcomes", () => {
    aiProposals.stageService({ serviceId: "accept", elements });
    aiProposals.resolve("service:accept", "accepted");
    assert.equal(aiProposals.statusOf("service:accept", JSON.stringify(elements)), "accepted");

    aiProposals.stageService({ serviceId: "decline", elements });
    aiProposals.resolve("service:decline");
    assert.equal(aiProposals.statusOf("service:decline", JSON.stringify(elements)), "declined");
  });
});

describe("proposalFingerprint", () => {
  it("is deterministic and content sensitive", () => {
    assert.equal(proposalFingerprint("song:a", "x"), proposalFingerprint("song:a", "x"));
    assert.notEqual(proposalFingerprint("song:a", "x"), proposalFingerprint("song:a", "y"));
    assert.notEqual(proposalFingerprint("song:a", "x"), proposalFingerprint("song:b", "x"));
    assert.match(proposalFingerprint("song:a", "x"), /^song:a@/);
  });

  it("handles unicode and long content", () => {
    assert.equal(proposalFingerprint("song:a", "olá 🎵"), proposalFingerprint("song:a", "olá 🎵"));
    const fingerprint = proposalFingerprint("song:a", "é".repeat(10_000));
    assert.match(fingerprint, /^song:a@[a-z0-9]+$/);
  });
});

describe("subscribers", () => {
  it("stop receiving updates after unsubscribe, twice is safe", () => {
    let first = 0;
    let second = 0;
    const offFirst = aiProposals.subscribe(() => first++);
    const offSecond = aiProposals.subscribe(() => second++);

    aiProposals.stageSong({ songId: "a", content: "A" });
    offFirst();
    offFirst();
    aiProposals.stageSong({ songId: "b", content: "B" });
    offSecond();
    aiProposals.stageSong({ songId: "c", content: "C" });

    assert.equal(first, 1);
    assert.equal(second, 2);
  });
});
