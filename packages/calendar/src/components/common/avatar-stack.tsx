// SPDX-License-Identifier: AGPL-3.0-only
import React from "react";
import {
  assigneeAvatarUrl,
  assigneeName,
  type Assignee,
  type IUser,
} from "../../interfaces";
import { getAvatarGradient, getInitials } from "../../utils/icon-map";

interface AvatarStackProps {
  assignees: Assignee[];
  usersById?: Map<string, IUser>;
  max?: number;
  size?: "sm" | "md";
  unassignedLabel?: string;
}

export const AvatarStack: React.FC<AvatarStackProps> = ({
  assignees,
  usersById,
  max = 4,
  size = "sm",
  unassignedLabel = "Unassigned",
}) => {
  const dim = size === "sm" ? "w-7 h-7 text-[10px]" : "w-9 h-9 text-xs";
  const resolved = assignees
    .map((assignee) => ({
      assignee,
      name: assigneeName(assignee, usersById),
      avatarUrl: assigneeAvatarUrl(assignee, usersById),
    }))
    .filter((entry) => entry.name.length > 0);
  const visible = resolved.slice(0, max);
  const overflow = resolved.length - visible.length;

  if (resolved.length === 0) {
    return (
      <span className="text-[11px] font-semibold text-m3-secondary italic">{unassignedLabel}</span>
    );
  }

  if (resolved.length === 1) {
    const entry = resolved[0];
    return (
      <div className="flex items-center gap-2">
        <div
          title={entry.name}
          className={`${dim} rounded-full ring-2 ${
            entry.assignee.type === "member" ? "ring-green-600" : "ring-gray-400"
          } dark:ring-slate-900 flex items-center justify-center font-extrabold text-white shrink-0 bg-gradient-to-tr ${getAvatarGradient(
            entry.name,
          )}`}
        >
          {entry.avatarUrl ? (
            <img
              src={entry.avatarUrl}
              alt={entry.name}
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            getInitials(entry.name)
          )}
        </div>
        <span className="text-xs font-bold text-m3-text truncate min-w-0">{entry.name}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((entry, idx) => (
        <div
          key={entry.assignee.type === "member" ? entry.assignee.memberId : idx}
          title={entry.name}
          className={`${dim} rounded-full ring-2 ${
            entry.assignee.type === "member" ? "ring-green-600" : "ring-gray-400"
          } dark:ring-slate-900 flex items-center justify-center font-extrabold text-white shrink-0 bg-gradient-to-tr ${getAvatarGradient(
            entry.name,
          )}`}
        >
          {entry.avatarUrl ? (
            <img
              src={entry.avatarUrl}
              alt={entry.name}
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            getInitials(entry.name)
          )}
        </div>
      ))}
      {overflow > 0 && (
        <div
          className={`${dim} rounded-full ring-2 ring-white dark:ring-slate-900 flex items-center justify-center font-extrabold text-slate-500 bg-slate-100 dark:bg-slate-800 shrink-0`}
        >
          +{overflow}
        </div>
      )}
    </div>
  );
};
