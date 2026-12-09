/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Badge } from "@hosanna/ui";
import {
  ArrowRight,
  BookOpen,
  FileText,
  Megaphone,
  MessageSquare,
  Music,
  StickyNote,
} from "lucide-react";
import React from "react";
import { useLogosI18n } from "../../host";
import {
  formatServiceDuration,
  type ServiceProposalDiff,
  type ServiceElementField,
} from "../serviceDiff";

type ElementTone = {
  chip: string;
  icon: React.ComponentType<{ className?: string }>;
};

const ELEMENT_TONE: Record<string, ElementTone> = {
  song: { chip: "bg-m3-primary/12 text-m3-primary", icon: Music },
  welcome: { chip: "bg-sky-500/12 text-sky-700 dark:text-sky-400", icon: FileText },
  scripture: { chip: "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-400", icon: BookOpen },
  message: { chip: "bg-amber-500/12 text-amber-700 dark:text-amber-400", icon: MessageSquare },
  announcement: {
    chip: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
    icon: Megaphone,
  },
  custom: { chip: "bg-m3-hover text-m3-secondary", icon: FileText },
};

const ROW_TONE: Record<string, string> = {
  added: "border-l-m3-success bg-m3-success/5",
  modified: "border-l-m3-warning bg-m3-warning/5",
  removed: "border-l-m3-danger bg-m3-danger/5",
  unchanged: "border-l-transparent",
};

const STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  added: "success",
  modified: "warning",
  removed: "danger",
  unchanged: "neutral",
};

function elementTypeLabel(type: string, t: (key: string) => string): string {
  switch (type) {
    case "song":
      return t("ai.chat.proposals.serviceElementSong");
    case "welcome":
      return t("ai.chat.proposals.serviceElementWelcome");
    case "scripture":
      return t("ai.chat.proposals.serviceElementScripture");
    case "message":
      return t("ai.chat.proposals.serviceElementMessage");
    case "announcement":
      return t("ai.chat.proposals.serviceElementAnnouncement");
    default:
      return t("ai.chat.proposals.serviceElementCustom");
  }
}

function statusLabel(status: string, t: (key: string) => string): string {
  switch (status) {
    case "added":
      return t("ai.chat.proposals.serviceStatusAdded");
    case "modified":
      return t("ai.chat.proposals.serviceStatusModified");
    case "removed":
      return t("ai.chat.proposals.serviceStatusRemoved");
    default:
      return t("ai.chat.proposals.serviceStatusUnchanged");
  }
}

function fieldLabel(field: ServiceElementField, t: (key: string) => string): string {
  switch (field) {
    case "type":
      return t("ai.chat.proposals.serviceFieldType");
    case "title":
      return t("ai.chat.proposals.serviceFieldTitle");
    case "songId":
      return t("ai.chat.proposals.serviceFieldSong");
    case "content":
      return t("ai.chat.proposals.serviceFieldContent");
    case "passage":
      return t("ai.chat.proposals.serviceFieldPassage");
    case "notes":
      return t("ai.chat.proposals.serviceFieldNotes");
    case "duration":
      return t("ai.chat.proposals.serviceFieldDuration");
  }
}

export const ServiceProposalCounts: React.FC<{
  diff: ServiceProposalDiff;
  className?: string;
}> = ({ diff, className = "" }) => {
  const { t, tc } = useLogosI18n();
  const itemChanges = diff.counts.added + diff.counts.modified + diff.counts.removed;
  const metaChanges = diff.reordered || diff.nameChanged || diff.notesChanged;

  if (itemChanges === 0 && !metaChanges) {
    return (
      <span className={`text-[11px] font-medium text-m3-secondary ${className}`}>
        {t("ai.chat.proposals.serviceNoItemChanges")}
      </span>
    );
  }

  return (
    <span className={`flex flex-wrap items-center gap-1 ${className}`}>
      {diff.counts.added > 0 && (
        <Badge variant="success">
          {tc("ai.chat.proposals.serviceCountAdded", diff.counts.added)}
        </Badge>
      )}
      {diff.counts.modified > 0 && (
        <Badge variant="warning">
          {tc("ai.chat.proposals.serviceCountModified", diff.counts.modified)}
        </Badge>
      )}
      {diff.counts.removed > 0 && (
        <Badge variant="danger">
          {tc("ai.chat.proposals.serviceCountRemoved", diff.counts.removed)}
        </Badge>
      )}
      {diff.reordered && (
        <span className="text-[10.5px] font-medium text-m3-secondary">
          {t("ai.chat.proposals.serviceReordered")}
        </span>
      )}
      {diff.nameChanged && (
        <span className="text-[10.5px] font-medium text-m3-secondary">
          {t("ai.chat.proposals.serviceNameChanged")}
        </span>
      )}
      {diff.notesChanged && (
        <span className="text-[10.5px] font-medium text-m3-secondary">
          {t("ai.chat.proposals.serviceNotesChanged")}
        </span>
      )}
    </span>
  );
};

