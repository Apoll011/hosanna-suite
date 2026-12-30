// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createAuth } from "../src/server/createAuth.js";

function createTestAuth(overrides?: {
  uploadUrlAvatar?: (userId: string, url: string) => Promise<string>;
  userUpdate?: (args: {
    where: { id: string };
    data: { image: string | null };
  }) => Promise<unknown>;
}) {
  const updatedRows: Array<{ where: { id: string }; data: { image: string | null } }> = [];
  const uploadCalls: Array<{ userId: string; url: string }> = [];

  const prisma = {
    user: {
      update: async (args: { where: { id: string }; data: { image: string | null } }) => {
        updatedRows.push(args);
        if (overrides?.userUpdate) return overrides.userUpdate(args);
        return { id: args.where.id, image: args.data.image };
      },
    },
  };

  const auth = createAuth({
    mode: "full",
    prisma: prisma as never,
    stripeClient: {} as never,
    config: {
      appUrl: "https://auth.hosanna.live",
      publicAppUrl: "https://auth.hosanna.live",
      studioUrl: "https://studio.hosanna.live",
      betterAuthSecret: "test-secret-that-is-at-least-32-characters-long",
      googleClientId: "google-client-id",
      googleClientSecret: "google-client-secret",
      stripeWebhookSecret: "whsec_123",
      turnstileSecretKey: "turnstile-secret",
      mcpResourceUrl: "https://api.hosanna.live/mcp",
    } as never,
    notifyOrg: async () => undefined,
    t: (_locale, key) => key,
    avatars: {
      isBase64Image: (v) => v.startsWith("data:image/"),
      isExternalImageUrl: (v) => v.startsWith("https://") && !v.includes("/api/media/"),
      uploadBase64Avatar: async (userId) => `https://auth.hosanna.live/api/media/user/${userId}`,
      uploadUrlAvatar: async (userId, url) => {
        uploadCalls.push({ userId, url });
        if (overrides?.uploadUrlAvatar) return overrides.uploadUrlAvatar(userId, url);
        return `https://auth.hosanna.live/api/media/user/${encodeURIComponent(userId)}`;
      },
      deleteAvatar: async () => undefined,
      uploadOrganizationLogo: async (orgId) =>
        `https://auth.hosanna.live/api/media/organization/${orgId}`,
      deleteOrganizationLogo: async () => undefined,
    },
    emails: {
      sendVerificationEmail: async () => undefined,
      sendPasswordResetEmail: async () => undefined,
      sendPasswordResetSuccessEmail: async () => undefined,
      sendWelcomeEmail: async () => undefined,
      sendAccountDeletedEmail: async () => undefined,
      sendOrganizationInvitation: async () => undefined,
      sendInvitationAcceptedEmail: async () => undefined,
      sendRoleChangedEmail: async () => undefined,
      sendRemovedFromOrgEmail: async () => undefined,
      sendSubscriptionEmail: async () => undefined,
      sendAccountDeletionOtpEmail: async () => undefined,
    } as never,
  });

  return { auth, updatedRows, uploadCalls };
}

describe("createAuth Google OAuth and user avatar hooks", () => {
  it("defers external Google avatar upload until user.create.after when user.id is absent in before", async () => {
    const { auth, updatedRows, uploadCalls } = createTestAuth();
    const createBefore = auth.options.databaseHooks?.user?.create?.before;
    const createAfter = auth.options.databaseHooks?.user?.create?.after;
    assert.ok(createBefore);
    assert.ok(createAfter);

    const beforeResult = await createBefore(
      {
        email: "ada@example.com",
        name: "Ada Lovelace",
        image: "https://lh3.googleusercontent.com/a/ada",
      } as never,
      null as never,
    );

    assert.equal(uploadCalls.length, 0);
    assert.equal(beforeResult, undefined);

    await createAfter(
      {
        id: "user-123",
        email: "ada@example.com",
        name: "Ada Lovelace",
        image: "https://lh3.googleusercontent.com/a/ada",
      } as never,
      null as never,
    );

    assert.deepEqual(uploadCalls, [
      { userId: "user-123", url: "https://lh3.googleusercontent.com/a/ada" },
    ]);
    assert.deepEqual(updatedRows, [
      {
        where: { id: "user-123" },
        data: { image: "https://auth.hosanna.live/api/media/user/user-123" },
      },
    ]);
  });

  it("strips literal undefined, null, empty, and non-HTTPS image values on create and update", async () => {
    const { auth, uploadCalls } = createTestAuth();
    const createBefore = auth.options.databaseHooks?.user?.create?.before;
    const updateBefore = auth.options.databaseHooks?.user?.update?.before;
    assert.ok(createBefore);
    assert.ok(updateBefore);

    for (const badImage of [
      "undefined",
      "null",
      "",
      "   ",
      "http://example.com/a.png",
      "not-a-url",
    ]) {
      const res = await createBefore(
        { email: "ada@example.com", name: "Ada", image: badImage } as never,
        null as never,
      );
      assert.deepEqual(res, {
        data: { email: "ada@example.com", name: "Ada", image: null },
      });

      const updRes = await updateBefore({ image: badImage } as never, null as never);
      assert.deepEqual(updRes, { data: { image: null } });
    }
    assert.equal(uploadCalls.length, 0);
  });

  it("does not fail account creation when provider image upload fails", async () => {
    const { auth, updatedRows } = createTestAuth({
      uploadUrlAvatar: async () => {
        throw new Error("Upstream 404");
      },
    });
    const createAfter = auth.options.databaseHooks?.user?.create?.after;
    assert.ok(createAfter);

    await createAfter(
      {
        id: "user-456",
        email: "ada@example.com",
        name: "Ada",
        image: "https://lh3.googleusercontent.com/a/broken",
      } as never,
      null as never,
    );

    assert.deepEqual(updatedRows, [
      {
        where: { id: "user-456" },
        data: { image: null },
      },
    ]);
  });
});
