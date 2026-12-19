// SPDX-License-Identifier: AGPL-3.0-only
import { roles } from "@hosanna/auth";
import { z } from "zod";

const ORG_ROLES = Object.keys(roles) as [string, ...string[]];

const fcmMessageSchema = z
  .object({
    title: z.string().min(1).max(255).optional(),
    body: z.string().min(1).max(1000).optional(),
    data: z.record(z.string(), z.string().max(1000)).optional(),
  })
  .refine((m) => m.title !== undefined || m.body !== undefined || m.data !== undefined, {
    message: "push/fcm message cannot be empty.",
  });

export const createNotificationSchema = z
  .object({
    userId: z.string().min(1).optional(),
    userIds: z.array(z.string().min(1)).min(1).optional(),
    organizationId: z.string().min(1).optional(),
    teamId: z.string().min(1).optional(),
    teamIds: z.array(z.string().min(1)).min(1).optional(),
    roles: z
      .array(z.enum(ORG_ROLES as [string, ...string[]]))
      .min(1)
      .optional(),
    type: z.string().min(1).max(128),
    title: z.string().min(1).max(255),
    description: z.string().max(1000).optional(),
    body: z.string().max(1000).optional(),
    href: z.string().min(1).max(2048).optional(),
    data: z.record(z.string(), z.string().max(1000)).optional(),
    channel: z.enum(["inbox", "push", "both"]).optional(),
    channels: z
      .array(z.enum(["inbox", "push", "email"]))
      .min(1)
      .optional(),
    fcm: fcmMessageSchema.optional(),
    push: fcmMessageSchema.optional(),
    email: z
      .object({
        subject: z.string().min(1).max(255).optional(),
        template: z.string().min(1).max(128).optional(),
        variables: z.record(z.string(), z.unknown()).optional(),
        html: z.string().optional(),
        text: z.string().optional(),
      })
      .optional(),
  })
  .refine(
    (data) => {
      const hasOrg = Boolean(data.organizationId);
      const hasDirectOrTeam = Boolean(
        data.userId || data.userIds?.length || data.teamId || data.teamIds?.length,
      );
      if (hasOrg && hasDirectOrTeam) return false;
      return hasOrg || hasDirectOrTeam;
    },
    {
      message: "Provide organizationId, or one or more user/team targets.",
      path: ["userId"],
    },
  )
  .refine((data) => !data.roles || !!(data.organizationId || data.teamId || data.teamIds?.length), {
    message: "roles can only be used together with organizationId, teamId, or teamIds.",
    path: ["roles"],
  });
