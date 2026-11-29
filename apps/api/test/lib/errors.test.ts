// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { AppError } from "../../src/utils/errors.js";
import { authenticate } from "../../src/middleware/auth.js";

describe("AppError.workspaceRequired", () => {
  it("creates a 403 error with WORKSPACE_REQUIRED code", () => {
    const err = AppError.workspaceRequired();
    assert.equal(err.status, 403);
    assert.equal(err.code, "WORKSPACE_REQUIRED");
  });
});

describe("authenticate middleware", () => {
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("exports authenticate middleware", () => {
    assert.equal(typeof authenticate, "function");
  });
});
