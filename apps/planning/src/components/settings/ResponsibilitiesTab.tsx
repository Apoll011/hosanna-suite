/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Button, Input, Spinner, Surface, useCan } from "@hosanna/ui";
import { useOrgSettings } from "@hosanna/workspace-data/react";
import { COLOR_MAP, ICON_MAP } from "@hosanna/calendar";
import { ResponsibilityColor, ResponsibilityIconKey } from "@hosanna/workspace-data/types";
import { Loader2, Lock, Plus, RotateCcw, Save, Trash2, Users } from "lucide-react";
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
  const { granted: canManageOrg, loading: canLoading } = useCan("settings.manage");
  const {
    settings,
    isSaving,
    reset,
    save,
    addResponsibilityCategory,
    removeResponsibilityCategory,
  } = useOrgSettings();

  const [label, setLabel] = useState("");
  const [icon, setIcon] = useState<ResponsibilityIconKey>("mic");
  const [color, setColor] = useState<ResponsibilityColor>("sky");

  if (!active) return null;

  if (canLoading || !organization) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-m3-secondary">
        <Spinner size="lg" label={t("settings.loading")} />
      </div>
    );
  }

  const categories = settings.agenda.responsibilityCategories;
  const disabled = !canManageOrg || isSaving;

  const handleAdd = () => {
    if (!label.trim() || disabled) return;
    addResponsibilityCategory({ label: label.trim(), icon, color });
    setLabel("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageOrg) return;
    try {
      await save();
      showToast({ type: "success", title: t("settings.toast.orgSaved") });
    } catch {
      showToast({
        type: "error",
        title: t("settings.toast.orgSaveError"),
        description: t("settings.saveErrorDescription"),
      });
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300"
    >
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
            {categories.map((c) => {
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
                    <span className="text-sm font-medium text-m3-text truncate">{c.label}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeResponsibilityCategory(c.id)}
                    disabled={disabled}
                    className="p-2 text-m3-secondary hover:text-rose-500 rounded-md transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                    title={t("settings.responsibilities.remove")}
                    aria-label={t("settings.responsibilities.remove")}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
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
              {t("settings.responsibilities.newLabel")}
            </h2>
            <p className="mt-1 text-muted">{t("settings.responsibilities.hint")}</p>
          </div>

          <div className="space-y-4">
            <Input
              label={t("settings.responsibilities.nameLabel")}
              placeholder={t("settings.responsibilities.namePlaceholder")}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              disabled={disabled}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAdd();
                }
              }}
            />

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
                        disabled={disabled}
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
                        disabled={disabled}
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
                disabled={!label.trim() || disabled}
                onClick={handleAdd}
                icon={<Plus className="w-4 h-4" />}
              >
                {t("settings.responsibilities.add")}
              </Button>
            </div>
          </div>
        </Surface>
      </div>

      {canManageOrg && (
        <div className="flex justify-between items-center">
          <button
            type="button"
            onClick={reset}
            disabled={isSaving}
            className="text-xs text-m3-secondary hover:text-m3-text flex items-center gap-1 font-medium transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t("settings.reset")}
          </button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSaving}
            icon={
              isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />
            }
          >
            {isSaving ? t("settings.saving") : t("settings.save")}
          </Button>
        </div>
      )}
    </form>
  );
};
