/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Responsibility, ResponsibilityCategory } from "@hosanna/workspace-data/types";
import { COLOR_MAP, ICON_MAP } from "@hosanna/calendar";
import {
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSurface,
} from "@hosanna/ui";
import { ChevronRight, MoreVertical, Trash2, UserPlus, WandSparkles } from "lucide-react";
import React, { useState } from "react";
import { AvatarStack } from "./AvatarStack";

interface ResponsibilityRowProps {
  responsibility: Responsibility;
  category: ResponsibilityCategory | undefined;
  canUpdate?: boolean;
  onEditAssignees: () => void;
  onOpenDetails?: () => void;
  onSuggestPeople?: () => void;
  onRemove: () => void;
}

export const ResponsibilityRow: React.FC<ResponsibilityRowProps> = ({
  responsibility,
  category,
  canUpdate = true,
  onEditAssignees,
  onOpenDetails,
  onSuggestPeople,
  onRemove,
}) => {
  const { t } = useI18n();
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(null);

  const Icon = ICON_MAP[category?.icon ?? "custom"];
  const colors = COLOR_MAP[category?.color ?? "slate"];
  const strategy = responsibility.source.startsWith("auto:")
    ? responsibility.source.slice("auto:".length)
    : "manual";
  const strategyKey =
    strategy === "all" ||
    strategy === "rotate" ||
    strategy === "fixed" ||
    strategy === "periodRotate"
      ? (`settings.responsibilities.strategy.${strategy}` as const)
      : "settings.responsibilities.strategy.manual";
  const handleOpen = onOpenDetails ?? onEditAssignees;

  return (
    <div className="flex items-center justify-between gap-3 border-b border-m3-border/40 py-3 last:border-b-0">
      <button
        type="button"
        onClick={handleOpen}
        aria-haspopup="dialog"
        aria-label={`${t("agenda.viewAssignmentStatus")}: ${
          category?.label ?? t("agenda.responsibility")
        }`}
        className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 rounded-md text-left transition-colors hover:text-m3-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            aria-hidden="true"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${colors.bg} ${colors.text}`}
          >
            <Icon className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <span className="block truncate text-[13px] font-bold text-slate-900 dark:text-slate-100">
              {category?.label ?? t("agenda.responsibility")}
            </span>
            {responsibility.source.startsWith("auto:") && (
              <span className="text-caption text-m3-primary">
                {t("agenda.autoSuggestion", {
                  strategy: t(strategyKey),
                })}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <AvatarStack assignees={responsibility.assignees} />
          <ChevronRight className="h-4 w-4 shrink-0 text-m3-secondary" aria-hidden="true" />
        </div>
      </button>

      {canUpdate && (
        <div className="shrink-0">
          <button
            type="button"
            onClick={(event) => {
              if (menuPosition) {
                setMenuPosition(null);
                return;
              }
              const rect = event.currentTarget.getBoundingClientRect();
              setMenuPosition({ x: rect.right - 240, y: rect.bottom + 6 });
            }}
            className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
            title={t("agenda.moreOptions")}
            aria-label={t("agenda.moreOptions")}
            aria-haspopup="menu"
            aria-expanded={Boolean(menuPosition)}
          >
            <MoreVertical className="h-4 w-4" />
          </button>
          {menuPosition && (
            <ContextMenuSurface
              x={menuPosition.x}
              y={menuPosition.y}
              onClose={() => setMenuPosition(null)}
              ariaLabel={t("agenda.moreOptions")}
            >
              <ContextMenuLabel>{category?.label ?? t("agenda.responsibility")}</ContextMenuLabel>
              <ContextMenuItem
                onClick={() => {
                  setMenuPosition(null);
                  onEditAssignees();
                }}
              >
                <UserPlus className="h-4 w-4 text-m3-primary" aria-hidden="true" />
                {t("agenda.editAssignments")}
              </ContextMenuItem>
              {onSuggestPeople && (
                <ContextMenuItem
                  onClick={() => {
                    setMenuPosition(null);
                    onSuggestPeople();
                  }}
                >
                  <WandSparkles className="h-4 w-4 text-m3-primary" aria-hidden="true" />
                  {t("agenda.suggestAssignments")}
                </ContextMenuItem>
              )}
              <ContextMenuSeparator />
              <ContextMenuItem
                className="text-m3-danger"
                onClick={() => {
                  setMenuPosition(null);
                  onRemove();
                }}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t("agenda.removeResponsibility")}
              </ContextMenuItem>
            </ContextMenuSurface>
          )}
        </div>
      )}
    </div>
  );
};
