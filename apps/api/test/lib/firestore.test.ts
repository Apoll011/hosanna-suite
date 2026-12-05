// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { after, afterEach, before, describe, it } from "node:test";
import { env } from "../../src/config/env.js";
import {
  ANNOTATION_INLINE_MAX_BYTES,
  getAnnotationDoc,
  publishAnnotation,
  publishNotesSignal,
  resolveAnnotationBytes,
  type AnnotationFirebaseDoc,
} from "../../src/lib/firestore.js";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

type FetchInit = { method?: string; body?: string; headers?: Record<string, string> };
type Call = { url: string; init: FetchInit };
let calls: Call[] = [];
let firestoreResponses: Array<{ ok: boolean; status: number; body?: unknown; text?: string }> = [];
let tokenResponse: { ok: boolean; status: number } | Error = { ok: true, status: 200 };
const realFetch = globalThis.fetch;
const saved = {
  projectId: env.fcmProjectId,
  clientEmail: env.fcmClientEmail,
  privateKey: env.fcmPrivateKey,
};

function reply(result: { ok: boolean; status: number; body?: unknown; text?: string }) {
  return {
    ok: result.ok,
    status: result.status,
    json: async () => result.body,
    text: async () => result.text ?? "",
  };
}

before(() => {
  globalThis.fetch = (async (input: string | URL | Request, init: FetchInit = {}) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.includes("oauth2.googleapis.com")) {
      if (tokenResponse instanceof Error) throw tokenResponse;
      return reply({
        ...tokenResponse,
        body: { access_token: "access-token", expires_in: 3600 },
      }) as never;
    }
    const next = firestoreResponses.shift() ?? { ok: true, status: 200, body: {} };
    return reply(next) as never;
  }) as typeof fetch;
});

after(() => {
  globalThis.fetch = realFetch;
  env.fcmProjectId = saved.projectId;
  env.fcmClientEmail = saved.clientEmail;
  env.fcmPrivateKey = saved.privateKey;
});

afterEach(() => {
  calls = [];
  firestoreResponses = [];
  tokenResponse = { ok: true, status: 200 };
  env.fcmProjectId = "test-project";
  env.fcmClientEmail = "service@test.iam.gserviceaccount.com";
  env.fcmPrivateKey = privateKey;
});

function configure(enabled: boolean) {
  env.fcmProjectId = enabled ? "test-project" : undefined;
  env.fcmClientEmail = enabled ? "service@test.iam.gserviceaccount.com" : undefined;
  env.fcmPrivateKey = enabled ? privateKey : undefined;
}

describe("publishNotesSignal", () => {
  it("does nothing when Firebase is not configured", async () => {
    configure(false);
    await publishNotesSignal({
      serviceId: "svc",
      noteId: "note",
      action: "create",
      authorId: "u1",
      private: false,
    });
    assert.equal(calls.length, 0);
  });

  it("patches the notes signal document with a token", async () => {
    const payload = {
      serviceId: "svc/one",
      noteId: "note",
      action: "update" as const,
      authorId: "u1",
      private: true,
    };
    const originalError = console.error;
    const logged: unknown[] = [];
    console.error = (...args: unknown[]) => logged.push(args);
    try {
      tokenResponse = new Error("network down");
      await publishNotesSignal(payload);
      assert.equal(logged.length, 1);

      tokenResponse = { ok: true, status: 200 };
      await publishNotesSignal(payload);
      assert.equal(calls.length, 3);
      assert.match(calls[0]!.url, /oauth2\.googleapis\.com/);
      assert.match(
        String(calls[0]!.init.body),
        /grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer/,
      );
      const patch = calls[2]!;
      assert.match(
        patch.url,
        /projects\/test-project\/databases\/\(default\)\/documents\/services\/svc%2Fone\/realtime\/notes/,
      );
      assert.equal(patch.init.method, "PATCH");
      assert.equal(patch.init.headers!.Authorization, "Bearer access-token");
      const body = JSON.parse(String(patch.init.body)) as {
        fields: Record<string, { stringValue?: string; booleanValue?: boolean }>;
      };
      assert.equal(body.fields.noteId!.stringValue, "note");
      assert.equal(body.fields.private!.booleanValue, true);

      firestoreResponses = [{ ok: false, status: 500, text: "boom" }];
      await publishNotesSignal({ ...payload, action: "delete" });
    } finally {
      console.error = originalError;
    }
    assert.equal(logged.length, 2);
  });
});

