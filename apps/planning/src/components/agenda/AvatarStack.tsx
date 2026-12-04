/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useAuth } from "@/src/contexts/AuthContext";
import { useI18n } from "@/src/lib/i18n";
import type { Assignee } from "@hosanna/workspace-data/types";
import { getAvatarGradient, getInitials } from "@hosanna/ui";
import React, { useMemo } from "react";

interface AvatarStackProps {
  assignees: Assignee[];
  max?: number;
  size?: "sm" | "md";
}

interface AvatarEntry {
  key: string;
  name: string;
  avatarUrl?: string;
  member: boolean;
}

export const AvatarStack: React.FC<AvatarStackProps> = ({ assignees, max = 4, size = "sm" }) => {
  const { t } = useI18n();
  const { organization } = useAuth();
  const memberById = useMemo(
    () => new Map((organization?.members ?? []).map((member) => [member.id, member])),
    [organization?.members],
  );
  const entries: AvatarEntry[] = assignees.flatMap((assignee): AvatarEntry[] => {
    if (assignee.type === "external") {
      return [{ key: `external:${assignee.name}`, name: assignee.name, member: false }];
    }
    const record = memberById.get(assignee.memberId);
    if (!record) return [];
    return [
      {
        key: `member:${assignee.memberId}`,
        name: record.user.name,
        avatarUrl: record.user.image ?? undefined,
        member: true,
      },
    ];
  });
  const dim = size === "sm" ? "w-7 h-7 text-[10px]" : "w-9 h-9 text-xs";
  const visible = entries.slice(0, max);
  const overflow = entries.length - visible.length;

  if (entries.length === 0) {
    return (
      <span className="text-[11px] font-semibold italic text-slate-400 dark:text-slate-500">
        {t("agenda.unassigned")}
      </span>
    );
  }

  if (entries.length === 1) {
    const entry = entries[0]!;
    return (
      <div className="flex items-center gap-2">
        <div
          title={entry.name}
          className={`${dim} flex shrink-0 items-center justify-center rounded-full ring-2 ${
            entry.member ? "ring-green-600" : "ring-gray-600"
          } bg-linear-to-tr font-extrabold text-white dark:ring-slate-900 ${getAvatarGradient(entry.name)}`}
        >
          {entry.avatarUrl ? (
            <img
              src={entry.avatarUrl}
              alt={entry.name}
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            getInitials(entry.name)
          )}
        </div>
        <span className="min-w-0 truncate text-xs font-bold text-m3-text">{entry.name}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((entry) => (
        <div
          key={entry.key}
          title={entry.name}
          className={`${dim} flex shrink-0 items-center justify-center rounded-full ring-2 ${
            entry.member ? "ring-green-600" : "ring-gray-600"
          } bg-linear-to-tr font-extrabold text-white dark:ring-slate-900 ${getAvatarGradient(entry.name)}`}
        >
          {entry.avatarUrl ? (
            <img
              src={entry.avatarUrl}
              alt={entry.name}
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            getInitials(entry.name)
          )}
        </div>
      ))}
      {overflow > 0 && (
        <div
          className={`${dim} flex shrink-0 items-center justify-center rounded-full ring-2 ring-white bg-slate-100 font-extrabold text-slate-500 dark:bg-slate-800 dark:ring-slate-900`}
        >
          +{overflow}
        </div>
      )}
    </div>
  );
};
