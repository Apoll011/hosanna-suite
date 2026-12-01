// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { beforeEach, describe, it } from "node:test";
import {
  resetAppCheckJwksCache,
  verifyFirebaseAppCheckToken,
  withFirebaseAppCheckBypass,
} from "../src/server/appCheck.js";

function makeJwt(
  payload: Record<string, unknown>,
  privateKey: ReturnType<typeof generateKeyPairSync>["privateKey"],
  kid = "key-1",
): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT", kid })).toString(
    "base64url",
  );
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = sign(
    "RSA-SHA256",
    Buffer.from(`${header}.${body}`, "utf8"),
    privateKey,
  ).toString("base64url");
  return `${header}.${body}.${signature}`;
}

describe("verifyFirebaseAppCheckToken", () => {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "key-1", alg: "RS256", use: "sig" };
  const projectNumber = "1028680689073";

  beforeEach(() => {
    resetAppCheckJwksCache();
  });

  const mockFetch = (keys = [jwk]): typeof fetch =>
    (async () =>
      new Response(JSON.stringify({ keys }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })) as typeof fetch;

  it("accepts a valid App Check token", async () => {
    const nowSec = 1_800_000_000;
    const token = makeJwt(
      {
        iss: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
        aud: [`projects/${projectNumber}`],
        exp: nowSec + 300,
        sub: "1:1028680689073:android:abc",
      },
      privateKey,
    );

    const valid = await verifyFirebaseAppCheckToken(token, {
      projectNumber,
      fetchImpl: mockFetch(),
      nowMs: () => nowSec * 1000,
    });
    assert.equal(valid, true);
  });

  it("rejects an expired token", async () => {
    const nowSec = 1_800_000_000;
    const token = makeJwt(
      {
        iss: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
        aud: `projects/${projectNumber}`,
        exp: nowSec - 1,
      },
      privateKey,
    );

    const valid = await verifyFirebaseAppCheckToken(token, {
      projectNumber,
      fetchImpl: mockFetch(),
      nowMs: () => nowSec * 1000,
    });
    assert.equal(valid, false);
  });

  it("rejects a token with wrong issuer or audience", async () => {
    const nowSec = 1_800_000_000;
    const token = makeJwt(
      {
        iss: "https://firebaseappcheck.googleapis.com/999",
        aud: ["projects/999"],
        exp: nowSec + 300,
      },
      privateKey,
    );

    const valid = await verifyFirebaseAppCheckToken(token, {
      projectNumber,
      fetchImpl: mockFetch(),
      nowMs: () => nowSec * 1000,
    });
    assert.equal(valid, false);
  });

  it("rejects a tampered signature", async () => {
    const nowSec = 1_800_000_000;
    const token = makeJwt(
      {
        iss: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
        aud: [`projects/${projectNumber}`],
        exp: nowSec + 300,
      },
      privateKey,
    );
    const parts = token.split(".");
    const tampered = `${parts[0]}.${parts[1]}.invalid_signature`;

    const valid = await verifyFirebaseAppCheckToken(tampered, {
      projectNumber,
      fetchImpl: mockFetch(),
      nowMs: () => nowSec * 1000,
    });
    assert.equal(valid, false);
  });

  it("rejects malformed tokens and unsupported headers before verifying claims", async () => {
    const validPayload = {
      iss: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
      aud: [`projects/${projectNumber}`],
      exp: 1_800_000_300,
    };
    const nowMs = () => 1_800_000_000_000;
    const cases = [
      "",
      "one.two",
      ".payload.signature",
      "header..signature",
      "header.payload.",
      makeJwt(validPayload, privateKey, ""),
      makeJwt(validPayload, privateKey, "unknown-key"),
    ];
    for (const token of cases) {
      assert.equal(
        await verifyFirebaseAppCheckToken(token, {
          projectNumber,
          fetchImpl: mockFetch(),
          nowMs,
        }),
        false,
        token,
      );
    }

    const wrongAlgorithmHeader = Buffer.from(
      JSON.stringify({ alg: "HS256", kid: "key-1" }),
    ).toString("base64url");
    const payload = Buffer.from(JSON.stringify(validPayload)).toString("base64url");
    assert.equal(
      await verifyFirebaseAppCheckToken(`${wrongAlgorithmHeader}.${payload}.signature`, {
        projectNumber,
        fetchImpl: mockFetch(),
        nowMs,
      }),
      false,
    );
  });

  it("rejects a validly signed token with invalid audience and expiry types", async () => {
    const nowSec = 1_800_000_000;
    for (const claims of [
      {
        iss: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
        aud: "projects/other",
        exp: nowSec + 60,
      },
      {
        iss: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
        aud: [`projects/${projectNumber}`],
        exp: String(nowSec + 60),
      },
      {
        iss: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
        aud: [`projects/${projectNumber}`],
        exp: nowSec,
      },
    ]) {
      assert.equal(
        await verifyFirebaseAppCheckToken(makeJwt(claims, privateKey), {
          projectNumber,
          fetchImpl: mockFetch(),
          nowMs: () => nowSec * 1000,
        }),
        false,
      );
    }
  });

  it("reuses cached keys until the TTL expires", async () => {
    let now = 1_800_000_000_000;
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
    }) as typeof fetch;
    const token = makeJwt(
      {
        iss: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
        aud: `projects/${projectNumber}`,
        exp: Math.floor(now / 1000) + 7_200,
      },
      privateKey,
    );
    const options = { projectNumber, fetchImpl, nowMs: () => now };
    assert.equal(await verifyFirebaseAppCheckToken(token, options), true);
    assert.equal(await verifyFirebaseAppCheckToken(token, options), true);
    assert.equal(calls, 1);
    now += 60 * 60 * 1000 + 1;
    assert.equal(await verifyFirebaseAppCheckToken(token, options), true);
    assert.equal(calls, 2);
  });

  it("force-refreshes JWKS once when a cached key id is missing", async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return new Response(JSON.stringify({ keys: calls === 1 ? [] : [jwk] }), { status: 200 });
    }) as typeof fetch;
    const nowSec = 1_800_000_000;
    const token = makeJwt(
      {
        iss: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
        aud: `projects/${projectNumber}`,
        exp: nowSec + 300,
      },
      privateKey,
    );
    assert.equal(
      await verifyFirebaseAppCheckToken(token, {
        projectNumber,
        fetchImpl,
        nowMs: () => nowSec * 1000,
      }),
      true,
    );
    assert.equal(calls, 2);
  });

  it("returns false when the JWKS endpoint fails or returns malformed keys", async () => {
    const nowSec = 1_800_000_000;
    const token = makeJwt(
      {
        iss: `https://firebaseappcheck.googleapis.com/${projectNumber}`,
        aud: `projects/${projectNumber}`,
        exp: nowSec + 300,
      },
      privateKey,
    );
    const failed = (async () => new Response("offline", { status: 503 })) as typeof fetch;
    const malformed = (async () => new Response("{", { status: 200 })) as typeof fetch;
    for (const fetchImpl of [failed, malformed]) {
      resetAppCheckJwksCache();
      assert.equal(
        await verifyFirebaseAppCheckToken(token, {
          projectNumber,
          fetchImpl,
          nowMs: () => nowSec * 1000,
        }),
        false,
      );
    }
  });
});

