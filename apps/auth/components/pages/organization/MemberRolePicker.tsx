// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useI18n } from "@/lib/ui/i18n";
import { roleDescription, roleGroupLabel, roleLabel } from "@/lib/organization/ui";
import {
  ROLE_GROUPS,
  availablePresets,
  grantableRoles,
  inheritedRoles,
  matchingPreset,
  memberRoleIds,
  presetRoles,
  toggleRole,
} from "@/lib/organization/memberRoles";
import type { RoleId, RolePresetId } from "@hosanna/auth";
import { cn } from "@hosanna/ui";
import { Check, Lock, Sparkles } from "lucide-react";

import type { TranslationKey } from "@/lib/ui/i18n";

const PRESET_LABEL_KEYS: Record<RolePresetId, TranslationKey> = {
  musician: "settings.members.presets.musician",
  "worship-leader": "settings.members.presets.worshipLeader",
  "team-leader": "settings.members.presets.teamLeader",
  "song-librarian": "settings.members.presets.songLibrarian",
  "service-planner": "settings.members.presets.servicePlanner",
  "church-administrator": "settings.members.presets.churchAdministrator",
  viewer: "settings.members.presets.viewer",
};

export interface MemberRolePickerProps {
  value: readonly string[];
  onChange: (roles: RoleId[]) => void;
  actorRoles: readonly string[];
  /** Roles that must stay selected, for example the last member manager's admin role. */
  keepSelected?: readonly string[];
  disabled?: boolean;
  showPresets?: boolean;
  idPrefix?: string;
}

export function MemberRolePicker({
  value,
  onChange,
  actorRoles,
  keepSelected,
  disabled = false,
  showPresets = true,
  idPrefix = "role",
}: MemberRolePickerProps) {
  const { t } = useI18n();
  const selected = new Set(memberRoleIds(value));
  const inherited = inheritedRoles(value);
  const grantable = new Set(grantableRoles(actorRoles));
  const presets = showPresets ? availablePresets(actorRoles) : [];
  const activePreset = matchingPreset(value);
  const onlyBaseline = grantable.size <= 1;
  const kept = new Set(keepSelected ?? []);

  return (
    <div className="space-y-4">
      {presets.length > 0 ? (
        <div className="space-y-2">
          <p className="text-label">{t("settings.members.presetsLabel")}</p>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => {
              const active = activePreset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => onChange(presetRoles(preset))}
                  className={cn(
                    "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
                    active
                      ? "border-m3-primary/35 bg-m3-primary/10 text-m3-primary"
                      : "border-m3-border/70 bg-m3-card text-m3-secondary hover:border-m3-primary/25 hover:text-m3-text",
                    disabled && "cursor-not-allowed opacity-55",
                  )}
                >
                  {active ? <Sparkles className="h-3 w-3" aria-hidden="true" /> : null}
                  {t(PRESET_LABEL_KEYS[preset])}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {ROLE_GROUPS.map((group) => {
          const roles = group.roles;
          const selectedInGroup = roles.filter((role) => selected.has(role)).length;
          return (
            <section key={group.id} className="min-w-0 space-y-1.5">
              <header className="flex items-baseline justify-between gap-2 px-0.5">
                <h3 className="text-label">{roleGroupLabel(group.id, t)}</h3>
                {selectedInGroup > 0 ? (
                  <span className="text-caption tabular-nums">{selectedInGroup}</span>
                ) : null}
              </header>
              <div className="space-y-1.5">
                {roles.map((role) => {
                  const isInherited = inherited.has(role);
                  const checked = selected.has(role) || isInherited;
                  const locked = role === "org.member";
                  const held = locked || isInherited || (checked && kept.has(role));
                  const allowed = locked || grantable.has(role);
                  const roleDisabled = disabled || held || !allowed;
                  return (
                    <button
                      key={role}
                      id={`${idPrefix}-${role.replace(/\./g, "-")}`}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-disabled={roleDisabled}
                      disabled={roleDisabled}
                      title={
                        isInherited
                          ? t("settings.members.inheritedRole")
                          : !allowed
                            ? t("settings.members.cannotGrant")
                            : checked && kept.has(role)
                              ? t("settings.members.lastManager")
                              : undefined
                      }
                      onClick={() => onChange(toggleRole(value, role, !checked))}
                      className={cn(
                        "flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors",
                        checked
                          ? "border-m3-primary/30 bg-m3-primary/[0.06]"
                          : "border-m3-border/60 bg-m3-card hover:border-m3-primary/20 hover:bg-m3-hover/50",
                        roleDisabled && "cursor-not-allowed",
                        !allowed && "opacity-55",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border transition-colors",
                          checked
                            ? "border-m3-primary bg-m3-primary text-m3-on-primary"
                            : "border-m3-border bg-m3-card text-transparent",
                        )}
                      >
                        {checked ? (
                          <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                        ) : locked ? (
                          <Lock className="h-3 w-3 text-m3-secondary" />
                        ) : null}
                      </span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-m3-text">
                          {roleLabel(role, t)}
                          {locked ? (
                            <span className="text-[10px] font-medium uppercase tracking-wide text-m3-secondary">
                              {t("settings.members.baselineIncluded")}
                            </span>
                          ) : isInherited ? (
                            <span className="text-[10px] font-medium uppercase tracking-wide text-m3-secondary">
                              {t("settings.members.inheritedRole")}
                            </span>
                          ) : !allowed || (checked && kept.has(role)) ? (
                            <Lock className="h-3 w-3 text-m3-secondary" aria-hidden="true" />
                          ) : null}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug text-m3-secondary">
                          {roleDescription(role, t)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {onlyBaseline ? (
        <p className="rounded-lg border border-m3-border/60 bg-m3-sidebar/50 px-3 py-2 text-xs text-m3-secondary">
          {t("settings.members.noGrantableRoles")}
        </p>
      ) : null}
    </div>
  );
}
