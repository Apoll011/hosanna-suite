// SPDX-License-Identifier: AGPL-3.0-only
import { createAccessControl, type AccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/organization/access";

export const statement = {
  ...defaultStatements,
  billing: ["manage", "access"],
  song: ["create", "access", "update", "delete", "import"],
  service: ["create", "access", "update", "delete"],
  folder: ["create", "update", "access", "delete"],
  collection: ["create", "update", "access", "delete"],
  agenda: ["create", "access", "update", "delete"],
  responsibility: ["create", "access", "update", "delete"],
  availability: ["self", "view", "manage"],
  reporting: ["access", "manage", "export"],
  settings: ["manage"],
  ai: ["manage", "use"],
  library: ["health"],
  export: ["pdf"],
  backup: ["import", "export"],
  notification: ["sent"],
  member: [...defaultStatements.member, "access"],
  team: ["access", "create", "update", "delete"],
} as const;

// Annotated so the emitted .d.ts keeps the AccessControl alias; the expanded
// structural type is not assignable to better-auth's AccessControl.
export const ac: AccessControl<typeof statement> = createAccessControl(statement);

export type Statement = typeof statement;
export type Resource = keyof Statement;
export type ActionFor<R extends Resource> = Statement[R][number];

export type PermissionString = {
  [R in Resource]: `${R}.${ActionFor<R>}`;
}[Resource];

export type PermissionRequest = {
  [R in Resource]?: ActionFor<R>[];
};

export function toPermissionRequest(permission: PermissionString): PermissionRequest {
  const dotIndex = permission.indexOf(".");
  const resource = permission.slice(0, dotIndex) as Resource;
  const action = permission.slice(dotIndex + 1) as ActionFor<typeof resource>;
  return { [resource]: [action] } as PermissionRequest;
}

let cachedAllPermissions: PermissionString[] | null = null;

/** Every declared permission, including Better Auth organization defaults. */
export function allPermissions(): PermissionString[] {
  if (cachedAllPermissions) return cachedAllPermissions;
  cachedAllPermissions = (
    Object.entries(statement) as Array<[Resource, readonly string[]]>
  ).flatMap(([resource, actions]) =>
    actions.map((action) => `${resource}.${action}` as PermissionString),
  );
  return cachedAllPermissions;
}
