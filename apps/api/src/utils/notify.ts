// SPDX-License-Identifier: AGPL-3.0-only
import type { DispatchInput } from "@hosanna/notifications";
import { roles } from "@hosanna/auth";
import {
  dispatchAuthNotification,
  type AuthNotificationRequest,
  type AuthNotificationResult,
} from "../lib/authNotifications.js";

type OrgRole = keyof typeof roles;

export interface OrgNotifyPayload {
  organizationId: string;
  roles?: OrgRole[];
  type: string;
  title: string;
  description?: string;
  href?: string;
  data?: Record<string, string>;
}

export interface UserNotifyPayload {
  userId: string;
  type: string;
  title: string;
  description?: string;
  href?: string;
  data?: Record<string, string>;
}

function requestForDispatchInput(payload: DispatchInput): AuthNotificationRequest {
  const body = payload.body ?? payload.description;
  return {
    ...(payload.userId ? { userId: payload.userId } : {}),
    ...(payload.userIds ? { userIds: payload.userIds } : {}),
    ...(payload.organizationId ? { organizationId: payload.organizationId } : {}),
    ...(payload.teamId ? { teamId: payload.teamId } : {}),
    ...(payload.teamIds ? { teamIds: payload.teamIds } : {}),
    ...(payload.roles ? { roles: payload.roles } : {}),
    type: payload.type,
    title: payload.title,
    ...(body != null ? { body } : {}),
    ...(payload.href != null ? { href: payload.href } : {}),
    ...(payload.data != null ? { data: payload.data } : {}),
    channels: payload.channels ?? ["inbox"],
    ...(payload.push ? { push: payload.push } : {}),
    ...(payload.email ? { email: payload.email } : {}),
  };
}

function deliveredChannels(result: AuthNotificationResult): number {
  return (result.inbox?.created ?? 0) + (result.push?.sent ?? 0) + (result.email?.sent ?? 0);
}

export async function inboxNotify(payload: DispatchInput): Promise<{ count: number }> {
  const result = await dispatchAuthNotification(requestForDispatchInput(payload));
  return { count: result.inbox?.created ?? 0 };
}

export async function notifyOrg(payload: OrgNotifyPayload): Promise<void> {
  try {
    await dispatchAuthNotification({
      organizationId: payload.organizationId,
      roles: payload.roles,
      type: payload.type,
      title: payload.title,
      body: payload.description,
      href: payload.href,
      ...(payload.data ? { data: payload.data } : {}),
    });
  } catch (err) {
    console.error("[notify] org notification failed:", err);
  }
}

export async function notifyUser(payload: UserNotifyPayload): Promise<void> {
  try {
    await dispatchAuthNotification({
      userId: payload.userId,
      type: payload.type,
      title: payload.title,
      body: payload.description,
      href: payload.href,
      ...(payload.data ? { data: payload.data } : {}),
    });
  } catch (err) {
    console.error("[notify] user notification failed:", err);
  }
}

/**
 * Like `notifyUser`, but rejects when no channel accepted the message. Used by
 * the manual assignment-request flow so the caller can report a real failure
 * instead of a silent no-op.
 */
export async function notifyUserStrict(payload: UserNotifyPayload): Promise<void> {
  const result = await dispatchAuthNotification({
    userId: payload.userId,
    type: payload.type,
    title: payload.title,
    body: payload.description,
    href: payload.href,
    ...(payload.data ? { data: payload.data } : {}),
  });
  const delivered = (result.recipientCount ?? 0) > 0 && deliveredChannels(result) > 0;
  if (!delivered) {
    throw new Error("Assignment request could not be delivered to any channel.");
  }
}
