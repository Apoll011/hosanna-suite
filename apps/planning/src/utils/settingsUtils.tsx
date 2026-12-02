/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TranslationKey } from "@/src/lib/i18n";

type TranslateFn = (key: TranslationKey, vars?: Record<string, string | number>) => string;

const ROLE_LABEL_KEYS: Record<string, TranslationKey> = {
  owner: "settings.roles.owner",
  admin: "settings.roles.admin",
  "org.admin": "settings.roles.orgAdmin",
  "org.member": "settings.roles.orgMember",
  "org.member-viewer": "settings.roles.orgMemberViewer",
  "org.inviter": "settings.roles.orgInviter",
  "team.viewer": "settings.roles.teamViewer",
  "team.editor": "settings.roles.teamEditor",
  "team.manager": "settings.roles.teamManager",
  "music.contributor": "settings.roles.musicContributor",
  "music.editor": "settings.roles.musicEditor",
  "music.librarian": "settings.roles.musicLibrarian",
  "planning.participant": "settings.roles.planningParticipant",
  "planning.coordinator": "settings.roles.planningCoordinator",
  "planning.administrator": "settings.roles.planningAdministrator",
  "platform.ai-user": "settings.roles.platformAiUser",
  "platform.notifier": "settings.roles.platformNotifier",
  teamleader: "settings.roles.teamLeader",
  team_leader: "settings.roles.teamLeader",
  leader: "settings.roles.teamLeader",
  editor: "settings.roles.editor",
  musician: "settings.roles.musician",
  member: "settings.roles.member",
  guest: "settings.roles.guest",
};

export const getRoleLabel = (role: string, t?: TranslateFn) => {
  const tokens = role
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);
  const labels = tokens.map((token) => {
    const key = ROLE_LABEL_KEYS[token] ?? ROLE_LABEL_KEYS[token.toLowerCase()];
    return key ? (t ? t(key) : token) : token;
  });

  if (labels.length > 0) return labels.join(" + ");
  return t ? t("settings.roles.orgMember") : "Membro";
};

export const compressImage = (file: File, maxWidth = 800, quality = 0.8): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Failed to get 2d context"));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};
