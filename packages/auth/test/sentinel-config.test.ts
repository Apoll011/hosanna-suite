// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveSentinelSecurity } from "../src/server/createAuth.js";

describe("resolveSentinelSecurity", () => {
  it("disables sentinel threat protections while keeping email validation and normalization when authSentinel is off", () => {
    assert.deepEqual(resolveSentinelSecurity(false), {
      botBlocking: false,
      credentialStuffing: {
        enabled: false,
      },
      freeTrialAbuse: {
        enabled: false,
      },
      suspiciousIpBlocking: false,
      emailValidation: {
        enabled: true,
        strictness: "medium",
        action: "challenge",
      },
      emailNormalization: {
        enabled: true,
      },
    });
    assert.deepEqual(resolveSentinelSecurity(undefined), resolveSentinelSecurity(false));
  });

  it("enables sentinel threat protections alongside email validation and normalization when authSentinel is true", () => {
    assert.deepEqual(resolveSentinelSecurity(true), {
      botBlocking: {
        action: "challenge",
      },
      credentialStuffing: {
        enabled: true,
        action: "challenge",
        thresholds: {
          challenge: 3,
        },
        windowSeconds: 3600,
        cooldownSeconds: 900,
      },
      freeTrialAbuse: {
        enabled: true,
        thresholds: {
          challenge: 2,
          block: 3,
        },
        maxAccountsPerVisitor: 3,
        action: "challenge",
      },
      suspiciousIpBlocking: {
        action: "challenge",
      },
      emailValidation: {
        enabled: true,
        strictness: "medium",
        action: "challenge",
      },
      emailNormalization: {
        enabled: true,
      },
    });
  });
});
