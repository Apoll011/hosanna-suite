// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createFcmClient } from "../src/channels/fcm.js";

describe("createFcmClient", () => {
  it("returns not-configured when projectId is missing", async () => {
    const client = createFcmClient({});
    const result = await client.sendFcmToTarget({ fid: "fid" }, { title: "t", body: "b" });
    assert.equal(result.ok, false);
    assert.equal(result.invalidToken, false);
    assert.match(result.error ?? "", /not configured/i);
  });

  it("sends FIDs through the Admin SDK target field", async () => {
    let sentTarget: unknown;
    let sentMessage: unknown;
    const client = createFcmClient({ projectId: "demo" }, async (target, message) => {
      sentTarget = target;
      sentMessage = message;
    });

    const result = await client.sendFcmToTarget(
      { fid: "fid-123" },
      { title: "Hi", body: "There", data: { type: "test" } },
    );

    assert.deepEqual(sentTarget, { fid: "fid-123" });
    assert.deepEqual(sentMessage, { title: "Hi", body: "There", data: { type: "test" } });
    assert.equal(result.ok, true);
    assert.equal(result.invalidToken, false);
  });

  it("supports legacy registration tokens during rollout", async () => {
    let sentTarget: unknown;
    const client = createFcmClient({ projectId: "demo" }, async (target) => {
      sentTarget = target;
    });

    const result = await client.sendFcmToTarget(
      { token: "legacy-token" },
      { title: "t", body: "b" },
    );

    assert.deepEqual(sentTarget, { token: "legacy-token" });
    assert.equal(result.ok, true);
  });

  it("marks invalid FIDs for pruning", async () => {
    const client = createFcmClient({ projectId: "demo" }, async () => {
      throw Object.assign(new Error("FID not registered"), {
        code: "messaging/registration-token-not-registered",
      });
    });

    const result = await client.sendFcmToTarget({ fid: "dead-fid" }, { title: "t", body: "b" });

    assert.equal(result.ok, false);
    assert.equal(result.invalidToken, true);
  });

  it("does not throw from send errors", async () => {
    const client = createFcmClient({ projectId: "demo" }, async () => {
      throw new Error("network down");
    });

    const result = await client.sendFcmToTarget({ fid: "fid" }, { title: "t", body: "b" });

    assert.equal(result.ok, false);
    assert.equal(result.invalidToken, false);
  });
});
