// SPDX-License-Identifier: AGPL-3.0-only
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import type { FcmConfig, FcmMessage, FcmSendResult, PushDeviceTarget } from "../types.js";

type FcmSender = (target: PushDeviceTarget, message: FcmMessage) => Promise<void>;

function normalizePrivateKey(privateKey: string): string {
  return privateKey.includes("\\n") ? privateKey.replace(/\\n/g, "\n") : privateKey;
}

function createAdminSender(config: FcmConfig): FcmSender {
  return async (target, message) => {
    const { projectId, clientEmail, privateKey } = config;
    if (!projectId || !clientEmail || !privateKey) {
      throw new Error("FCM is not configured.");
    }

    const appName = `hosanna-notifications-${projectId}`;
    const app =
      getApps().find((candidate) => candidate.name === appName) ??
      initializeApp(
        {
          credential: cert({
            projectId,
            clientEmail,
            privateKey: normalizePrivateKey(privateKey),
          }),
          projectId,
        },
        appName,
      );

    await getMessaging(app).send({
      ...target,
      notification: { title: message.title, body: message.body },
      ...(message.data ? { data: message.data } : {}),
      android: { priority: "high" },
      apns: { payload: { aps: { sound: "default" } } },
    });
  };
}

function errorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  return typeof error.code === "string" ? error.code : undefined;
}

const invalidTargetCodes = new Set([
  "messaging/invalid-recipient",
  "messaging/invalid-registration-token",
  "messaging/registration-token-not-registered",
]);

export function createFcmClient(config: FcmConfig, sender = createAdminSender(config)) {
  async function sendFcmToTarget(
    target: PushDeviceTarget,
    message: FcmMessage,
  ): Promise<FcmSendResult> {
    if (!config.projectId) {
      return { ok: false, invalidToken: false, error: "FCM not configured." };
    }

    try {
      await sender(target, message);
      return { ok: true, invalidToken: false };
    } catch (error) {
      const code = errorCode(error);
      const invalidToken = code !== undefined && invalidTargetCodes.has(code);
      const details = error instanceof Error ? error.message : String(error);
      console.error("[fcm] Send failed:", error);
      return { ok: false, invalidToken, error: details };
    }
  }

  return { sendFcmToTarget };
}

export type FcmClient = ReturnType<typeof createFcmClient>;
