// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { signServiceRequest, verifyServiceRequest } from "../src/server/serviceSignature.js";

const secret = "test-secret-value";
const timestamp = "1765800000000";
const body = JSON.stringify({ userId: "u-1", type: "assignment.requested" });

describe("service request signatures", () => {
  it("accepts a fresh signature for the exact body", () => {
    const signature = signServiceRequest(secret, timestamp, body);
    assert.equal(
      verifyServiceRequest(secret, { timestamp, signature }, body, Number(timestamp) + 1_000),
      true,
    );
  });

  it("rejects tampered bodies, wrong secrets, and stale timestamps", () => {
    const signature = signServiceRequest(secret, timestamp, body);
    assert.equal(
      verifyServiceRequest(secret, { timestamp, signature }, `${body} `, Number(timestamp)),
      false,
    );
    assert.equal(
      verifyServiceRequest("other-secret", { timestamp, signature }, body, Number(timestamp)),
      false,
    );
    assert.equal(
      verifyServiceRequest(
        secret,
        { timestamp, signature },
        body,
        Number(timestamp) + 6 * 60 * 1000,
      ),
      false,
    );
  });

  it("rejects missing or malformed headers", () => {
    const signature = signServiceRequest(secret, timestamp, body);
    assert.equal(verifyServiceRequest(secret, { timestamp: null, signature }, body), false);
    assert.equal(verifyServiceRequest(secret, { timestamp, signature: null }, body), false);
    assert.equal(
      verifyServiceRequest(secret, { timestamp: "not-a-number", signature }, body),
      false,
    );
    assert.equal(verifyServiceRequest(secret, { timestamp, signature: "abcd" }, body), false);
  });
});