export type ServiceProposalDiffListProps = {
  diff: ServiceProposalDiff;
  songTitleForId?: (id: string) => string | undefined;
  showUnchanged?: boolean;
  className?: string;
};

/**
 * Item-level comparison of a proposed service plan against the current one.
 * Rows reuse the service builder's element chips and colours; added, changed
 * and removed items carry a tinted row plus a status badge.
 */
export const ServiceProposalDiffList: React.FC<ServiceProposalDiffListProps> = ({
  diff,
  songTitleForId,
  showUnchanged = true,
  className = "",
}) => {
  const { t } = useLogosI18n();
  const items = showUnchanged
    ? diff.proposed
    : diff.proposed.filter((item) => item.status !== "unchanged");

  const displayValue = (field: ServiceElementField, value: string | number | null): string => {
    if (value == null || value === "") {
      return t("ai.chat.proposals.serviceEmptyValue");
    }
    if (field === "duration") {
      return formatServiceDuration(Number(value));
    }
    if (field === "songId") {
      return songTitleForId?.(String(value)) ?? t("ai.chat.proposals.serviceDifferentSong");
    }
    return String(value);
  };

  const renderRow = (item: ServiceProposalDiff["proposed"][number]) => {
    const tone = ELEMENT_TONE[item.element.type] ?? ELEMENT_TONE.custom;
    const Icon = tone.icon;
    const duration = Number(item.element.duration || 0);
    const title = item.element.title || t("ai.chat.proposals.untitled");
    const removed = item.status === "removed";

    return (
      <li
        key={item.key}
        className={`flex gap-2 border-b border-l-2 border-m3-border/60 px-3 py-2 last:border-b-0 ${ROW_TONE[item.status] ?? ""}`}
      >
        <span
          aria-hidden="true"
          className="w-4 shrink-0 pt-0.5 text-center text-[11px] font-semibold tabular-nums text-m3-secondary"
        >
          {removed ? "-" : item.position}
        </span>
        <span
          aria-hidden="true"
          className={`mt-0.5 hidden h-7 w-7 shrink-0 items-center justify-center rounded-md sm:flex ${tone.chip}`}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div className={`min-w-0 flex-1 ${removed ? "opacity-75" : ""}`}>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`min-w-0 truncate text-xs font-medium ${
                removed ? "text-m3-secondary line-through" : "text-m3-text"
              }`}
            >
              {title}
            </span>
            {item.status !== "unchanged" && (
              <Badge variant={STATUS_VARIANT[item.status] ?? "neutral"}>
                {statusLabel(item.status, t)}
              </Badge>
            )}
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className={`rounded-sm px-1.5 py-0.5 text-[10px] font-semibold ${tone.chip}`}>
              {elementTypeLabel(item.element.type, t)}
            </span>
            {duration > 0 ? (
              <span className="text-[10.5px] font-semibold tabular-nums text-m3-secondary">
                {formatServiceDuration(duration)}
              </span>
            ) : null}
            {item.element.passage ? (
              <span className="truncate text-[10.5px] font-medium text-m3-secondary">
                {item.element.passage}
              </span>
            ) : null}
            {item.element.content ? (
              <span className="truncate text-[10.5px] font-medium text-m3-secondary">
                {item.element.content}
              </span>
            ) : null}
          </div>

          {item.changes.length > 0 && (
            <div className="mt-1 space-y-1">
              {item.changes.map((change) => (
                <div key={change.field} className="text-[11px] leading-5">
                  <span className="font-medium text-m3-secondary">
                    {fieldLabel(change.field, t)}
                  </span>
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-1">
                    <span className="rounded-xs bg-m3-danger/10 px-1 text-m3-danger line-through">
                      {displayValue(change.field, change.before)}
                    </span>
                    <ArrowRight className="h-3 w-3 shrink-0 text-m3-secondary" aria-hidden="true" />
                    <span className="rounded-xs bg-m3-success/10 px-1 font-medium text-m3-success">
                      {displayValue(change.field, change.after)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {item.element.notes && !removed ? (
            <span className="mt-1 flex min-w-0 items-center gap-1.5">
              <StickyNote className="h-3 w-3 shrink-0 text-m3-secondary" aria-hidden="true" />
              <span className="truncate text-[10.5px] italic text-m3-secondary">
                {item.element.notes}
              </span>
            </span>
          ) : null}
        </div>
      </li>
    );
  };

  return (
    <div className={className}>
      <ul className="m-0 list-none p-0">
        {items.length > 0 ? (
          items.map(renderRow)
        ) : diff.reordered || diff.nameChanged || diff.notesChanged ? null : (
          <li className="px-3 py-2 text-[11px] text-m3-secondary">
            {t("ai.chat.proposals.serviceNoItemChanges")}
          </li>
        )}
      </ul>

      {diff.removed.length > 0 && (
        <div>
          <p className="m-0 border-y border-m3-border/60 bg-m3-sidebar/50 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-m3-secondary">
            {t("ai.chat.proposals.serviceRemovedTitle")}
          </p>
          <ul className="m-0 list-none p-0">{diff.removed.map(renderRow)}</ul>
        </div>
      )}
    </div>
  );
};
