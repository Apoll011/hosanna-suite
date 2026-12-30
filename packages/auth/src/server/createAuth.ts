// SPDX-License-Identifier: AGPL-3.0-only
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { i18n, locales } from "@better-auth/i18n";
import { dash, sentinel, type SecurityOptions } from "@better-auth/infra";
import { mcp } from "@better-auth/mcp";
import { stripe } from "@better-auth/stripe";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth/minimal";
import {
  admin,
  bearer,
  captcha,
  haveIBeenPwned,
  jwt,
  openAPI,
  organization,
  twoFactor,
} from "better-auth/plugins";
import { inbox } from "better-inbox";
import { createSecondaryStorage, createScopedCache } from "@hosanna/cache";
import { roles } from "../authorization/roles.js";
import {
  can,
  canAssignRole,
  isOwner,
  normalizeAssignedRoles,
  parseRoles,
  resolveRoles,
  serializeAssignedRoles,
} from "../authorization/access.js";
import { whereMemberHasAnyRole } from "../authorization/roleQuery.js";
import { pluginLocaleOverrides } from "../i18n/plugin-locale-overrides.js";
import { defaultResponsibilityDefinitions } from "../authorization/responsibilities.js";
import { CURRENT_DPA_VERSION, CURRENT_TERMS_VERSION } from "../legal/terms.js";
import type {
  AuthSecondaryStorage,
  CreateAuthFullOptions,
  CreateAuthOptions,
  CreateAuthSlimOptions,
} from "./types.js";
import { Stripe } from "stripe";
import { withFirebaseAppCheckBypass } from "./appCheck.js";
import { organizationReadPolicy } from "./organizationReadPolicy.js";
import {
  normalizeExternalString,
  normalizeGoogleProfile,
  sanitizeExternalImageUrl,
  sanitizeStoredImageUrl,
} from "../profile/externalProfile.js";

export type {
  CreateAuthOptions,
  CreateAuthFullOptions,
  CreateAuthSlimOptions,
  AuthEmails,
  AuthAvatarHelpers,
  CreateAuthConfig,
  CreateAuthSlimConfig,
  AuthOrgNotifyPayload,
  AuthSecondaryStorage,
} from "./types.js";

const TRUSTED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "https://*.hosanna.live",
  "https://hosanna.live",
  "hosanna://localhost",
  // External MCP hosts (Claude / ChatGPT / Cursor) — browser DCR + redirects
  "https://claude.ai",
  "https://www.claude.ai",
  "https://chatgpt.com",
  "https://chat.openai.com",
  "https://*.openai.com",
  "https://cursor.com",
  "https://*.cursor.com",
  "https://*.cursor.sh",
] as const;

const CLOUD_MONTHLY_PRICE_ID = "price_1U8VA3RpLrnXO63sBlJexS4p";

function resolveSecondaryStorage(
  option: AuthSecondaryStorage | null | undefined,
  redisUrl: string | undefined,
): AuthSecondaryStorage | undefined {
  if (option === null) return undefined;
  if (option) return option;
  return createSecondaryStorage({ redisUrl: redisUrl ?? process.env.REDIS_URL }) ?? undefined;
}

function sharedSessionAndCookies(secondaryStorage: AuthSecondaryStorage | undefined) {
  return {
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"],
      },
      cookiePrefix: "hosanna",
      // Studio (studio.hosanna.live) and API are different origins; SameSite=None
      // + Secure is required for credentialed cross-origin requests. CSRF is
      // still covered by Better Auth origin checks + trustedOrigins.
      defaultCookieAttributes: {
        sameSite: "none" as const,
        secure: true,
        httpOnly: true,
      },
      crossSubDomainCookies: {
        enabled: true,
        domain: "hosanna.live",
      },
      database: {
        joins: true,
      },
    },
    session: {
      freshAge: 0,
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      // Keep Postgres as source of truth; Redis is a hot cache across auth isolates.
      ...(secondaryStorage
        ? {
            storeSessionInDatabase: true,
            preserveSessionInDatabase: true,
          }
        : {}),
      cookieCache: {
        enabled: true,
        strategy: "jwe" as const,
        maxAge: 15 * 60,
        version: "1",
      },
      additionalFields: {
        fcm: {
          type: "string" as const,
          required: false,
        },
        notify: {
          type: "boolean" as const,
          defaultValue: false,
        },
      },
    },
    rateLimit: {
      enabled: true,
      ...(secondaryStorage ? { storage: "secondary-storage" as const } : {}),
      window: 60,
      max: 100,
    },
  };
}

/**
 * Resource-server Better Auth: getSession, bearer, JWKS, org session fields, inbox notify.
 * No Stripe / Google / Turnstile / mail / MCP login / sentinel / captcha.
 */
