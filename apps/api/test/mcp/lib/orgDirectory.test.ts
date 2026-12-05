// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { prisma } from "../../../src/database/prisma.js";
import type { McpContext } from "../../../src/mcp/context.js";
import {
  getMe,
  getMember,
  getOrganization,
  listMembers,
  normalizeResponsibilities,
  resolveMembers,
} from "../../../src/mcp/lib/orgDirectory.js";

type AnyRecord = Record<string, unknown>;

const patches: Array<() => void> = [];

function patch(target: object, key: string, value: unknown) {
  const original = (target as AnyRecord)[key];
  (target as AnyRecord)[key] = value;
  patches.push(() => {
    (target as AnyRecord)[key] = original;
  });
}

afterEach(() => {
  while (patches.length > 0) patches.pop()!();
});

function ctx(overrides: Partial<McpContext> = {}): McpContext {
  return {
    user: { id: "u1", workspaceId: "org-1", roles: ["owner"], role: "owner" },
    orgId: "org-1",
    locale: "en-US",
    db: {} as never,
    token: "token",
    entitled: true,
    ...overrides,
  };
}

function memberRow(overrides: AnyRecord = {}) {
  return {
    id: "m1",
    role: "owner",
    userId: "u1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    user: {
      id: "u1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      image: "https://example.com/ada.png",
    },
    ...overrides,
  };
}

describe("getMe", () => {
  it("compacts images and reads org locale and timezone", async () => {
    patch(prisma.member, "findFirst", async () => memberRow());
    patch(prisma.organization, "findUnique", async () => ({
      id: "org-1",
      name: "Grace Church",
      slug: "grace",
      logo: "data:image/png;base64,xxxx",
      metadata: JSON.stringify({
        locale: "pt-PT",
        settings: { general: { locale: "en-US", timezone: "Europe/London" } },
      }),
    }));

    const result = await getMe(ctx());
    assert.deepEqual(result.user, {
      id: "u1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      imageUrl: "https://example.com/ada.png",
      hasImage: true,
    });
    assert.deepEqual(result.organization, {
      id: "org-1",
      name: "Grace Church",
      slug: "grace",
      logoUrl: null,
      hasLogo: true,
      locale: "en-US",
      timezone: "Europe/London",
    });
    assert.equal(result.member.role, "owner");
    assert.deepEqual(result.member.roles, ["owner"]);
    assert.equal(result.entitled, true);
  });

  it("falls back to contextual locale, default timezone, and rejects missing rows", async () => {
    patch(prisma.member, "findFirst", async () =>
      memberRow({
        user: {
          id: "u1",
          name: "Ada",
          email: "ada@example.com",
          image: "x".repeat(2_500),
        },
      }),
    );
    patch(prisma.organization, "findUnique", async () => ({
      id: "org-1",
      name: "Grace",
      slug: null,
      logo: "https://example.com/logo.png",
      metadata: "{bad json",
    }));

    const result = await getMe(ctx({ locale: "es-ES" }));
    assert.equal(result.organization.locale, "es-ES");
    assert.equal(result.organization.timezone, "Europe/Lisbon");
    assert.equal(result.user.imageUrl, null);
    assert.equal(result.user.hasImage, true);

    patch(prisma.member, "findFirst", async () => null);
    await assert.rejects(() => getMe(ctx()), /Membership or organization not found/);
    patch(prisma.member, "findFirst", async () => memberRow());
    patch(prisma.organization, "findUnique", async () => null);
    await assert.rejects(() => getMe(ctx()), /Membership or organization not found/);
  });
});

