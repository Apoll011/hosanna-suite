// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ApiError } from "@hosanna/workspace-data/api/client";
import {
  getOrgSlugFromPathname,
  isWorkspaceRequiredError,
  recoverActiveOrganizationForSync,
} from "@hosanna/workspace-data/db/workspaceRecovery";

describe("isWorkspaceRequiredError", () => {
  it("matches 403 WORKSPACE_REQUIRED and lowercase workspace_required", () => {
    assert.equal(
      isWorkspaceRequiredError(new ApiError("Missing org", 403, "WORKSPACE_REQUIRED")),
      true,
    );
    assert.equal(isWorkspaceRequiredError({ status: 403, code: "workspace_required" }), true);
  });

  it("ignores other 403 errors and non-403 statuses", () => {
    assert.equal(isWorkspaceRequiredError(new ApiError("Forbidden", 403, "FORBIDDEN")), false);
    assert.equal(
      isWorkspaceRequiredError(new ApiError("Unauthorized", 401, "WORKSPACE_REQUIRED")),
      false,
    );
    assert.equal(isWorkspaceRequiredError(new Error("boom")), false);
    assert.equal(isWorkspaceRequiredError(null), false);
  });
});

describe("getOrgSlugFromPathname", () => {
  it("extracts the org slug from studio workspace routes", () => {
    assert.equal(getOrgSlugFromPathname("/grace-church/folders"), "grace-church");
    assert.equal(getOrgSlugFromPathname("/grace-church/services/123"), "grace-church");
  });

  it("returns null for root and reserved auth/demo routes", () => {
    assert.equal(getOrgSlugFromPathname("/"), null);
    assert.equal(getOrgSlugFromPathname("/login"), null);
    assert.equal(getOrgSlugFromPathname("/demo"), null);
  });
});

describe("recoverActiveOrganizationForSync", () => {
  it("returns unhandled for non-workspace errors", async () => {
    let orgRequiredCalled = false;
    const action = await recoverActiveOrganizationForSync({
      error: new ApiError("Forbidden", 403, "FORBIDDEN"),
      canRetry: true,
      urlOrgSlug: "grace-church",
      setActiveOrganization: async () => ({}),
      onOrgRequired: () => {
        orgRequiredCalled = true;
      },
    });

    assert.equal(action, "unhandled");
    assert.equal(orgRequiredCalled, false);
  });

  it("sets active organization with the URL slug and requests retry", async () => {
    const calledWith: string[] = [];
    let orgRequiredCalled = false;

    const action = await recoverActiveOrganizationForSync({
      error: new ApiError("Workspace required", 403, "WORKSPACE_REQUIRED"),
      canRetry: true,
      urlOrgSlug: "grace-church",
      setActiveOrganization: async (slug) => {
        calledWith.push(slug);
      },
      onOrgRequired: () => {
        orgRequiredCalled = true;
      },
    });

    assert.equal(action, "retry");
    assert.deepEqual(calledWith, ["grace-church"]);
    assert.equal(orgRequiredCalled, false);
  });

  it("triggers org-required state and suppresses error when setActive returns an error", async () => {
    let orgRequiredCalled = false;

    const action = await recoverActiveOrganizationForSync({
      error: new ApiError("Workspace required", 403, "WORKSPACE_REQUIRED"),
      canRetry: true,
      urlOrgSlug: "grace-church",
      setActiveOrganization: async () => ({ error: { message: "Not a member" } }),
      onOrgRequired: () => {
        orgRequiredCalled = true;
      },
    });

    assert.equal(action, "handled");
    assert.equal(orgRequiredCalled, true);
  });

  it("triggers org-required state when setActive throws or retry is exhausted", async () => {
    let orgRequiredCount = 0;

    const throwAction = await recoverActiveOrganizationForSync({
      error: new ApiError("Workspace required", 403, "WORKSPACE_REQUIRED"),
      canRetry: true,
      urlOrgSlug: "grace-church",
      setActiveOrganization: async () => {
        throw new Error("Network failure");
      },
      onOrgRequired: () => {
        orgRequiredCount++;
      },
    });

    const exhaustedAction = await recoverActiveOrganizationForSync({
      error: new ApiError("Workspace required", 403, "WORKSPACE_REQUIRED"),
      canRetry: false,
      urlOrgSlug: "grace-church",
      setActiveOrganization: async () => {},
      onOrgRequired: () => {
        orgRequiredCount++;
      },
    });

    assert.equal(throwAction, "handled");
    assert.equal(exhaustedAction, "handled");
    assert.equal(orgRequiredCount, 2);
  });
});