describe("withFirebaseAppCheckBypass", () => {
  it("bypasses Turnstile when App Check token is valid and delegates otherwise", async () => {
    let turnstileCalls = 0;
    const wrapped = withFirebaseAppCheckBypass(
      {
        id: "captcha",
        onRequest: async () => {
          turnstileCalls++;
          return { response: new Response("turnstile", { status: 400 }) };
        },
      },
      {
        projectNumber: "1028680689073",
        verifyToken: async (token) => token === "good-token",
      },
    );

    const okResult = await wrapped.onRequest!(
      new Request("https://auth.hosanna.live/api/auth/sign-in/email", {
        method: "POST",
        headers: { "x-firebase-appcheck": "good-token" },
      }),
      {},
    );
    assert.equal(okResult, undefined);
    assert.equal(turnstileCalls, 0);

    const badResult = (await wrapped.onRequest!(
      new Request("https://auth.hosanna.live/api/auth/sign-in/email", {
        method: "POST",
        headers: { "x-firebase-appcheck": "bad-token" },
      }),
      {},
    )) as { response: Response };
    assert.equal(badResult.response.status, 401);
    assert.equal(turnstileCalls, 0);

    const webResult = (await wrapped.onRequest!(
      new Request("https://auth.hosanna.live/api/auth/sign-in/email", {
        method: "POST",
      }),
      {},
    )) as { response: Response };
    assert.equal(webResult.response.status, 400);
    assert.equal(turnstileCalls, 1);
  });
});
