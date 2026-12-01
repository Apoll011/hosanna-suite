/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getResource,
  getResourceByDomainId,
  listResources,
  registerResource,
} from "../src/resources/registry.ts";
import { serviceElementsOf, serviceResource } from "../src/resources/service.ts";
import { songContentOf, songResource } from "../src/resources/song.ts";
import type { ResourceDefinition, ResourceKind, StagedProposal } from "../src/resources/types.ts";
import { thinHostProfile } from "../src/kernel/capabilities.ts";

const songProposal = (partial: Partial<StagedProposal> = {}): StagedProposal => ({
  kind: "song",
  entityId: "s1",
  payload: { content: "{title: A}" },
  ...partial,
});

const serviceProposal = (
  payload: unknown,
  partial: Partial<StagedProposal> = {},
): StagedProposal => ({
  kind: "service",
  entityId: "svc1",
  payload,
  ...partial,
});

describe("songResource", () => {
  it("owns songs through the configured music app", () => {
    assert.equal(songResource.kind, "song");
    assert.equal(songResource.domainId, "music.song");
    assert.equal(
      songResource.ownerApp(thinHostProfile("auth", { capabilities: [], musicAppId: " band " })),
      "band",
    );
    assert.equal(songResource.ownerApp(thinHostProfile("auth")), "studio");
    assert.equal(songResource.pathFor("s1", "/acme"), "/acme/songs/s1");
    assert.equal(songResource.pathFor(null, "/acme"), "/acme/songs");
  });

  it("extracts proposals from objects and JSON strings", () => {
    assert.deepEqual(
      songResource.extractProposal({
        proposal: { id: "s1", content: "c", title: "T", artist: "A", extra: 1 },
      }),
      {
        entityId: "s1",
        payload: { content: "c", artist: "A" },
        title: "T",
        subtitle: "A",
      },
    );
    assert.deepEqual(songResource.extractProposal('{"proposal":{"content":"c"}}'), {
      entityId: "",
      payload: { content: "c", artist: undefined },
      title: undefined,
      subtitle: undefined,
    });
  });

  it("rejects unusable output", () => {
    assert.equal(songResource.extractProposal(null), null);
    assert.equal(songResource.extractProposal("not json"), null);
    assert.equal(songResource.extractProposal([1, 2]), null);
    assert.equal(songResource.extractProposal({}), null);
    assert.equal(songResource.extractProposal({ proposal: "x" }), null);
    assert.equal(songResource.extractProposal({ proposal: { content: "" } }), null);
    assert.equal(songResource.extractProposal({ proposal: { content: 3 } }), null);
  });

  it("keeps a non-string artist in the payload but not the subtitle", () => {
    const extracted = songResource.extractProposal({ proposal: { content: "c", artist: 5 } });
    assert.deepEqual(extracted?.payload, { content: "c", artist: 5 });
    assert.equal(extracted?.subtitle, undefined);
  });

  it("builds patches, fingerprints and labels", () => {
    assert.deepEqual(songResource.toPatch(songProposal()), { content: "{title: A}" });
    assert.equal(songResource.fingerprint(songProposal()), "{title: A}");
    assert.equal(songResource.label(null, songProposal({ title: "Proposal" })), "Proposal");
    assert.equal(
      songResource.label({ id: "s1", title: "Entity", content: "" }, songProposal()),
      "Entity",
    );
    assert.equal(songResource.label(null, songProposal()), "Untitled");
    assert.equal(songContentOf(songProposal()), "{title: A}");
  });
});