describe("listMembers", () => {
  it("applies search, role, and limit with serialized rows", async () => {
    let received: AnyRecord = {};
    patch(prisma.member, "findMany", async (args: AnyRecord) => {
      received = args;
      return [memberRow(), memberRow({ id: "m2", role: "music.editor" })];
    });

    const result = await listMembers(ctx(), { search: "Ada", role: "owner", limit: 500 });
    assert.equal(result.count, 2);
    assert.equal(result.members[0]!.memberId, "m1");
    assert.equal(result.members[0]!.createdAt, "2026-01-01T00:00:00.000Z");
    assert.equal(received.take, 200);
    const where = received.where as AnyRecord;
    assert.equal(where.organizationId, "org-1");
    assert.equal(where.OR, undefined);
    const and = where.AND as AnyRecord[];
    assert.equal(and.length, 2);
    assert.ok(Array.isArray(and[0]!.OR));
    assert.ok(Array.isArray(and[1]!.OR));

    await listMembers(ctx(), { search: "Ada" });
    assert.equal(((received.where as AnyRecord).AND as unknown[]).length, 1);

    await listMembers(ctx(), { role: "owner" });
    assert.equal(((received.where as AnyRecord).AND as unknown[]).length, 1);

    await listMembers(ctx());
    assert.equal(received.take, 100);
    assert.equal((received.where as AnyRecord).AND, undefined);
    await listMembers(ctx(), { limit: 2 });
    assert.equal(received.take, 2);
  });

  it("serializes compact and non-http images", async () => {
    patch(prisma.member, "findMany", async () => [
      memberRow({ user: { id: "u1", name: "A", email: "a@b.c", image: "not-a-url" } }),
    ]);
    const result = await listMembers(ctx());
    assert.equal(result.members[0]!.imageUrl, null);
    assert.equal(result.members[0]!.hasImage, true);
  });
});

describe("resolveMembers", () => {
  const rows = [
    memberRow({
      id: "m1",
      user: { id: "u1", name: "Ada Lovelace", email: "ada@x.com", image: null },
    }),
    memberRow({
      id: "m2",
      user: { id: "u2", name: "Ada Jones", email: "jones@x.com", image: null },
    }),
    memberRow({
      id: "m3",
      user: { id: "u3", name: "Grace Hopper", email: "grace@x.com", image: null },
    }),
  ];

  it("prefers exact names and reports ambiguous or missing names", async () => {
    patch(prisma.member, "findMany", async () => rows);
    const result = await resolveMembers(ctx(), [
      { name: "Ada Lovelace", category: "worship" },
      { name: "Ada" },
      { name: "Nobody" },
      { name: "   " },
    ]);

    assert.equal(result.resolved.length, 1);
    assert.deepEqual(result.resolved[0], {
      name: "Ada Lovelace",
      category: "worship",
      memberId: "m1",
      email: "ada@x.com",
      role: "owner",
      match: "exact",
    });
    assert.equal(result.unresolved.length, 2);
    assert.equal(result.unresolved[0]!.reason, "ambiguous");
    assert.equal(result.unresolved[0]!.candidates.length, 2);
    assert.equal(result.unresolved[1]!.reason, "not_found");
    assert.equal(result.allResolved, false);
    assert.equal(result.nameOnlyOk, true);
    assert.match(result.tip, /2 name\(s\) are not org members/);
  });

  it("uses a unique partial match and reports all-resolved tips", async () => {
    patch(prisma.member, "findMany", async () => rows);
    const result = await resolveMembers(ctx(), [{ name: "Grace" }]);
    assert.equal(result.resolved[0]!.match, "partial");
    assert.equal(result.allResolved, true);
    assert.match(result.tip, /All names matched/);

    const empty = await resolveMembers(ctx(), []);
    assert.equal(empty.allResolved, true);
  });
});

describe("getMember", () => {
  it("requires at least one lookup key", async () => {
    await assert.rejects(() => getMember(ctx(), {}), /Provide memberId, userId, or name/);
    await assert.rejects(() => getMember(ctx(), { name: "  " }), /Provide memberId/);
  });

  it("looks members up by id and reports not found", async () => {
    patch(prisma.member, "findFirst", async () => memberRow());
    const found = await getMember(ctx(), { memberId: "m1" });
    assert.equal(found.notFound, false);
    assert.equal(found.member?.memberId, "m1");

    patch(prisma.member, "findFirst", async () => null);
    const missing = await getMember(ctx(), { userId: "u-x" });
    assert.equal(missing.notFound, true);
    assert.equal(missing.member, null);
    assert.deepEqual(missing.suggestions, []);
  });

  it("returns suggestions for unknown names and candidates for ambiguity", async () => {
    patch(prisma.member, "findMany", async () => []);
    const none = await getMember(ctx(), { name: "Nobody" });
    assert.equal(none.notFound, true);
    assert.match(String(none.message), /No member matches name/);

    patch(prisma.member, "findMany", async () => [
      memberRow({ id: "m1" }),
      memberRow({ id: "m2", user: { id: "u2", name: "Ada Two", email: "2@x.com", image: null } }),
    ]);
    const ambiguous = await getMember(ctx(), { name: "Ada" });
    assert.equal(ambiguous.notFound, false);
    assert.equal(ambiguous.ambiguous, true);
    assert.equal(ambiguous.candidates?.length, 2);

    patch(prisma.member, "findMany", async () => [memberRow()]);
    const single = await getMember(ctx(), { name: "Ada" });
    assert.equal(single.notFound, false);
    assert.equal(single.member?.memberId, "m1");
  });
});

