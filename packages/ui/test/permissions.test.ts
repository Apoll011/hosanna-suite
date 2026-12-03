// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  checkPermissionAnyLocally,
  checkPermissionsLocally,
  clearPermissionCache,
  groupPermissions,
  lookupCachedAny,
  preloadPermissionsForRole,
  rememberAndResult,
} from "../src/permissions/client.js";
import {
  AnyRoleGate,
  Can,
  CanAll,
  CanAny,
  Cannot,
  RoleGate,
  RoleSwitch,
  withPermission,
  withRole,
} from "../src/permissions/components.js";
import { PermissionsProvider } from "../src/permissions/provider.js";

function provider(children: ReactNode, roles: string[] = ["owner"], loading = false) {
  return createElement(
    PermissionsProvider,
    {
      roles,
      roleLoading: loading,
      checkPermissions: async () => true,
      children,
    },
    children,
  );
}

function render(children: ReactNode, roles: string[] = ["owner"], loading = false) {
  return renderToStaticMarkup(provider(children, roles, loading));
}

describe("permission cache helpers", () => {
  it("groups permissions by resource without duplicates", () => {
    assert.deepEqual(
      groupPermissions(["song.create", "song.delete", "song.create", "folder.access"]),
      { song: ["create", "delete"], folder: ["access"] },
    );
    assert.deepEqual(groupPermissions([]), {});
  });

  it("remembers AND grants per batch and per permission", () => {
    clearPermissionCache();
    rememberAndResult(["song.create", "song.delete"], true, "org");
    assert.equal(lookupCachedAny(["song.delete"], "org"), true);
    assert.equal(lookupCachedAny(["song.create", "folder.access"], "org"), true);

    rememberAndResult(["folder.create", "folder.delete"], false, "org");
    assert.equal(lookupCachedAny(["folder.create"], "org"), null);
    rememberAndResult(["folder.create"], false, "org");
    rememberAndResult(["folder.delete"], false, "org");
    assert.equal(lookupCachedAny(["folder.create", "folder.delete"], "org"), false);
    assert.equal(lookupCachedAny([], "org"), true);
  });

  it("scopes cached decisions and resolves roles locally", () => {
    clearPermissionCache();
    rememberAndResult(["song.access"], true, "scope-a");
    assert.equal(lookupCachedAny(["song.access"], "scope-b"), null);

    assert.equal(checkPermissionsLocally(["song.access"], "owner"), true);
    assert.equal(checkPermissionsLocally(["team.manage"], []), null);
    assert.equal(checkPermissionsLocally(["song.access"], "  "), null);
    assert.equal(checkPermissionsLocally(["song.access"], "org.member"), true);
    assert.equal(checkPermissionAnyLocally(["team.manage", "song.access"], "org.member"), true);
    assert.equal(checkPermissionAnyLocally(["song.access"], null), null);
  });

  it("preloads permission decisions for a role", () => {
    clearPermissionCache();
    preloadPermissionsForRole("owner");
    assert.equal(lookupCachedAny(["song.access"]), true);
    preloadPermissionsForRole([]);
    assert.equal(lookupCachedAny(["song.access"]), true);
  });
});

describe("permission gates", () => {
  it("renders Can, Cannot, CanAll, and CanAny for an owner", () => {
    clearPermissionCache();
    assert.match(render(createElement(Can, { permission: "song.access", children: "yes" })), /yes/);
    assert.equal(
      render(createElement(Cannot, { permission: "song.access", children: "no" })),
      "",
    );
    assert.match(
      render(
        createElement(CanAll, {
          permissions: ["song.access", "song.create"],
          children: "all",
        }),
      ),
      /all/,
    );
    assert.match(
      render(
        createElement(CanAny, {
          permissions: ["team.manage", "song.access"],
          children: "any",
        }),
      ),
      /any/,
    );
  });

  it("supports fallbacks, loading slots, and render-prop children", () => {
    clearPermissionCache();
    assert.match(
      render(
        createElement(Can, {
          permission: "song.access",
          children: "yes",
          loading: "loading",
          fallback: "fallback",
        }),
        ["owner"],
        true,
      ),
      /loading/,
    );
    assert.match(
      render(
        createElement(Can, {
          permission: "song.access",
          children: "yes",
          loading: "loading",
        }),
        ["owner"],
        true,
      ),
      /loading/,
    );
    assert.match(
      render(
        createElement(Can, {
          permission: "song.access",
          children: ({ granted }: { granted: boolean }) => (granted ? "granted" : "denied"),
        }),
      ),
      /granted/,
    );
  });

  it("gates on roles and chooses the highest-priority matching role", () => {
    clearPermissionCache();
    assert.match(
      render(createElement(RoleGate, { role: "owner", children: "owner" })),
      /owner/,
    );
    assert.match(
      render(createElement(AnyRoleGate, { roles: ["admin", "owner"], children: "matched" })),
      /matched/,
    );
    assert.match(
      render(
        createElement(RoleSwitch, {
          roles: { owner: "owner dashboard", admin: "admin dashboard" },
          fallback: "guest",
        }),
      ),
      /owner dashboard/,
    );
    assert.match(
      render(createElement(RoleSwitch, { roles: {}, fallback: "guest" })),
      /guest/,
    );
    assert.match(
      render(
        createElement(RoleSwitch, {
          roles: { owner: "owner" },
          loading: "loading",
        }),
        ["owner"],
        true,
      ),
      /loading/,
    );
  });

  it("wraps components with permission and role gates", () => {
    clearPermissionCache();
    const Button = ({ label }: { label: string }) => createElement("button", null, label);
    const Denied = ({ label }: { label: string }) => createElement("span", null, `denied ${label}`);
    const PermissionButton = withPermission(Button, "song.access", Denied);
    assert.match(render(createElement(PermissionButton, { label: "Edit" })), /Edit/);

    const RoleButton = withRole(Button, "owner", Denied);
    assert.match(render(createElement(RoleButton, { label: "Admin" })), /Admin/);
    const NoFallback = withPermission(Button, "song.access");
    assert.match(render(createElement(NoFallback, { label: "Plain" })), /Plain/);
  });
});