describe("getAnnotationDoc", () => {
  it("returns null when Firebase is not configured", async () => {
    configure(false);
    assert.equal(await getAnnotationDoc("svc", "song"), null);
    assert.equal(calls.length, 0);
  });

  it("returns null for missing documents", async () => {
    firestoreResponses = [{ ok: false, status: 404 }];
    assert.equal(await getAnnotationDoc("svc", "song"), null);
  });

  it("returns null for failing requests and logs", async () => {
    firestoreResponses = [{ ok: false, status: 503, text: "unavailable" }];
    const originalError = console.error;
    const logged: unknown[] = [];
    console.error = (...args: unknown[]) => logged.push(args);
    try {
      assert.equal(await getAnnotationDoc("svc", "song"), null);
    } finally {
      console.error = originalError;
    }
    assert.equal(logged.length, 1);
  });

  it("parses inline and metadata-only documents", async () => {
    firestoreResponses = [
      {
        ok: true,
        status: 200,
        body: {
          fields: {
            orgId: { stringValue: "org" },
            serviceId: { stringValue: "svc" },
            songId: { stringValue: "song" },
            updatedAt: { timestampValue: "2026-01-01T00:00:00.000Z" },
            updatedById: { stringValue: "u1" },
            revision: { integerValue: "4" },
            canvasDataBase64: { stringValue: " aGVsbG8= " },
          },
        },
      },
      {
        ok: true,
        status: 200,
        body: {
          fields: {
            updatedAt: { stringValue: "2026-01-02T00:00:00.000Z" },
            revision: { integerValue: "2" },
            canvasDataBase64: { stringValue: "   " },
          },
        },
      },
    ];

    const inline = await getAnnotationDoc("svc", "song");
    assert.equal(inline?.orgId, "org");
    assert.equal(inline?.serviceId, "svc");
    assert.equal(inline?.songId, "song");
    assert.equal(inline?.revision, 4);
    assert.equal(inline?.payloadLocation, "firestore");
    assert.equal(inline?.canvasDataBase64, " aGVsbG8= ");
    assert.match(calls[0]!.url, /services\/svc\/annotations\/song$/);

    const metadata = await getAnnotationDoc("svc", "song");
    assert.equal(metadata?.orgId, "");
    assert.equal(metadata?.serviceId, "svc");
    assert.equal(metadata?.songId, "song");
    assert.equal(metadata?.updatedById, "");
    assert.equal(metadata?.revision, 2);
    assert.equal(metadata?.payloadLocation, "api");
    assert.equal(metadata?.canvasDataBase64, undefined);
  });

  it("returns null for empty documents or documents without a timestamp", async () => {
    firestoreResponses = [
      { ok: true, status: 200, body: {} },
      { ok: true, status: 200, body: { fields: { orgId: { stringValue: "org" } } } },
    ];
    assert.equal(await getAnnotationDoc("svc", "song"), null);
    assert.equal(await getAnnotationDoc("svc", "song"), null);
  });

  it("returns null when the request throws", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    const originalError = console.error;
    console.error = () => {};
    try {
      assert.equal(await getAnnotationDoc("svc", "song"), null);
    } finally {
      globalThis.fetch = originalFetch;
      console.error = originalError;
    }
  });
});