describe("getOrganization", () => {
  it("uses custom responsibility categories and member counts", async () => {
    patch(prisma.organization, "findUnique", async () => ({
      id: "org-1",
      name: "Grace",
      slug: "grace",
      logo: "https://example.com/logo.png",
      metadata: JSON.stringify({
        shortName: "GC",
        settings: {
          general: { locale: "pt-PT" },
          agenda: {
            responsibilityCategories: [
              { id: "worship", label: "Worship", icon: "music", color: "blue" },
            ],
          },
        },
      }),
      createdAt: new Date("2024-01-01T00:00:00.000Z"),
    }));
    patch(prisma.member, "count", async () => 12);

    const result = await getOrganization(ctx());
    assert.equal(result.organization.shortName, "GC");
    assert.equal(result.organization.memberCount, 12);
    assert.equal(result.organization.logoUrl, "https://example.com/logo.png");
    assert.deepEqual(result.organization.responsibilityCategories, [
      { id: "worship", label: "Worship", icon: "music", color: "blue" },
    ]);
    assert.equal(result.organization.createdAt, "2024-01-01T00:00:00.000Z");
  });

  it("falls back to localized built-in categories", async () => {
    for (const locale of ["pt-PT", "es-ES", "en-US", "fr-FR"]) {
      patch(prisma.organization, "findUnique", async () => ({
        id: "org-1",
        name: "Grace",
        slug: "grace",
        logo: null,
        metadata: JSON.stringify({ locale }),
        createdAt: new Date("2024-01-01T00:00:00.000Z"),
      }));
      patch(prisma.member, "count", async () => 0);
      const result = await getOrganization(ctx());
      assert.ok(result.organization.responsibilityCategories.length > 0, locale);
      assert.equal(result.organization.logoUrl, null);
      patches.pop()!();
      patches.pop()!();
    }
  });

  it("rejects missing organizations", async () => {
    patch(prisma.organization, "findUnique", async () => null);
    await assert.rejects(() => getOrganization(ctx()), /Organization not found/);
  });
});

describe("normalizeResponsibilities", () => {
  it("returns an empty list for non-arrays", () => {
    assert.deepEqual(normalizeResponsibilities(undefined), []);
    assert.deepEqual(normalizeResponsibilities({}), []);
    assert.deepEqual(normalizeResponsibilities(null), []);
  });

  it("drops malformed entries and assignees", () => {
    const result = normalizeResponsibilities([
      null,
      "string",
      {},
      { categoryId: "   " },
      {
        categoryId: " worship ",
        assignees: [null, "x", { name: "  " }, { name: "Ada" }],
      },
    ]);
    assert.equal(result.length, 1);
    assert.equal(result[0]!.categoryId, "worship");
    assert.equal(result[0]!.assignees.length, 1);
    assert.equal(result[0]!.assignees[0]!.name, "Ada");
    assert.equal(result[0]!.assignees[0]!.unlinked, true);
    assert.equal(typeof result[0]!.assignees[0]!.id, "string");
    assert.equal(typeof result[0]!.id, "string");
  });

  it("keeps provided ids, member links, avatars, and explicit unlinked flags", () => {
    const result = normalizeResponsibilities([
      {
        id: "resp-1",
        categoryId: "tech",
        assignees: [
          {
            id: "a1",
            name: "Ada",
            memberId: "m1",
            avatarUrl: "https://example.com/a.png",
          },
          { id: "a2", name: "Guest", unlinked: true },
          { id: "a3", name: "Linked", memberId: "m2", unlinked: false },
        ],
      },
    ]);
    assert.equal(result[0]!.id, "resp-1");
    assert.deepEqual(result[0]!.assignees[0], {
      id: "a1",
      name: "Ada",
      memberId: "m1",
      avatarUrl: "https://example.com/a.png",
    });
    assert.equal(result[0]!.assignees[1]!.unlinked, true);
    assert.equal(result[0]!.assignees[2]!.unlinked, undefined);
  });
});
