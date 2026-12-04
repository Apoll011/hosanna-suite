/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Button, Input, Spinner, Surface, useCan } from "@hosanna/ui";
import { useResponsibilities } from "@hosanna/workspace-data/react";
import { COLOR_MAP, ICON_MAP } from "@hosanna/calendar";
import { ResponsibilityColor, ResponsibilityIconKey } from "@hosanna/workspace-data/types";
import {
  ArrowDown,
  ArrowUp,
  ArchiveRestore,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Users,
} from "lucide-react";
import React, { useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useSync } from "../../contexts/SyncContext";

export interface ResponsibilitiesTabProps {
  active: boolean;
}

const ICON_OPTIONS: ResponsibilityIconKey[] = [
  "mic",
  "music",
  "volume",
  "light",
  "monitor",
  "book",
  "heart",
  "users",
  "camera",
];

const COLOR_OPTIONS: ResponsibilityColor[] = [
  "amber",
  "violet",
  "sky",
  "rose",
  "emerald",
  "cyan",
  "indigo",
  "slate",
];

export const ResponsibilitiesTab: React.FC<ResponsibilitiesTabProps> = ({ active }) => {
  const { organization } = useAuth();
  const { t, tc } = useI18n();
  const { showToast } = useSync();
  const [showArchived, setShowArchived] = useState(false);
  const { granted: canUpdateResponsibilities, loading: updateLoading } =
    useCan("responsibility.update");
  const { granted: canCreateResponsibilities, loading: createLoading } =
    useCan("responsibility.create");
  const { responsibilities, isLoading, isSaving, create, update, archive, restore, reorder } =
    useResponsibilities({ includeArchived: showArchived });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [icon, setIcon] = useState<ResponsibilityIconKey>("mic");
  const [color, setColor] = useState<ResponsibilityColor>("sky");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [strategy, setStrategy] = useState<"manual" | "all" | "rotate">("manual");
  const [rotateCount, setRotateCount] = useState(1);

  if (!active) return null;

  if (updateLoading || createLoading || !organization) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-m3-secondary">
        <Spinner size="lg" label={t("settings.loading")} />
      </div>
    );
  }

  const categories = responsibilities.filter((entry) => !entry.archivedAt);
  const displayedResponsibilities = showArchived ? responsibilities : categories;
  const canManageOrg = canUpdateResponsibilities || canCreateResponsibilities;
  const disabled = isSaving;
  const disabledUpdate = isSaving || !canUpdateResponsibilities;
  const editorDisabled =
    isSaving || (editingId ? !canUpdateResponsibilities : !canCreateResponsibilities);

  const resetEditor = () => {
    setEditingId(null);
    setLabel("");
    setIcon("mic");
    setColor("sky");
    setDescription("");
    setInstructions("");
    setTeamIds([]);
    setMemberIds([]);
    setStrategy("manual");
    setRotateCount(1);
  };

  const edit = (entry: (typeof responsibilities)[number]) => {
    setEditingId(entry.id);
    setLabel(entry.label);
    setIcon(entry.icon);
    setColor(entry.color);
    setDescription(entry.description ?? "");
    setInstructions(entry.instructions ?? "");
    setTeamIds(entry.teamIds);
    setMemberIds(entry.memberIds);
    setStrategy(entry.strategy);
    setRotateCount(entry.strategyConfig.count ?? 1);
  };

  const move = async (id: string, offset: -1 | 1) => {
    const index = categories.findIndex((entry) => entry.id === id);
    const target = index + offset;
    if (index < 0 || target < 0 || target >= categories.length) return;
    const ids = categories.map((entry) => entry.id);
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    try {
      await reorder(ids);
    } catch {
      showToast({
        type: "error",
        title: t("settings.toast.orgSaveError"),
        description: t("settings.saveErrorDescription"),
      });
    }
  };

  const changeArchivedState = async (id: string, action: "archive" | "restore") => {
    try {
      await (action === "archive" ? archive(id) : restore(id));
    } catch {
      showToast({
        type: "error",
        title: t("settings.toast.orgSaveError"),
        description: t("settings.saveErrorDescription"),
      });
    }
  };

  const handleSave = async () => {
    if (
      !label.trim() ||
      disabled ||
      (editingId ? !canUpdateResponsibilities : !canCreateResponsibilities)
    )
      return;
    try {
      const payload = {
        label: label.trim(),
        icon,
        color,
        description: description.trim() || null,
        instructions: instructions.trim() || null,
        teamIds,
        memberIds,
        strategy,
        strategyConfig: strategy === "rotate" ? { count: rotateCount } : {},
      };
      if (editingId) {
        await update(editingId, payload);
      } else {
        await create(payload);
      }
      resetEditor();
    } catch {
      showToast({
        type: "error",
        title: t("settings.toast.orgSaveError"),
        description: t("settings.saveErrorDescription"),
      });
    }
  };

  return (
    <div className="w-full space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Surface className="h-full">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 className="text-title text-m3-text flex items-center gap-2">
                <Users className="w-5 h-5 text-m3-primary" />
                {t("settings.responsibilities.title")}
              </h2>
              <p className="mt-1 text-muted">{t("settings.responsibilities.pageDesc")}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {categories.length > 0 && (
                <span className="text-caption bg-m3-sidebar text-m3-secondary px-3 py-1.5 rounded-md">
                  {tc("settings.responsibilities.count", categories.length)}
                </span>
              )}
              {!canManageOrg && (
                <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-3 py-1.5 rounded-md flex items-center gap-1.5 font-semibold">
                  <Lock className="w-3.5 h-3.5" />
                  {t("settings.readOnly")}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm text-m3-secondary">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(event) => setShowArchived(event.target.checked)}
              />
              {t("settings.responsibilities.showArchived")}
            </label>
            {isLoading && <Spinner label={t("settings.loading")} />}
            {displayedResponsibilities.map((c) => {
              const isArchived = Boolean(c.archivedAt);
              const activeIndex = categories.findIndex((entry) => entry.id === c.id);
              const Icon = ICON_MAP[c.icon];
              const colors = COLOR_MAP[c.color];
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-md border border-m3-border"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${colors.bg} ${colors.text}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="block text-sm font-medium text-m3-text truncate">
                        {c.label}
                        {isArchived && (
                          <span className="ml-2 text-caption text-m3-secondary">
                            {t("settings.responsibilities.archived")}
                          </span>
                        )}
                      </span>
                      <span className="text-caption">
                        {c.teamIds.length + c.memberIds.length === 0
                          ? t("settings.responsibilities.poolEmpty")
                          : tc(
                              "settings.responsibilities.poolCount",
                              c.teamIds.length + c.memberIds.length,
                            )}
                        {" · "}
                        {t(`settings.responsibilities.strategy.${c.strategy}`)}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!isArchived && (
                      <Button
                        variant="ghost"
                        size="icon"
                        type="button"
                        disabled={disabledUpdate || activeIndex === 0}
                        aria-label={t("settings.responsibilities.moveUp")}
                        onClick={() => void move(c.id, -1)}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                    )}
                    {!isArchived && (
                      <Button
                        variant="ghost"
                        size="icon"
                        type="button"
                        disabled={disabledUpdate || activeIndex === categories.length - 1}
                        aria-label={t("settings.responsibilities.moveDown")}
                        onClick={() => void move(c.id, 1)}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                    )}
                    {!isArchived && (
                      <Button
                        variant="outline"
                        size="sm"
                        type="button"
                        disabled={disabledUpdate}
                        onClick={() => edit(c)}
                      >
                        {t("settings.responsibilities.edit")}
                      </Button>
                    )}
                    {isArchived ? (
                      <Button
                        variant="outline"
                        size="sm"
                        type="button"
                        disabled={disabledUpdate}
                        onClick={() => void changeArchivedState(c.id, "restore")}
                      >
                        <ArchiveRestore className="h-4 w-4" />
                        {t("settings.responsibilities.restore")}
                      </Button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(t("settings.responsibilities.archiveConfirm"))) {
                            void changeArchivedState(c.id, "archive");
                          }
                        }}
                        disabled={disabledUpdate}
                        className="p-2 text-m3-secondary hover:text-rose-500 rounded-md transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                        title={t("settings.responsibilities.remove")}
                        aria-label={t("settings.responsibilities.remove")}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {categories.length === 0 && (
              <p className="text-sm text-m3-secondary py-6 text-center">
                {t("settings.responsibilities.empty")}
              </p>
            )}
          </div>
        </Surface>

        <Surface className="h-full">
          <div className="mb-6">
            <h2 className="text-title text-m3-text flex items-center gap-2">
              <Plus className="w-5 h-5 text-m3-primary" />
              {editingId
                ? t("settings.responsibilities.edit")
                : t("settings.responsibilities.newLabel")}
            </h2>
            <p className="mt-1 text-muted">{t("settings.responsibilities.hint")}</p>
          </div>

          <div className="space-y-4">
            <Input
              label={t("settings.responsibilities.nameLabel")}
              placeholder={t("settings.responsibilities.namePlaceholder")}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              disabled={editorDisabled}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleSave();
                }
              }}
            />

            <Input
              label={t("settings.responsibilities.description")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={editorDisabled}
            />
            <Input
              label={t("settings.responsibilities.instructions")}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              disabled={editorDisabled}
            />

            <fieldset className="space-y-2">
              <legend className="text-label">{t("settings.responsibilities.pool")}</legend>
              <p className="text-caption">{t("settings.responsibilities.poolHint")}</p>
              {(organization.teams ?? []).map((team) => (
                <label
                  key={team.id}
                  className="flex min-h-9 items-center gap-2 text-sm text-m3-text"
                >
                  <input
                    type="checkbox"
                    checked={teamIds.includes(team.id)}
                    disabled={editorDisabled}
                    onChange={(e) =>
                      setTeamIds((ids) =>
                        e.target.checked ? [...ids, team.id] : ids.filter((id) => id !== team.id),
                      )
                    }
                  />
                  {team.name}
                </label>
              ))}
              {(organization.members ?? []).map((member) => (
                <label
                  key={member.id}
                  className="flex min-h-9 items-center gap-2 text-sm text-m3-text"
                >
                  <input
                    type="checkbox"
                    checked={memberIds.includes(member.id)}
                    disabled={editorDisabled}
                    onChange={(e) =>
                      setMemberIds((ids) =>
                        e.target.checked
                          ? [...ids, member.id]
                          : ids.filter((id) => id !== member.id),
                      )
                    }
                  />
                  {member.user.name}
                </label>
              ))}
            </fieldset>

            <label className="block text-label">
              {t("settings.responsibilities.strategyLabel")}
              <select
                value={strategy}
                disabled={editorDisabled}
                onChange={(e) => setStrategy(e.target.value as typeof strategy)}
                className="mt-1 block min-h-10 w-full rounded-md border border-m3-border bg-m3-card px-3 text-sm text-m3-text"
              >
                {(["manual", "all", "rotate"] as const).map((value) => (
                  <option key={value} value={value}>
                    {t(`settings.responsibilities.strategy.${value}`)}
                  </option>
                ))}
              </select>
            </label>
            {strategy === "rotate" && (
              <Input
                type="number"
                min={1}
                max={50}
                label={t("settings.responsibilities.rotateCount")}
                value={rotateCount}
                onChange={(e) => setRotateCount(Math.max(1, Number(e.target.value) || 1))}
                disabled={editorDisabled}
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-label mb-1.5">
                  {t("settings.responsibilities.iconLabel")}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ICON_OPTIONS.map((opt) => {
                    const Icon = ICON_MAP[opt];
                    const isSelected = icon === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setIcon(opt)}
                        disabled={editorDisabled}
                        className={`inline-flex items-center justify-center min-h-10 min-w-10 rounded-md border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          isSelected
                            ? "border-m3-primary bg-m3-primary/10 text-m3-primary"
                            : "border-m3-border text-m3-secondary hover:bg-m3-hover"
                        }`}
                        aria-label={opt}
                      >
                        <Icon className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-label mb-1.5">
                  {t("settings.responsibilities.colorLabel")}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_OPTIONS.map((opt) => {
                    const colors = COLOR_MAP[opt];
                    const isSelected = color === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setColor(opt)}
                        disabled={editorDisabled}
                        className={`min-h-10 min-w-10 rounded-md border-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${colors.bg} ${
                          isSelected ? "border-m3-text" : "border-transparent"
                        }`}
                        aria-label={opt}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                variant="outline"
                type="button"
                disabled={!label.trim() || editorDisabled}
                onClick={() => void handleSave()}
                icon={<Plus className="w-4 h-4" />}
              >
                {isSaving
                  ? t("settings.saving")
                  : editingId
                    ? t("common.save")
                    : t("settings.responsibilities.add")}
              </Button>
              {editingId && (
                <Button variant="ghost" type="button" onClick={resetEditor} disabled={isSaving}>
                  <RotateCcw className="h-4 w-4" /> {t("common.cancel")}
                </Button>
              )}
            </div>
          </div>
        </Surface>
      </div>
    </div>
  );
};