describe("serviceResource", () => {
  it("owns services through the configured planning app", () => {
    assert.equal(serviceResource.kind, "service");
    assert.equal(serviceResource.domainId, "music.service");
    assert.equal(
      serviceResource.ownerApp(
        thinHostProfile("auth", { capabilities: [], planningAppId: "planner" }),
      ),
      "planner",
    );
    assert.equal(serviceResource.ownerApp(thinHostProfile("auth")), "studio");
    assert.equal(serviceResource.pathFor("svc1", "/acme"), "/acme/services/svc1");
    assert.equal(serviceResource.pathFor(null, ""), "/services");
  });

  it("extracts elements and optional metadata", () => {
    assert.deepEqual(
      serviceResource.extractProposal({
        proposal: { id: "svc1", name: "Sunday", notes: "n", elements: [{ id: "e1" }] },
      }),
      {
        entityId: "svc1",
        payload: { elements: [{ id: "e1" }], name: "Sunday", notes: "n" },
        title: "Sunday",
      },
    );
    assert.deepEqual(serviceResource.extractProposal({ proposal: { elements: [] } }), {
      entityId: "",
      payload: { elements: [], name: undefined, notes: undefined },
      title: undefined,
    });
  });

  it("rejects missing or invalid elements", () => {
    assert.equal(serviceResource.extractProposal({}), null);
    assert.equal(serviceResource.extractProposal({ proposal: {} }), null);
    assert.equal(serviceResource.extractProposal({ proposal: { elements: "x" } }), null);
    assert.equal(serviceResource.extractProposal({ proposal: { elements: null } }), null);
    assert.equal(serviceResource.extractProposal("bad"), null);
    assert.equal(serviceResource.extractProposal([]), null);
  });

  it("drops non-string metadata", () => {
    const extracted = serviceResource.extractProposal({
      proposal: { elements: [{ id: "e1" }], name: 7, notes: true },
    });
    assert.deepEqual(extracted?.payload, {
      elements: [{ id: "e1" }],
      name: undefined,
      notes: undefined,
    });
    assert.equal(extracted?.title, undefined);
  });

  it("builds patches, fingerprints and labels", () => {
    const proposal = serviceProposal({
      elements: [{ id: "e1" }],
      name: "Sunday",
      notes: "",
    });
    assert.deepEqual(serviceResource.toPatch(proposal), {
      elements: [{ id: "e1" }],
      name: "Sunday",
      notes: "",
    });
    const nameless = serviceProposal({ elements: [], name: "" });
    assert.deepEqual(serviceResource.toPatch(nameless), { elements: [] });
    assert.equal(serviceResource.fingerprint(proposal), JSON.stringify([{ id: "e1" }]));
    assert.equal(serviceResource.label(null, serviceProposal([], { title: "T" })), "T");
    assert.equal(serviceResource.label({ id: "svc1", name: "Svc", elements: [] }, nameless), "Svc");
    assert.equal(serviceResource.label(undefined, nameless), "Untitled");
    assert.deepEqual(serviceElementsOf(proposal), [{ id: "e1" }]);
  });
});

describe("resource registry", () => {
  it("returns registered resources by kind", () => {
    assert.equal(getResource("song"), songResource);
    assert.equal(getResource("service"), serviceResource);
    assert.throws(() => getResource("podcast" as ResourceKind), /Unknown Logos resource: podcast/);
  });

  it("lists songs before services", () => {
    const kinds = listResources().map((r) => r.kind);
    assert.deepEqual(kinds.slice(0, 2), ["song", "service"]);
  });

  it("looks up domain ids and rejects unknown ones", () => {
    assert.equal(getResourceByDomainId("music.song")?.kind, "song");
    assert.equal(getResourceByDomainId("music.service")?.kind, "service");
    assert.equal(getResourceByDomainId("music.SONG"), undefined);
    assert.equal(getResourceByDomainId(""), undefined);
  });

  it("registers new resource kinds", () => {
    const presenter = {
      kind: "presenter",
      domainId: "presenter.slide",
      ownerApp: () => "presenter",
      pathFor: (id: string | null) => `/slides/${id ?? ""}`,
      extractProposal: () => null,
      toPatch: () => ({}),
      fingerprint: () => "fp",
      label: () => "Slide",
    } as unknown as ResourceDefinition;
    registerResource(presenter);
    assert.equal(getResource("presenter" as ResourceKind), presenter);
    assert.equal(getResourceByDomainId("presenter.slide"), presenter);
    assert.ok(listResources().some((r) => (r.kind as string) === "presenter"));
  });
});