function createSlimAuth(options: CreateAuthSlimOptions): any {
  const { prisma, config, secondaryStorage: secondaryStorageOption } = options;
  const secondaryStorage = resolveSecondaryStorage(secondaryStorageOption, config.redisUrl);
  const shared = sharedSessionAndCookies(secondaryStorage);

  return betterAuth({
    secret: config.betterAuthSecret,
    baseURL: config.publicAppUrl,
    appName: "Hosanna",
    database: prismaAdapter(prisma, {
      provider: "postgresql",
    }),
    ...(secondaryStorage ? { secondaryStorage } : {}),
    trustedOrigins: [...TRUSTED_ORIGINS, ...(config.trustedOriginsExtra ?? [])],
    // Password auth stays registered so schema/session shape matches the auth app;
    // send hooks are omitted — the auth app owns mail.
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: false,
    },
    plugins: [
      inbox(),
      bearer(),
      jwt(),
      organizationReadPolicy(prisma),
      organization({
        organizationLimit: 1,
        membershipLimit: 500,
        teams: {
          enabled: true,
          maximumTeams: 50,
        },
        roles,
      }),
    ],
    user: {
      additionalFields: {
        metadata: {
          type: "string",
          required: false,
        },
        termsAcceptedVersion: {
          type: "string",
          required: false,
          input: true,
        },
        termsAcceptedAt: {
          type: "date",
          required: false,
          input: false,
          returned: false,
        },
      },
    },
    ...shared,
  });
}