describe("resolveAnnotationBytes", () => {
  it("decodes inline payloads and ignores API-hosted ones", async () => {
    const inline = {
      payloadLocation: "firestore",
      canvasDataBase64: Buffer.from("hello").toString("base64"),
    } as AnnotationFirebaseDoc;
    assert.equal((await resolveAnnotationBytes(inline))?.toString(), "hello");
    assert.equal(
      await resolveAnnotationBytes({ payloadLocation: "api" } as AnnotationFirebaseDoc),
      null,
    );
    assert.equal(
      await resolveAnnotationBytes({ payloadLocation: "firestore" } as AnnotationFirebaseDoc),
      null,
    );
  });
});

describe("publishAnnotation", () => {
  it("returns false when Firebase is not configured", async () => {
    configure(false);
    assert.equal(
      await publishAnnotation({
        orgId: "org",
        serviceId: "svc",
        songId: "song",
        canvasData: Buffer.from("x"),
        updatedById: "u1",
        updatedAt: "2026-01-01",
        revision: 1,
      }),
      false,
    );
    assert.equal(calls.length, 0);
  });

  it("inlines small canvases and includes the payload in the mask", async () => {
    firestoreResponses = [{ ok: true, status: 200, body: {} }];
    const ok = await publishAnnotation({
      orgId: "org",
      serviceId: "svc",
      songId: "song",
      canvasData: Buffer.from("hello"),
      updatedById: "u1",
      updatedAt: "2026-01-01T00:00:00.000Z",
      revision: 3,
    });
    assert.equal(ok, true);
    const patch = calls[0]!;
    assert.match(patch.url, /services\/svc\/annotations\/song/);
    assert.match(patch.url, /updateMask\.fieldPaths=canvasDataBase64/);
    assert.match(patch.url, /updateMask\.fieldPaths=storagePath/);
    const body = JSON.parse(String(patch.init.body)) as {
      fields: Record<string, { stringValue?: string }>;
    };
    assert.equal(body.fields.payloadLocation!.stringValue, "firestore");
    assert.equal(
      body.fields.canvasDataBase64!.stringValue,
      Buffer.from("hello").toString("base64"),
    );
  });

  it("stores metadata only for oversized canvases", async () => {
    firestoreResponses = [{ ok: true, status: 200, body: {} }];
    const large = Buffer.alloc(ANNOTATION_INLINE_MAX_BYTES + 1, 1);
    const originalInfo = console.info;
    console.info = () => {};
    try {
      assert.equal(
        await publishAnnotation({
          orgId: "org",
          serviceId: "svc",
          songId: "song",
          canvasData: large,
          updatedById: "u1",
          updatedAt: "2026-01-01T00:00:00.000Z",
          revision: 2,
        }),
        true,
      );
    } finally {
      console.info = originalInfo;
    }
    const patch = calls[0]!;
    assert.match(patch.url, /updateMask\.fieldPaths=canvasDataBase64/);
    const body = JSON.parse(String(patch.init.body)) as {
      fields: Record<string, { stringValue?: string }>;
    };
    assert.equal(body.fields.payloadLocation!.stringValue, "api");
    assert.equal(body.fields.canvasDataBase64, undefined);
  });

  it("returns false on HTTP failure and network errors", async () => {
    firestoreResponses = [{ ok: false, status: 500, text: "nope" }];
    const originalError = console.error;
    console.error = () => {};
    try {
      assert.equal(
        await publishAnnotation({
          orgId: "org",
          serviceId: "svc",
          songId: "song",
          canvasData: Buffer.from("x"),
          updatedById: "u1",
          updatedAt: "2026-01-01",
          revision: 1,
        }),
        false,
      );

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async () => {
        throw new Error("offline");
      }) as typeof fetch;
      try {
        assert.equal(
          await publishAnnotation({
            orgId: "org",
            serviceId: "svc",
            songId: "song",
            canvasData: Buffer.from("x"),
            updatedById: "u1",
            updatedAt: "2026-01-01",
            revision: 1,
          }),
          false,
        );
      } finally {
        globalThis.fetch = originalFetch;
      }
    } finally {
      console.error = originalError;
    }
  });
});