function createFullAuth(options: CreateAuthFullOptions): any {
  const {
    prisma,
    stripeClient,
    config,
    emails,
    notifyOrg,
    avatars,
    t,
    defaultLocale = "pt-PT",
    onSessionRevoked,
    secondaryStorage: secondaryStorageOption,
  } = options;

  const appUrl = config.appUrl.replace(/\/+$/, "");
  const studioUrl = (config.studioUrl ?? config.appUrl).replace(/\/+$/, "");

  const secondaryStorage = resolveSecondaryStorage(secondaryStorageOption, config.redisUrl);
  const shared = sharedSessionAndCookies(secondaryStorage);

  /** Reads the locale configured in an organisation's settings metadata. */
  async function getOrgLocale(organizationId: string): Promise<string> {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: { metadata: true },
      });
      let meta: any = {};
      if (typeof org?.metadata === "string") {
        try {
          meta = JSON.parse(org.metadata);
        } catch {
          /* ignore */
        }
      } else if (org?.metadata && typeof org.metadata === "object") {
        meta = org.metadata as any;
      }
      const locale = meta?.settings?.general?.locale ?? meta?.locale;
      if (typeof locale === "string" && locale.length > 0) return locale;
    } catch {
      /* non-fatal */
    }
    return defaultLocale;
  }

  async function isOrgOwner(userId: string, organizationId: string) {
    const member = await prisma.member.findFirst({
      where: { organizationId, userId, ...whereMemberHasAnyRole("owner") },
      select: { role: true },
    });
    return member !== null;
  }

  async function isOrgMember(userId: string, organizationId: string) {
    const member = await prisma.member.findFirst({
      where: { organizationId, userId },
      select: { id: true },
    });
    return member !== null;
  }

  /**
   * Returns the org display name, locale, and emails/names of members with the
   * given roles in a single DB query, used to fan out billing emails.
   */
  async function getOrgRecipientsWithLocale(
    organizationId: string,
    memberRoles: string[],
  ): Promise<{
    churchName: string;
    recipients: Array<{ email: string; name: string }>;
    locale: string;
  }> {
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        name: true,
        metadata: true,
        members: {
          where: whereMemberHasAnyRole(memberRoles),
          select: { user: { select: { email: true, name: true } } },
        },
      },
    });

    let locale = defaultLocale;
    try {
      let meta: any = {};
      if (typeof org?.metadata === "string") {
        try {
          meta = JSON.parse(org.metadata);
        } catch {
          /* ignore */
        }
      } else if (org?.metadata && typeof org.metadata === "object") {
        meta = org.metadata as any;
      }
      const parsed = meta?.settings?.general?.locale ?? meta?.locale;
      if (typeof parsed === "string" && parsed.length > 0) locale = parsed;
    } catch {
      /* non-fatal */
    }

    return {
      churchName: org?.name ?? "Hosanna",
      recipients: org?.members?.map((m) => m.user) ?? [],
      locale,
    };
  }

  async function countOtherMembersWithPermission(
    organizationId: string,
    excludeMemberId: string,
  ): Promise<number> {
    const members = await prisma.member.findMany({
      where: { organizationId },
      select: { id: true, role: true },
    });
    return members.filter(
      (member) => member.id !== excludeMemberId && can(member.role, "member.update"),
    ).length;
  }

  /**
   * The API caches member roles for five minutes. Clearing the shared
   * namespaces makes a revoke effective immediately across processes.
   */
  async function invalidateRoleCaches(): Promise<void> {
    const caches = ["auth:ctx", "auth:role"].map((namespace) =>
      createScopedCache({ namespace, redisUrl: config.redisUrl }),
    );
    await Promise.all(caches.map((cache) => cache.clear()));
  }

  function auditRoleChange(
    event: string,
    payload: {
      organizationId: string;
      memberId: string;
      userId: string;
      roles: string;
      previousRoles?: string;
    },
  ): void {
    console.info(
      JSON.stringify({
        event,
        entityType: "member",
        entityId: payload.memberId,
        organizationId: payload.organizationId,
        userId: payload.userId,
        roles: parseRoles(payload.roles),
        ...(payload.previousRoles !== undefined
          ? { previousRoles: parseRoles(payload.previousRoles) }
          : {}),
        timestamp: new Date().toISOString(),
      }),
    );
  }

  return betterAuth({
    secret: config.betterAuthSecret,
    baseURL: config.publicAppUrl,
    appName: "Hosanna",
    database: prismaAdapter(prisma, {
      provider: "postgresql",
    }),
    ...(secondaryStorage ? { secondaryStorage } : {}),
    trustedOrigins: [...TRUSTED_ORIGINS, ...(config.trustedOriginsExtra ?? [])],
    // OAuth cancel/callback failures must land in Studio, not Better Auth's
    // built-in /api/auth/error page (dev-only UX).
    onAPIError: {
      errorURL: `${appUrl.replace(/\/+$/, "")}/auth/error`,
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: false,

      sendResetPassword: async ({ user, url: _url, token }, _request) => {
        try {
          const resetUrl = `${appUrl}/reset-password/?token=${token}`;
          await emails.sendPasswordResetEmail(user.email, {
            name: user.name,
            url: resetUrl,
            expireMinutes: 60,
          });
        } catch (err) {
          console.error("[auth] Failed to send password reset email:", err);
        }
      },
      onPasswordReset: async ({ user }, _request) => {
        try {
          await emails.sendPasswordResetSuccessEmail(user.email, {
            first_name: user.name,
          });
        } catch (err) {
          console.error("[auth] Failed to send password reset success email:", err);
        }
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user, _context) => {
            const nextData: Record<string, unknown> = { ...user };
            let changed = false;

            const normalizedName = normalizeExternalString(user.name, { maxLength: 200 });
            if (user.name !== undefined && normalizedName !== user.name) {
              if (normalizedName) {
                nextData.name = normalizedName;
              } else {
                const emailStr = normalizeExternalString(user.email);
                nextData.name = emailStr?.split("@")[0] || "User";
              }
              changed = true;
            }

            if (user.image !== undefined) {
              const userId = normalizeExternalString(user.id);
              if (typeof user.image === "string" && avatars.isBase64Image(user.image)) {
                if (userId) {
                  try {
                    nextData.image = await avatars.uploadBase64Avatar(userId, user.image);
                  } catch (err) {
                    console.error("[auth databaseHook] avatar upload failed on create:", err);
                    nextData.image = null;
                  }
                  changed = true;
                }
              } else {
                const validUrl =
                  sanitizeExternalImageUrl(user.image) ?? sanitizeStoredImageUrl(user.image);
                if (!validUrl) {
                  if (user.image !== null) {
                    nextData.image = null;
                    changed = true;
                  }
                } else if (userId && avatars.isExternalImageUrl(validUrl)) {
                  try {
                    nextData.image = await avatars.uploadUrlAvatar(userId, validUrl);
                  } catch (err) {
                    console.error("[auth databaseHook] avatar upload failed on create:", err);
                    nextData.image = null;
                  }
                  changed = true;
                } else if (validUrl !== user.image) {
                  nextData.image = validUrl;
                  changed = true;
                }
              }
            }

            if (user.termsAcceptedVersion === CURRENT_TERMS_VERSION) {
              nextData.termsAcceptedAt = new Date();
              changed = true;
            }

            if (changed) {
              return { data: nextData };
            }
          },
          after: async (user) => {
            const userId = normalizeExternalString(user.id);
            if (userId && typeof user.image === "string") {
              if (avatars.isBase64Image(user.image)) {
                try {
                  const publicUrl = await avatars.uploadBase64Avatar(userId, user.image);
                  if (prisma?.user?.update) {
                    await prisma.user.update({ where: { id: userId }, data: { image: publicUrl } });
                  }
                } catch (err) {
                  console.error("[auth databaseHook] avatar upload failed after create:", err);
                  if (prisma?.user?.update) {
                    await prisma.user
                      .update({ where: { id: userId }, data: { image: null } })
                      .catch(() => undefined);
                  }
                }
              } else {
                const validUrl = sanitizeExternalImageUrl(user.image);
                if (validUrl && avatars.isExternalImageUrl(validUrl)) {
                  try {
                    const publicUrl = await avatars.uploadUrlAvatar(userId, validUrl);
                    if (prisma?.user?.update) {
                      await prisma.user.update({
                        where: { id: userId },
                        data: { image: publicUrl },
                      });
                    }
                  } catch (err) {
                    console.error("[auth databaseHook] avatar upload failed after create:", err);
                    if (prisma?.user?.update) {
                      await prisma.user
                        .update({ where: { id: userId }, data: { image: null } })
                        .catch(() => undefined);
                    }
                  }
                }
              }
            }
            try {
              await emails.sendWelcomeEmail(user.email, {
                first_name: user.name,
              });
            } catch (err) {
              console.error("[auth] Failed to send user welcome email:", err);
            }
          },
        },
        update: {
          before: async (user, context) => {
            const nextData: Record<string, unknown> = { ...user };
            let changed = false;

            if (user.name !== undefined) {
              const normalizedName = normalizeExternalString(user.name, { maxLength: 200 });
              if (normalizedName && normalizedName !== user.name) {
                nextData.name = normalizedName;
                changed = true;
              }
            }

            if (user.image !== undefined) {
              if (user.image === null || user.image === "") {
                if (user.image !== null) {
                  nextData.image = null;
                  changed = true;
                }
              } else if (typeof user.image === "string" && avatars.isBase64Image(user.image)) {
                try {
                  const userId = normalizeExternalString(context?.context?.session?.user?.id);
                  if (!userId) throw new Error("Could not determine the avatar owner");
                  nextData.image = await avatars.uploadBase64Avatar(userId, user.image);
                  changed = true;
                } catch (err) {
                  console.error("[auth databaseHook] avatar upload failed on update:", err);
                  throw err;
                }
              } else {
                const validUrl =
                  sanitizeExternalImageUrl(user.image) ?? sanitizeStoredImageUrl(user.image);
                if (!validUrl) {
                  nextData.image = null;
                  changed = true;
                } else if (avatars.isExternalImageUrl(validUrl)) {
                  try {
                    const userId = normalizeExternalString(context?.context?.session?.user?.id);
                    if (!userId) throw new Error("Could not determine the avatar owner");
                    nextData.image = await avatars.uploadUrlAvatar(userId, validUrl);
                    changed = true;
                  } catch (err) {
                    console.error("[auth databaseHook] avatar upload failed on update:", err);
                    throw err;
                  }
                } else if (validUrl !== user.image) {
                  nextData.image = validUrl;
                  changed = true;
                }
              }
            }

            if (user.termsAcceptedVersion === CURRENT_TERMS_VERSION) {
              nextData.termsAcceptedAt = new Date();
              changed = true;
            }

            if (changed) {
              return { data: nextData };
            }
          },
          after: async (user) => {
            if (!user.image) {
              try {
                await avatars.deleteAvatar(user.id);
              } catch (error) {
                console.error("[auth] avatar cleanup failed:", error);
              }
            }
          },
        },
        delete: {
          after: async (user) => {
            try {
              await avatars.deleteAvatar(user.id);
            } catch (err) {
              console.error("[auth] avatar cleanup failed after user deletion:", err);
            }
            try {
              await emails.sendAccountDeletedEmail(user.email, {
                first_name: user.name,
              });
            } catch (err) {
              console.error("[auth] Failed to send account deleted email:", err);
            }
          },
        },
      },
      session: {
        delete: {
          after: async (session) => {
            if (!onSessionRevoked) return;
            try {
              await onSessionRevoked({
                id: session.id,
                userId: session.userId,
              });
            } catch (err) {
              console.error("[auth] onSessionRevoked failed:", err);
            }
          },
        },
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url: _url, token }, _request) => {
        try {
          const resetUrl = `${appUrl}/verify-email/?token=${token}`;
          await emails.sendVerificationEmail(user.email, {
            name: user.name,
            url: resetUrl,
            expireMinutes: 60,
          });
        } catch (err) {
          console.error("[auth] Failed to send verification email:", err);
        }
      },
    },
    plugins: [
      i18n({
        translations: {
          ...locales,
          en: { ...locales.en, ...pluginLocaleOverrides.en },
          es: { ...locales.es, ...pluginLocaleOverrides.es },
          pt: { ...locales.pt, ...pluginLocaleOverrides.pt },
          "en-US": { ...locales.en, ...pluginLocaleOverrides.en },
          "es-ES": { ...locales.es, ...pluginLocaleOverrides.es },
          "pt-BR": { ...locales.pt, ...pluginLocaleOverrides.pt },
          "pt-PT": { ...locales.pt, ...pluginLocaleOverrides.pt },
        },
        defaultLocale: "pt",
        detection: ["cookie", "header"],
        localeCookie: "locale",
      }),
      dash(),
      admin(),
      inbox(),
      bearer(),
      jwt(),
      organizationReadPolicy(prisma),
      openAPI({
        path: "/reference",
      }),
      mcp({
        // Absolute Studio URLs — relative paths would redirect to the API host.
        loginPage: `${appUrl}/login`,
        consentPage: `${appUrl}/oauth/consent`,
        resource: config.mcpResourceUrl,
        // Prisma String[] cannot store null allowedScopes — declare explicitly.
        scopes: ["openid", "profile", "email", "offline_access"],
        // Primary + extras (e.g. prod auth issuing for both api + dev-api MCP).
        // CIMD clients only auto-link to clientRegistrationDefaultResources;
        // mcp() appends `resource`, so list extras here too.
        resources: [
          {
            identifier: config.mcpResourceUrl,
            name: "Hosanna MCP",
            allowedScopes: ["openid", "profile", "email", "offline_access"],
          },
          ...(config.mcpExtraResourceUrls ?? [])
            .filter((url) => url && url !== config.mcpResourceUrl)
            .map((identifier) => ({
              identifier,
              name: "Hosanna MCP",
              allowedScopes: ["openid", "profile", "email", "offline_access"],
            })),
        ],
        clientRegistrationDefaultResources: [
          config.mcpResourceUrl,
          ...(config.mcpExtraResourceUrls ?? []).filter(
            (url) => url && url !== config.mcpResourceUrl,
          ),
        ],
        // Keep DCR for ChatGPT / older clients; Claude prefers CIMD (below).
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: "infer",
      }),
      // Claude "published client identity" — client_id is an HTTPS metadata URL
      // (e.g. https://claude.ai/oauth/mcp-oauth-client-metadata). Advertises
      // client_id_metadata_document_supported; AS already includes auth method "none".
      cimd({
        fetchClientMetadataResource,
        metadataProfile: "mcp-2026-07-28",
      }),
      haveIBeenPwned(),
      sentinel({
        apiKey: config.betterAuthApiKey,
        security: resolveSentinelSecurity(config.authSentinel),
      }),
      withFirebaseAppCheckBypass(
        captcha({
          provider: "cloudflare-turnstile",
          secretKey: config.turnstileSecretKey,
        }),
        { projectNumber: config.firebaseProjectNumber },
      ),
      twoFactor({
        issuer: "Hosanna",

        otpOptions: {
          storeOTP: "hashed",
          sendOTP: async ({ user, otp }) => {
            try {
              await emails.sendOtpEmail(user.email, {
                name: user.name,
                otp,
                expireMinutes: 10,
              });
            } catch (err) {
              console.error("[auth] Failed to send 2FA OTP email:", err);
            }
          },
        },
      }),
      organization({
        organizationLimit: 1,
        membershipLimit: 500,
        teams: {
          enabled: true,
          maximumTeams: 50,
        },
        roles,
        sendInvitationEmail: async (data) => {
          try {
            const locale = await getOrgLocale(data.organization.id);
            const inviteUrl = `${appUrl}/accept-invitation/?id=${data.id}`;
            await emails.sendChurchInvitationEmail(data.email, {
              church_name: data.organization.name,
              inviter_name: data.inviter?.user?.name || "A church leader",
              invite_link: inviteUrl,
              roles: resolveRoles(data.role),
              locale,
            });
          } catch (err) {
            console.error("[auth] Failed to send church invitation email:", err);
          }
        },
        organizationHooks: {
          beforeAddMember: async ({ member }) => {
            const assigned = normalizeAssignedRoles(member.role);
            if (assigned.includes("owner")) {
              const existing = await prisma.member.count({
                where: { organizationId: member.organizationId },
              });
              if (existing > 0) {
                throw new Error("Owner is exclusive and cannot be added as a member role.");
              }
              return { data: { ...member, role: "owner" } };
            }
            return { data: { ...member, role: serializeAssignedRoles(assigned) } };
          },
          beforeUpdateMemberRole: async ({ member, newRole }) => {
            const previous = parseRoles(member.role);
            const assigned = normalizeAssignedRoles(newRole);

            if (assigned.includes("owner") && !previous.includes("owner")) {
              throw new Error("Owner is exclusive. Use ownership transfer instead.");
            }
            if (previous.includes("owner") && !assigned.includes("owner")) {
              throw new Error("Ownership must be transferred, not removed.");
            }
            if (can(member.role, "member.update") && !can(assigned, "member.update")) {
              const others = await countOtherMembersWithPermission(
                member.organizationId,
                member.id,
              );
              if (others === 0) {
                throw new Error("The last member manager cannot be demoted.");
              }
            }

            return { data: { role: serializeAssignedRoles(assigned) } };
          },
          beforeRemoveMember: async ({ member }) => {
            if (isOwner(member.role)) {
              throw new Error("Ownership must be transferred before removing the owner.");
            }
            if (can(member.role, "member.update")) {
              const others = await countOtherMembersWithPermission(
                member.organizationId,
                member.id,
              );
              if (others === 0) {
                throw new Error("The last member manager cannot be removed.");
              }
            }
          },
          beforeCreateInvitation: async ({ invitation, inviter }) => {
            const assigned = normalizeAssignedRoles(invitation.role);
            if (assigned.includes("owner")) {
              throw new Error("Owner is exclusive and cannot be invited.");
            }

            const inviterMember = await prisma.member.findFirst({
              where: { organizationId: invitation.organizationId, userId: inviter.id },
              select: { role: true },
            });
            if (!inviterMember || !canAssignRole(inviterMember.role, assigned)) {
              throw new Error("You cannot grant permissions you do not hold.");
            }

            return { data: { ...invitation, role: serializeAssignedRoles(assigned) } };
          },
          beforeAcceptInvitation: async ({ invitation }) => {
            if (parseRoles(invitation.role).includes("owner")) {
              throw new Error("Owner is exclusive and cannot be granted by invitation.");
            }
          },
          beforeCreateOrganization: async ({ organization, user: _user }) => {
            // Reserved for Studio isolated demo mode (`DEMO_ORG_SLUG`).
            const reservedSlugs = new Set(["hosanna-demo", "demo"]);
            const slug = (organization?.slug ?? "").toLowerCase();
            if (reservedSlugs.has(slug)) {
              throw new Error("This organization slug is reserved. Please choose another.");
            }
            const locale = (organization?.metadata?.["locale"] as string) || "pt-PT";
            return {
              data: {
                ...organization,
                metadata: {
                  description: (organization?.metadata?.["description"] as string) || "",
                  shortName:
                    (organization?.metadata?.["shortName"] as string) ||
                    organization.name
                      ?.split(/\s+/)
                      .map((word) => word[0])
                      .join("") ||
                    "",
                  settings: {
                    general: {
                      locale,
                      timezone: (organization?.metadata?.["timezone"] as string) || "Europe/Lisbon",
                      weekStartsOn: 1,
                    },
                    services: {
                      defaultDurations: {
                        sermon: 2300,
                        song: 210,
                      },
                      usualStartTime: "10:00",
                      showNotes: true,
                      showServiceDuration: true,
                      autoSave: true,
                    },
                    appearance: {
                      accentColor: "#44e0ff",
                      showBranding: true,
                    },
                  },
                },
              },
            };
          },
          afterCreateOrganization: async ({ organization, user }: any) => {
            if (organization?.id && user?.id && prisma?.organizationAgreement) {
              try {
                await prisma.organizationAgreement.create({
                  data: {
                    organizationId: organization.id,
                    agreementType: "dpa",
                    version: CURRENT_DPA_VERSION,
                    acceptedByUserId: user.id,
                    acceptedAt: new Date(),
                  },
                });
              } catch (err) {
                console.error(
                  "[auth] Failed to record DPA agreement on organization creation:",
                  err,
                );
              }
            }
            if (!organization?.id || !user?.id) return;

            try {
              const meta =
                typeof organization.metadata === "string"
                  ? JSON.parse(organization.metadata)
                  : organization.metadata;
              const locale = meta?.settings?.general?.locale ?? meta?.locale;
              const existing = await prisma.responsibilityDefinition.count({
                where: { orgId: organization.id },
              });
              if (existing === 0) {
                await prisma.responsibilityDefinition.createMany({
                  data: defaultResponsibilityDefinitions(locale).map((row) => ({
                    orgId: organization.id,
                    ...row,
                  })),
                });
              }
            } catch (err) {
              console.error("[auth] Failed to seed responsibility definitions:", err);
            }

            try {
              const existingOrganization = await prisma.organization.findUnique({
                where: { id: organization.id },
                select: { stripeCustomerId: true },
              });
              if (!existingOrganization) return;

              const existingSubscription = await prisma.subscription.findFirst({
                where: { referenceId: organization.id },
                select: { id: true },
              });
              if (existingSubscription) return;

              const customerId =
                existingOrganization.stripeCustomerId ??
                (
                  await stripeClient.customers.create(
                    {
                      email: user.email,
                      name: organization.name,
                      metadata: {
                        customerType: "organization",
                        organizationId: organization.id,
                      },
                    },
                    { idempotencyKey: `org-customer-${organization.id}` },
                  )
                ).id;

              if (!existingOrganization.stripeCustomerId) {
                await prisma.organization.update({
                  where: { id: organization.id },
                  data: { stripeCustomerId: customerId },
                });
              }

              await stripeClient.subscriptions.create(
                {
                  customer: customerId,
                  items: [{ price: CLOUD_MONTHLY_PRICE_ID }],
                  trial_period_days: 14,
                  trial_settings: {
                    end_behavior: { missing_payment_method: "cancel" },
                  },
                  metadata: { hosannaTrialOrigin: "organization_creation" },
                },
                { idempotencyKey: `org-trial-${organization.id}` },
              );
            } catch (err) {
              console.error("[auth] Failed to start organization trial:", err);
            }
          },
          afterUpdateOrganization: async ({ organization }) => {
            if (organization && !organization.logo) {
              try {
                await avatars.deleteOrganizationLogo(organization.id);
              } catch (error) {
                console.error("[auth] organization logo cleanup failed:", error);
              }
            }
          },

          afterDeleteOrganization: async ({ organization }) => {
            console.info(
              JSON.stringify({
                event: "org.deleted",
                entityType: "organization",
                entityId: organization.id,
                timestamp: new Date().toISOString(),
              }),
            );
          },

          afterAddMember: async ({ member, user, organization }) => {
            try {
              const locale = await getOrgLocale(organization.id);
              await emails.sendWelcomeEmail(user.email, {
                first_name: user.name,
                organizationName: organization.name,
                dashboardUrl: studioUrl,
                locale,
              });
            } catch (err) {
              console.error("[auth] Failed to send welcome email:", err);
            }

            notifyOrg({
              organizationId: organization.id,
              roles: ["owner", "admin", "org.admin"],
              type: "org.new_member",
              title: t(defaultLocale, "notification.new_member_title"),
              description: t(defaultLocale, "notification.new_member_description", {
                name: user.name,
              }),
            });

            auditRoleChange("member.roles.changed", {
              organizationId: organization.id,
              memberId: member.id,
              userId: user.id,
              roles: member.role,
            });
            await invalidateRoleCaches();
          },

          afterUpdateMemberRole: async ({ member, previousRole, user, organization }) => {
            const added = parseRoles(member.role).filter(
              (role) => !parseRoles(previousRole).includes(role),
            );
            const removed = parseRoles(previousRole).filter(
              (role) => !parseRoles(member.role).includes(role),
            );

            auditRoleChange("member.roles.changed", {
              organizationId: organization.id,
              memberId: member.id,
              userId: user.id,
              roles: member.role,
              previousRoles: previousRole,
            });

            try {
              const locale = await getOrgLocale(organization.id);
              if (can(member.role, "member.update") && !can(previousRole, "member.update")) {
                await emails.sendPromotedToAdminEmail(user.email, {
                  first_name: user.name,
                  church_name: organization.name,
                  workspace_settings_url: `${studioUrl}/${organization.slug}/settings`,
                  locale,
                });
              } else {
                await emails.sendRoleChangedEmail(user.email, {
                  first_name: user.name,
                  church_name: organization.name,
                  new_role: parseRoles(member.role).join(" + "),
                  roles: parseRoles(member.role),
                  added_roles: added,
                  removed_roles: removed,
                  locale,
                });
              }
            } catch (err) {
              console.error("[auth] Failed to send member role updated email:", err);
            } finally {
              await invalidateRoleCaches();
            }
          },

          afterAcceptInvitation: async ({ member }) => {
            const normalized = serializeAssignedRoles(member.role);
            if (normalized !== member.role) {
              await prisma.member.update({
                where: { id: member.id },
                data: { role: normalized },
              });
            }
            auditRoleChange("member.roles.changed", {
              organizationId: member.organizationId,
              memberId: member.id,
              userId: member.userId,
              roles: normalized,
            });
            await invalidateRoleCaches();
          },

          afterRemoveMember: async ({ member, user, organization }) => {
            try {
              const locale = await getOrgLocale(organization.id);
              await emails.sendRemovedFromChurchEmail(user.email, {
                first_name: user.name,
                church_name: organization.name,
                locale,
              });
            } catch (err) {
              console.error("[auth] Failed to send removed from church email:", err);
            } finally {
              auditRoleChange("member.roles.changed", {
                organizationId: organization.id,
                memberId: member.id,
                userId: user.id,
                roles: "",
              });
              await invalidateRoleCaches();
            }
          },
        },
      }),
      stripe({
        stripeClient,
        stripeWebhookSecret: config.stripeWebhookSecret,
        createCustomerOnSignUp: false,
        subscription: {
          enabled: true,
          plans: [
            {
              name: "cloud",
              priceId: CLOUD_MONTHLY_PRICE_ID,
              annualDiscountPriceId: "price_1UB1xcRpLrnXO63soQj5HG4Y",
              freeTrial: {
                days: 14,
                onTrialStart: async (subscription) => {
                  try {
                    const { churchName, recipients, locale } = await getOrgRecipientsWithLocale(
                      subscription.referenceId,
                      ["owner"],
                    );
                    await Promise.all(
                      recipients.map((r) =>
                        emails.sendTrialStartedEmail(r.email, {
                          first_name: r.name,
                          church_name: churchName,
                          plan: subscription.plan,
                          locale,
                        }),
                      ),
                    );
                  } catch (err) {
                    console.error("[auth] Failed to send trial started email:", err);
                  }
                  notifyOrg({
                    organizationId: subscription.referenceId,
                    roles: ["owner"],
                    type: "billing.trial_started",
                    title: t(defaultLocale, "notification.trial_started_title"),
                    description: t(defaultLocale, "notification.trial_started_description"),
                  });
                },
                onTrialEnd: async ({ subscription }) => {
                  try {
                    const { churchName, recipients, locale } = await getOrgRecipientsWithLocale(
                      subscription.referenceId,
                      ["owner"],
                    );
                    await Promise.all(
                      recipients.map((r) =>
                        emails.sendTrialEndedEmail(r.email, {
                          first_name: r.name,
                          church_name: churchName,
                          plan: subscription.plan,
                          locale,
                        }),
                      ),
                    );
                  } catch (err) {
                    console.error("[auth] Failed to send trial ended email:", err);
                  }
                  notifyOrg({
                    organizationId: subscription.referenceId,
                    roles: ["owner"],
                    type: "billing.trial_ended",
                    title: t(defaultLocale, "notification.trial_ended_title"),
                    description: t(defaultLocale, "notification.trial_ended_description"),
                  });
                },
                onTrialExpired: async (subscription) => {
                  try {
                    const { churchName, recipients, locale } = await getOrgRecipientsWithLocale(
                      subscription.referenceId,
                      ["owner"],
                    );
                    await Promise.all(
                      recipients.map((r) =>
                        emails.sendTrialExpiredEmail(r.email, {
                          first_name: r.name,
                          church_name: churchName,
                          plan: subscription.plan,
                          locale,
                        }),
                      ),
                    );
                  } catch (err) {
                    console.error("[auth] Failed to send trial expired email:", err);
                  }
                  notifyOrg({
                    organizationId: subscription.referenceId,
                    roles: ["owner"],
                    type: "billing.trial_expired",
                    title: t(defaultLocale, "notification.trial_expired_title"),
                    description: t(defaultLocale, "notification.trial_expired_description"),
                  });
                },
              },
            },
          ],
          onSubscriptionCreated: async ({ subscription, stripeSubscription, plan }) => {
            if (stripeSubscription.metadata.hosannaTrialOrigin !== "organization_creation") return;

            try {
              const { churchName, recipients, locale } = await getOrgRecipientsWithLocale(
                subscription.referenceId,
                ["owner"],
              );
              await Promise.all(
                recipients.map((recipient) =>
                  emails.sendTrialStartedEmail(recipient.email, {
                    first_name: recipient.name,
                    church_name: churchName,
                    plan: plan.name,
                    locale,
                  }),
                ),
              );
              notifyOrg({
                organizationId: subscription.referenceId,
                roles: ["owner"],
                type: "billing.trial_started",
                title: t(defaultLocale, "notification.trial_started_title"),
                description: t(defaultLocale, "notification.trial_started_description"),
              });
            } catch (err) {
              console.error("[auth] Failed to notify org after card-less trial started:", err);
            }
          },
          getCheckoutSessionParams: async () => ({
            params: {
              allow_promotion_codes: true,
              consent_collection: {
                terms_of_service: "required",
              },
              mode: "subscription",
            },
          }),
          authorizeReference: async ({ user, referenceId, action }) => {
            if (action === "list-subscription") {
              return isOrgMember(user.id, referenceId);
            }
            return isOrgOwner(user.id, referenceId);
          },
          onSubscriptionComplete: async ({ event, subscription, plan }) => {
            try {
              if (event.type === "checkout.session.completed") {
                const checkoutSession = event.data.object as Stripe.Checkout.Session;
                if (checkoutSession.consent?.terms_of_service === "accepted") {
                  const owner = await prisma.member.findFirst({
                    where: {
                      organizationId: subscription.referenceId,
                      ...whereMemberHasAnyRole("owner"),
                    },
                    select: { userId: true },
                  });
                  if (owner) {
                    await prisma.user.update({
                      where: { id: owner.userId },
                      data: {
                        termsAcceptedAt: new Date(checkoutSession.created * 1000),
                        termsAcceptedVersion: CURRENT_TERMS_VERSION,
                      },
                    });
                    if (prisma?.organizationAgreement) {
                      await prisma.organizationAgreement.upsert({
                        where: {
                          organizationId_agreementType_version: {
                            organizationId: subscription.referenceId,
                            agreementType: "dpa",
                            version: CURRENT_DPA_VERSION,
                          },
                        },
                        update: {
                          acceptedByUserId: owner.userId,
                          acceptedAt: new Date(checkoutSession.created * 1000),
                        },
                        create: {
                          organizationId: subscription.referenceId,
                          agreementType: "dpa",
                          version: CURRENT_DPA_VERSION,
                          acceptedByUserId: owner.userId,
                          acceptedAt: new Date(checkoutSession.created * 1000),
                        },
                      });
                    }
                  }
                }
              }
              const { churchName, recipients, locale } = await getOrgRecipientsWithLocale(
                subscription.referenceId,
                ["owner", "admin", "org.admin"],
              );
              await Promise.all(
                recipients.map((r) =>
                  emails.sendSubscribedEmail(r.email, {
                    first_name: r.name,
                    church_name: churchName,
                    plan: plan.name,
                    locale,
                  }),
                ),
              );
              notifyOrg({
                organizationId: subscription.referenceId,
                roles: ["owner", "admin", "org.admin"],
                type: "billing.subscribed",
                title: t(defaultLocale, "notification.subscribed_title"),
                description: t(defaultLocale, "notification.subscribed_description", {
                  plan: plan.name,
                }),
              });
            } catch (err) {
              console.error("[auth] Failed to notify org after subscription complete:", err);
            }
          },
          onSubscriptionCancel: async ({ subscription, event: _event }) => {
            try {
              const { churchName, recipients, locale } = await getOrgRecipientsWithLocale(
                subscription.referenceId,
                ["owner", "admin", "org.admin"],
              );
              await Promise.all(
                recipients.map((r) =>
                  emails.sendCanceledEmail(r.email, {
                    first_name: r.name,
                    church_name: churchName,
                    plan: subscription.plan,
                    locale,
                  }),
                ),
              );
              notifyOrg({
                organizationId: subscription.referenceId,
                roles: ["owner", "admin", "org.admin"],
                type: "billing.canceled",
                title: t(defaultLocale, "notification.canceled_title"),
                description: t(defaultLocale, "notification.canceled_description"),
              });
            } catch (err) {
              console.error("[auth] Failed to notify org after subscription cancel:", err);
            }
          },
        },
        organization: {
          enabled: true,
        },
      }),
    ],
    ...shared,
    user: {
      changeEmail: {
        enabled: true,
        sendChangeEmailConfirmation: async (
          {
            user,
            newEmail,
            url,
            token: _token,
          }: { user: any; newEmail: string; url: string; token: string },
          _request?: any,
        ) => {
          try {
            await emails.sendChangeEmailVerificationEmail(newEmail, {
              first_name: user.name,
              new_email: newEmail,
              confirm_email_link: url,
            });
          } catch (err) {
            console.error("[auth] Failed to send change email confirmation:", err);
          }
        },
      },
      additionalFields: {
        metadata: {
          type: "string",
          required: false,
        },
        termsAcceptedVersion: {
          type: "string",
          required: false,
          input: true,
        },
        termsAcceptedAt: {
          type: "date",
          required: false,
          input: false,
          returned: false,
        },
      },
    },
    // Link Google to an existing user with the same verified email (covers
    // orphan users left when account.create failed on required `issuer`).
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
        // Local email may be unverified after a partial sign-up failure.
        requireLocalEmailVerified: false,
      },
    },
    socialProviders: {
      google: {
        clientId: config.googleClientId,
        clientSecret: config.googleClientSecret,
        mapProfileToUser: (profile) => ({ ...normalizeGoogleProfile(profile) }),
      },
    },
  });
}

export function resolveSentinelSecurity(authSentinel?: boolean): SecurityOptions {
  return {
    ...(authSentinel
      ? {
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
        }
      : {
          botBlocking: false,
          credentialStuffing: {
            enabled: false,
          },
          freeTrialAbuse: {
            enabled: false,
          },
          suspiciousIpBlocking: false,
        }),
    emailValidation: {
      enabled: true,
      strictness: "medium",
      action: "challenge",
    },
    emailNormalization: {
      enabled: true,
    },
  };
}

/**
 * Shared Better Auth factory.
 *
 * - `mode: "full"` (default) — auth app HTTP handler (mail, Stripe, Google, MCP, …)
 * - `mode: "slim"` — API resource server (getSession + inbox notify + JWKS)
 */
// Explicit `any` — Better Auth's inferred instance type is too large / non-portable for declaration emit.
export function createAuth(options: CreateAuthOptions): any {
  if (options.mode === "slim") {
    return createSlimAuth(options);
  }
  return createFullAuth(options);
}

export type HosannaAuth = any;
