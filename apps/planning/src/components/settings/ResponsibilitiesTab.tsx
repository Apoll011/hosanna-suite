/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import { COLOR_MAP, ICON_MAP } from "@hosanna/calendar";
import {
  Badge,
  Button,
  ConfirmDialog,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSurface,
  Input,
  SpringDropdown,
  Spinner,
  Surface,
  useCan,
} from "@hosanna/ui";
import { useOrgSettings, useResponsibilities } from "@hosanna/workspace-data/react";
import type {
  DelegationStrategyId,
  ResponsibilityAssignmentRule,
  ResponsibilityCategory,
  ResponsibilityColor,
  ResponsibilityIconKey,
  ResponsibilityStrategyConfig,
} from "@hosanna/workspace-data/types";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  MoreHorizontal,
  Plus,
  UserRound,
  Users,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useSync } from "../../contexts/SyncContext";
import { getEligibleResponsibilityMemberIds } from "../../lib/responsibilityEligibility";
import { getDefaultEventTypes, resolveEventTypes } from "../../lib/eventTypes";
import { AvoidTogetherEditor } from "./AvoidTogetherEditor";
import { ResponsibilityPoolDrawer } from "./ResponsibilityPoolDrawer";
import { ResponsibilityRuleEditor } from "./ResponsibilityRuleEditor";

export interface ResponsibilitiesTabProps {
  active: boolean;
}

type ResponsibilityStrategy = DelegationStrategyId;
const STRATEGIES: ResponsibilityStrategy[] = ["manual", "all", "rotate", "fixed", "periodRotate"];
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
  const { organization, teams } = useAuth();
  const { t, tc } = useI18n();
  const { showToast } = useSync();
  const { settings: organizationSettings } = useOrgSettings();
  const [showArchived, setShowArchived] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [icon, setIcon] = useState<ResponsibilityIconKey>("mic");
  const [color, setColor] = useState<ResponsibilityColor>("sky");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [strategy, setStrategy] = useState<ResponsibilityStrategy>("manual");
  const [strategyConfig, setStrategyConfig] = useState<ResponsibilityStrategyConfig>({});
  const [assignmentRules, setAssignmentRules] = useState<ResponsibilityAssignmentRule[]>([]);
  const [incompatibleDefinitionIds, setIncompatibleDefinitionIds] = useState<string[]>([]);
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);
  const [choosingRuleType, setChoosingRuleType] = useState(false);
  const [poolDrawerOpen, setPoolDrawerOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [attemptedSave, setAttemptedSave] = useState(false);
  const [archiveConfirmId, setArchiveConfirmId] = useState<string | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const eventTypes = resolveEventTypes(
    organizationSettings.agenda.eventTypes,
    getDefaultEventTypes(t),
    assignmentRules.flatMap((rule) => rule.conditions.eventTypes ?? []),
  );
  const {
    responsibilities,
    isLoading,
    isSaving,
    create,
    update,
    archive,
    restore,
    reorder,
    reload,
  } = useResponsibilities({ includeArchived: showArchived });
  const { granted: canUpdateResponsibilities, loading: updateLoading } =
    useCan("responsibility.update");
  const { granted: canCreateResponsibilities, loading: createLoading } =
    useCan("responsibility.create");

  if (!active) return null;

  if (updateLoading || createLoading || !organization) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-m3-secondary">
        <Spinner size="lg" label={t("settings.loading")} />
      </div>
    );
  }

  const activeResponsibilities = responsibilities.filter((entry) => !entry.archivedAt);
  const displayedResponsibilities = showArchived ? responsibilities : activeResponsibilities;
  const incompatibleOptions = responsibilities
    .filter(
      (entry) =>
        entry.id !== editingId &&
        (!entry.archivedAt || incompatibleDefinitionIds.includes(entry.id)),
    )
    .map((entry) => ({
      id: entry.id,
      label: entry.archivedAt
        ? `${entry.label} · ${t("settings.responsibilities.archived")}`
        : entry.label,
    }));
  const editing = editingId !== null;
  const editorDisabled =
    isSaving || (editing ? !canUpdateResponsibilities : !canCreateResponsibilities);
  const hasIncompleteRule = assignmentRules.some(
    (rule) =>
      (rule.conditionType === "weekday" && !rule.conditions.weekdays?.length) ||
      (rule.conditionType === "eventType" && !rule.conditions.eventTypes?.length) ||
      (rule.conditionType === "dateRange" &&
        !rule.conditions.startsOn &&
        !rule.conditions.endsOn) ||
      (rule.strategy === "fixed" &&
        (typeof rule.strategyConfig.memberId !== "string" || !rule.strategyConfig.memberId)) ||
      (rule.strategy === "periodRotate" &&
        (!Array.isArray(rule.strategyConfig.sequence) ||
          rule.strategyConfig.sequence.length === 0)),
  );
  const selectedTeamUserIds = new Set(
    teams.filter((team) => teamIds.includes(team.id)).flatMap((team) => team.userIds),
  );
  const eligibleMembers = (organization.members ?? [])
    .filter((member) => memberIds.includes(member.id) || selectedTeamUserIds.has(member.userId))
    .map((member) => ({ id: member.id, name: member.user.name }));
  const eligibleMemberIds = new Set(eligibleMembers.map((member) => member.id));
  const defaultPool = { teamIds: [], memberIds: eligibleMembers.map((member) => member.id) };
  const hasIncompleteDefaultStrategy =
    (strategy === "fixed" &&
      (typeof strategyConfig.memberId !== "string" ||
        !eligibleMemberIds.has(strategyConfig.memberId))) ||
    (strategy === "periodRotate" &&
      strategyConfig.period !== "week" &&
      strategyConfig.period !== "month" &&
      strategyConfig.period !== "days") ||
    (strategy === "periodRotate" &&
      (typeof strategyConfig.anchorDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(strategyConfig.anchorDate))) ||
    (strategy === "periodRotate" &&
      (!Number.isInteger(strategyConfig.interval) ||
        Number(strategyConfig.interval) < 1 ||
        Number(strategyConfig.interval) > 366)) ||
    (strategy === "periodRotate" &&
      (!Array.isArray(strategyConfig.sequence) ||
        !strategyConfig.sequence.some((id) => eligibleMemberIds.has(id))));
  const hasIneligibleRuleStrategy = assignmentRules.some(
    (rule) =>
      (rule.strategy === "fixed" &&
        (typeof rule.strategyConfig.memberId !== "string" ||
          !eligibleMemberIds.has(rule.strategyConfig.memberId))) ||
      (rule.strategy === "periodRotate" &&
        (!Array.isArray(rule.strategyConfig.sequence) ||
          !rule.strategyConfig.sequence.some((id) => eligibleMemberIds.has(id)))),
  );
  const Icon = ICON_MAP[icon];
  const selectedColors = COLOR_MAP[color];
  const selectedPoolItems = [
    ...teams
      .filter((team) => teamIds.includes(team.id))
      .map((team) => ({ id: team.id, name: team.name, kind: "team" as const })),
    ...(organization.members ?? [])
      .filter((member) => memberIds.includes(member.id))
      .map((member) => ({
        id: member.id,
        name: member.user.name,
        kind: "member" as const,
      })),
  ];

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
    setStrategyConfig({});
    setAssignmentRules([]);
    setIncompatibleDefinitionIds([]);
    setExpandedRuleId(null);
    setChoosingRuleType(false);
    setPoolDrawerOpen(false);
    setShowAdvanced(false);
    setAttemptedSave(false);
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
    const eligible = new Set(getEligibleResponsibilityMemberIds(entry, organization, teams));
    setStrategyConfig({
      ...entry.strategyConfig,
      ...(Array.isArray(entry.strategyConfig.sequence)
        ? { sequence: entry.strategyConfig.sequence.filter((id) => eligible.has(id)) }
        : {}),
      ...(Array.isArray(entry.strategyConfig.avoidTogether)
        ? {
            avoidTogether: entry.strategyConfig.avoidTogether.filter(
              (pair): pair is [string, string] =>
                Array.isArray(pair) &&
                pair.length === 2 &&
                typeof pair[0] === "string" &&
                typeof pair[1] === "string" &&
                eligible.has(pair[0]) &&
                eligible.has(pair[1]),
            ),
          }
        : {}),
      ...(typeof entry.strategyConfig.memberId === "string" &&
      !eligible.has(entry.strategyConfig.memberId)
        ? { memberId: "" }
        : {}),
    });
    setAssignmentRules(
      entry.assignmentRules?.version === 1
        ? entry.assignmentRules.rules.map((rule) => ({
            ...rule,
            pool: rule.pool
              ? {
                  teamIds: [],
                  memberIds: getEligibleResponsibilityMemberIds(
                    rule.pool,
                    organization,
                    teams,
                  ).filter((id) => eligible.has(id)),
                }
              : undefined,
            strategyConfig: {
              ...rule.strategyConfig,
              ...(Array.isArray(rule.strategyConfig.sequence)
                ? {
                    sequence: rule.strategyConfig.sequence.filter((id) => eligible.has(id)),
                  }
                : {}),
              ...(Array.isArray(rule.strategyConfig.avoidTogether)
                ? {
                    avoidTogether: rule.strategyConfig.avoidTogether.filter(
                      (pair): pair is [string, string] =>
                        Array.isArray(pair) &&
                        pair.length === 2 &&
                        typeof pair[0] === "string" &&
                        typeof pair[1] === "string" &&
                        eligible.has(pair[0]) &&
                        eligible.has(pair[1]),
                    ),
                  }
                : {}),
              ...(typeof rule.strategyConfig.memberId === "string" &&
              !eligible.has(rule.strategyConfig.memberId)
                ? { memberId: "" }
                : {}),
            },
          }))
        : [],
    );
    setIncompatibleDefinitionIds(entry.incompatibleDefinitionIds ?? []);
    setExpandedRuleId(null);
    setPoolDrawerOpen(false);
    setShowAdvanced(Boolean(entry.description || entry.instructions));
    setAttemptedSave(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const move = async (id: string, offset: -1 | 1) => {
    const index = activeResponsibilities.findIndex((entry) => entry.id === id);
    const target = index + offset;
    if (index < 0 || target < 0 || target >= activeResponsibilities.length) return;
    const ids = activeResponsibilities.map((entry) => entry.id);
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    try {
      await reorder(ids);
      track("responsibility_reordered");
    } catch {
      showToast({
        type: "error",
        title: t("settings.toast.orgSaveError"),
        description: t("settings.saveErrorDescription"),
      });
    }
  };

  const changeArchivedState = async (id: string, action: "archive" | "restore") => {
    if (action === "archive") {
      setArchiveConfirmId(id);
      return;
    }
    try {
      await restore(id);
      track("responsibility_restored");
    } catch {
      showToast({
        type: "error",
        title: t("settings.toast.orgSaveError"),
        description: t("settings.saveErrorDescription"),
      });
    }
  };

  const confirmArchive = async () => {
    if (!archiveConfirmId) return;
    setIsArchiving(true);
    try {
      await archive(archiveConfirmId);
      track("responsibility_archived");
      setArchiveConfirmId(null);
    } catch {
      showToast({
        type: "error",
        title: t("settings.toast.orgSaveError"),
        description: t("settings.saveErrorDescription"),
      });
    } finally {
      setIsArchiving(false);
    }
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setAttemptedSave(true);
    if (!label.trim() || editorDisabled) return;
    try {
      const eligibleIds = new Set(eligibleMembers.map((member) => member.id));
      const savedStrategyConfig = {
        ...strategyConfig,
        ...(Array.isArray(strategyConfig.sequence)
          ? { sequence: strategyConfig.sequence.filter((id) => eligibleIds.has(id)) }
          : {}),
        ...(Array.isArray(strategyConfig.avoidTogether)
          ? {
              avoidTogether: strategyConfig.avoidTogether.filter(
                (pair): pair is [string, string] =>
                  Array.isArray(pair) &&
                  pair.length === 2 &&
                  typeof pair[0] === "string" &&
                  typeof pair[1] === "string" &&
                  eligibleIds.has(pair[0]) &&
                  eligibleIds.has(pair[1]),
              ),
            }
          : {}),
      };
      const payload = {
        label: label.trim(),
        icon,
        color,
        description: description.trim() || null,
        instructions: instructions.trim() || null,
        teamIds,
        memberIds,
        strategy,
        strategyConfig: savedStrategyConfig,
        assignmentRules: { version: 1 as const, rules: assignmentRules },
        incompatibleDefinitionIds,
      };
      if (editingId) {
        await update(editingId, payload);
        track("responsibility_updated", {
          strategy,
          rule_count: assignmentRules.length,
        });
        setAttemptedSave(false);
      } else {
        await create(payload);
        track("responsibility_created", {
          strategy,
          rule_count: assignmentRules.length,
        });
        resetEditor();
      }
      await reload();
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
    <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <Surface padding="none" className="overflow-hidden">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-m3-border bg-m3-card/95 px-5 py-4 backdrop-blur-sm sm:px-7">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${selectedColors.bg} ${selectedColors.text}`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-title text-m3-text">
                {editing
                  ? t("settings.responsibilities.edit")
                  : t("settings.responsibilities.newLabel")}
              </h3>
              <p className="mt-1 text-muted">{t("settings.responsibilities.editorHint")}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {editing && (
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={resetEditor}
                disabled={isSaving}
              >
                {t("common.cancel")}
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              type="submit"
              form="responsibility-definition-form"
              disabled={
                !label.trim() ||
                editorDisabled ||
                hasIncompleteRule ||
                hasIncompleteDefaultStrategy ||
                hasIneligibleRuleStrategy
              }
              isLoading={isSaving}
              icon={
                editing ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )
              }
            >
              {isSaving
                ? t("settings.saving")
                : editing
                  ? t("common.save")
                  : t("settings.responsibilities.add")}
            </Button>
          </div>
        </header>

        <form id="responsibility-definition-form" onSubmit={(event) => void handleSave(event)}>
          <div className="grid gap-0 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0 space-y-7 px-5 py-6 sm:px-7">
              <section className="space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-m3-text">
                    {t("settings.responsibilities.identityTitle")}
                  </h4>
                  <p className="mt-1 text-caption">{t("settings.responsibilities.identityHint")}</p>
                </div>
                <Input
                  label={t("settings.responsibilities.nameLabel")}
                  placeholder={t("settings.responsibilities.namePlaceholder")}
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  disabled={editorDisabled}
                  maxLength={80}
                  required
                  error={
                    attemptedSave && !label.trim()
                      ? t("settings.responsibilities.nameRequired")
                      : undefined
                  }
                />
                <div className="grid gap-5 md:grid-cols-2">
                  <fieldset>
                    <legend className="mb-2 text-label">
                      {t("settings.responsibilities.iconLabel")}
                    </legend>
                    <div
                      className="flex flex-wrap gap-2"
                      role="group"
                      aria-label={t("settings.responsibilities.iconLabel")}
                    >
                      {ICON_OPTIONS.map((option) => {
                        const OptionIcon = ICON_MAP[option];
                        const selected = icon === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setIcon(option)}
                            disabled={editorDisabled}
                            aria-label={t("settings.responsibilities.iconOption", { icon: option })}
                            aria-pressed={selected}
                            className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border transition-[background-color,border-color,color,transform] hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${
                              selected
                                ? `${selectedColors.bg} ${selectedColors.text} border-m3-primary/50`
                                : "border-m3-border bg-m3-card text-m3-secondary"
                            }`}
                          >
                            <OptionIcon className="h-4 w-4" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend className="mb-2 text-label">
                      {t("settings.responsibilities.colorLabel")}
                    </legend>
                    <div
                      className="flex flex-wrap gap-2"
                      role="group"
                      aria-label={t("settings.responsibilities.colorLabel")}
                    >
                      {COLOR_OPTIONS.map((option) => {
                        const optionColors = COLOR_MAP[option];
                        const selected = color === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setColor(option)}
                            disabled={editorDisabled}
                            aria-label={t("settings.responsibilities.colorOption", {
                              color: option,
                            })}
                            aria-pressed={selected}
                            className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border transition-[background-color,border-color,transform] hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${optionColors.bg} ${
                              selected
                                ? "border-m3-text ring-2 ring-m3-primary/30"
                                : "border-transparent"
                            }`}
                          >
                            {selected && (
                              <Check
                                className={`h-4 w-4 ${optionColors.text}`}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                </div>
              </section>

              <section className="space-y-3 border-t border-m3-border pt-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-m3-text">
                      {t("settings.responsibilities.pool")}
                    </h4>
                    <p className="mt-1 text-caption">
                      {tc("settings.responsibilities.poolCount", selectedPoolItems.length)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={editorDisabled}
                    onClick={() => setPoolDrawerOpen(true)}
                  >
                    {t("settings.responsibilities.editPool")}
                  </Button>
                </div>
                {selectedPoolItems.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedPoolItems.slice(0, 5).map((item) => (
                      <Badge key={`${item.kind}:${item.id}`} variant="neutral">
                        {item.name}
                      </Badge>
                    ))}
                    {selectedPoolItems.length > 5 && (
                      <Badge variant="neutral">+{selectedPoolItems.length - 5}</Badge>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-m3-secondary">
                    {t("settings.responsibilities.poolEmpty")}
                  </p>
                )}
              </section>

              <section className="space-y-3 border-t border-m3-border pt-6">
                <div>
                  <h4 className="text-sm font-semibold text-m3-text">
                    {t("settings.responsibilities.defaultStrategyTitle")}
                  </h4>
                  <p className="mt-1 text-caption">
                    {t("settings.responsibilities.defaultStrategyHint")}
                  </p>
                </div>
                <SpringDropdown
                  ariaLabel={t("settings.responsibilities.defaultStrategyTitle")}
                  options={STRATEGIES.map((value) => ({
                    id: value,
                    label: t(`settings.responsibilities.strategy.${value}`),
                  }))}
                  mode="single"
                  selected={strategy}
                  onChange={(value) => {
                    setStrategy(value);
                    setStrategyConfig((current) => ({
                      ...current,
                      ...(value === "rotate" ? { count: current.count ?? 1 } : {}),
                      ...(value === "fixed"
                        ? { memberId: current.memberId ?? eligibleMembers[0]?.id ?? "" }
                        : {}),
                      ...(value === "periodRotate"
                        ? {
                            period: current.period ?? "month",
                            interval: current.interval ?? 1,
                            anchorDate: current.anchorDate ?? new Date().toISOString().slice(0, 10),
                            sequence: current.sequence ?? [],
                          }
                        : {}),
                    }));
                  }}
                  disabled={editorDisabled}
                />
                {strategy === "rotate" && (
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    label={t("settings.responsibilities.rotateCount")}
                    value={Number(strategyConfig.count ?? 1)}
                    onChange={(event) =>
                      setStrategyConfig((current) => ({
                        ...current,
                        count: Math.min(50, Math.max(1, Number(event.target.value) || 1)),
                      }))
                    }
                    disabled={editorDisabled}
                  />
                )}
                {(strategy === "all" || strategy === "rotate") && (
                  <AvoidTogetherEditor
                    pairs={
                      Array.isArray(strategyConfig.avoidTogether)
                        ? strategyConfig.avoidTogether.filter(
                            (pair): pair is [string, string] =>
                              Array.isArray(pair) &&
                              pair.length === 2 &&
                              typeof pair[0] === "string" &&
                              typeof pair[1] === "string",
                          )
                        : []
                    }
                    members={eligibleMembers}
                    disabled={editorDisabled}
                    enabled={strategy === "all" || Number(strategyConfig.count ?? 1) > 1}
                    onChange={(pairs) =>
                      setStrategyConfig((current) => ({ ...current, avoidTogether: pairs }))
                    }
                  />
                )}
                {strategy === "fixed" &&
                  (eligibleMembers.length > 0 ? (
                    <SpringDropdown
                      ariaLabel={t("settings.responsibilities.fixedPerson")}
                      options={eligibleMembers.map((member) => ({
                        id: member.id,
                        label: member.name,
                      }))}
                      mode="single"
                      selected={
                        typeof strategyConfig.memberId === "string" &&
                        eligibleMemberIds.has(strategyConfig.memberId)
                          ? strategyConfig.memberId
                          : eligibleMembers[0]!.id
                      }
                      onChange={(memberId) =>
                        setStrategyConfig((current) => ({ ...current, memberId }))
                      }
                      disabled={editorDisabled}
                    />
                  ) : (
                    <p className="text-sm text-m3-secondary">
                      {t("settings.responsibilities.noEligibleMembers")}
                    </p>
                  ))}
                {strategy === "periodRotate" && (
                  <>
                    <SpringDropdown
                      ariaLabel={t("settings.responsibilities.period")}
                      options={[
                        { id: "month", label: t("settings.responsibilities.month") },
                        { id: "week", label: t("settings.responsibilities.week") },
                        { id: "days", label: t("settings.responsibilities.days") },
                      ]}
                      mode="single"
                      selected={
                        strategyConfig.period === "week" || strategyConfig.period === "days"
                          ? strategyConfig.period
                          : "month"
                      }
                      onChange={(period) =>
                        setStrategyConfig((current) => ({ ...current, period }))
                      }
                      disabled={editorDisabled}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        type="date"
                        label={t("settings.responsibilities.anchorDate")}
                        value={
                          typeof strategyConfig.anchorDate === "string"
                            ? strategyConfig.anchorDate
                            : new Date().toISOString().slice(0, 10)
                        }
                        onChange={(event) =>
                          setStrategyConfig((current) => ({
                            ...current,
                            anchorDate: event.target.value,
                          }))
                        }
                        disabled={editorDisabled}
                      />
                      <Input
                        type="number"
                        min={1}
                        max={366}
                        label={t("settings.responsibilities.interval")}
                        value={Number(strategyConfig.interval ?? 1)}
                        onChange={(event) =>
                          setStrategyConfig((current) => ({
                            ...current,
                            interval: Math.max(1, Number(event.target.value) || 1),
                          }))
                        }
                        disabled={editorDisabled}
                      />
                    </div>
                    <div>
                      <span className="mb-1.5 block text-label">
                        {t("settings.responsibilities.sequence")}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {eligibleMembers.map((member) => {
                          const sequence = Array.isArray(strategyConfig.sequence)
                            ? strategyConfig.sequence
                            : [];
                          const selected = sequence.includes(member.id);
                          const position = sequence.indexOf(member.id);
                          return (
                            <button
                              key={member.id}
                              type="button"
                              aria-pressed={selected}
                              disabled={editorDisabled}
                              onClick={() =>
                                setStrategyConfig((current) => {
                                  const currentSequence = Array.isArray(current.sequence)
                                    ? current.sequence
                                    : [];
                                  return {
                                    ...current,
                                    sequence: selected
                                      ? currentSequence.filter((id) => id !== member.id)
                                      : [...currentSequence, member.id],
                                  };
                                })
                              }
                              className={`min-h-9 cursor-pointer rounded-md border px-2.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                                selected
                                  ? "border-m3-primary/50 bg-m3-primary/10 text-m3-primary"
                                  : "border-m3-border text-m3-secondary hover:bg-m3-hover"
                              }`}
                            >
                              {selected ? `${position + 1}. ${member.name}` : member.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <label className="flex items-start gap-2.5 rounded-lg border border-m3-border px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={strategyConfig.skipUnavailable === true}
                        onChange={(event) =>
                          setStrategyConfig((current) => ({
                            ...current,
                            skipUnavailable: event.target.checked,
                          }))
                        }
                        disabled={editorDisabled}
                        className="mt-0.5 h-4 w-4 accent-m3-primary"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-m3-text">
                          {t("settings.responsibilities.skipUnavailable")}
                        </span>
                        <span className="mt-0.5 block text-caption">
                          {t("settings.responsibilities.skipUnavailableHint")}
                        </span>
                      </span>
                    </label>
                  </>
                )}
                {hasIncompleteDefaultStrategy && (
                  <p role="status" className="text-xs text-m3-secondary">
                    {t("settings.responsibilities.completeDefaultStrategy")}
                  </p>
                )}
              </section>

              <section className="space-y-4 border-t border-m3-border pt-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-m3-text">
                      {t("settings.responsibilities.rulesTitle")}
                    </h4>
                    <p className="mt-1 text-caption">{t("settings.responsibilities.rulesHint")}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    disabled={editorDisabled || assignmentRules.length >= 100}
                    onClick={() => setChoosingRuleType((current) => !current)}
                    icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                  >
                    {t("settings.responsibilities.addRule")}
                  </Button>
                </div>
                {choosingRuleType && (
                  <div className="flex flex-wrap gap-2">
                    {(["weekday", "eventType", "dateRange"] as const).map((conditionType) => (
                      <button
                        key={conditionType}
                        type="button"
                        disabled={editorDisabled}
                        onClick={() => {
                          const rule: ResponsibilityAssignmentRule = {
                            id: crypto.randomUUID(),
                            name: t(`settings.responsibilities.ruleType.${conditionType}`),
                            conditionType,
                            conditions: {},
                            strategy: "all",
                            strategyConfig: {},
                          };
                          setAssignmentRules((current) => [...current, rule]);
                          setExpandedRuleId(rule.id);
                          setChoosingRuleType(false);
                        }}
                        className="flex min-h-14 min-w-36 cursor-pointer flex-col items-start justify-center rounded-lg border border-m3-border bg-m3-card px-3 py-2 text-left transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span className="text-sm font-semibold text-m3-text">
                          {t(`settings.responsibilities.ruleType.${conditionType}`)}
                        </span>
                        <span className="mt-0.5 text-xs text-m3-secondary">
                          {t(`settings.responsibilities.ruleTypeHint.${conditionType}`)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {(hasIncompleteRule || hasIneligibleRuleStrategy) && (
                  <p role="status" className="text-xs text-m3-secondary">
                    {t("settings.responsibilities.completeRule")}
                  </p>
                )}
                {assignmentRules.length > 0 ? (
                  <div className="space-y-2">
                    {assignmentRules.map((rule, index) => (
                      <ResponsibilityRuleEditor
                        key={rule.id}
                        rule={rule}
                        index={index}
                        count={assignmentRules.length}
                        expanded={expandedRuleId === rule.id}
                        disabled={editorDisabled}
                        members={eligibleMembers}
                        defaultPool={defaultPool}
                        eventTypes={eventTypes}
                        onToggle={() =>
                          setExpandedRuleId((current) => (current === rule.id ? null : rule.id))
                        }
                        onChange={(updated) =>
                          setAssignmentRules((current) =>
                            current.map((item) => (item.id === rule.id ? updated : item)),
                          )
                        }
                        onMove={(direction) =>
                          setAssignmentRules((current) => {
                            const next = [...current];
                            const target = index + direction;
                            [next[index], next[target]] = [next[target]!, next[index]!];
                            return next;
                          })
                        }
                        onRemove={() => {
                          setAssignmentRules((current) =>
                            current.filter((item) => item.id !== rule.id),
                          );
                          setExpandedRuleId((current) => (current === rule.id ? null : current));
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-m3-secondary">
                    {t("settings.responsibilities.noRules")}
                  </p>
                )}
              </section>

              <section className="space-y-3 border-t border-m3-border pt-6">
                <div>
                  <h4 className="text-sm font-semibold text-m3-text">
                    {t("settings.responsibilities.incompatibleTitle")}
                  </h4>
                  <p className="mt-1 text-caption">
                    {t("settings.responsibilities.incompatibleHint")}
                  </p>
                </div>
                {incompatibleOptions.length > 0 ? (
                  <div
                    className="flex flex-wrap gap-1.5"
                    role="group"
                    aria-label={t("settings.responsibilities.incompatibleTitle")}
                  >
                    {incompatibleOptions.map((option) => {
                      const selected = incompatibleDefinitionIds.includes(option.id);
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={selected}
                          disabled={editorDisabled}
                          onClick={() =>
                            setIncompatibleDefinitionIds((current) =>
                              selected
                                ? current.filter((id) => id !== option.id)
                                : [...current, option.id],
                            )
                          }
                          className={`min-h-9 cursor-pointer rounded-md border px-2.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                            selected
                              ? "border-m3-primary/50 bg-m3-primary/10 text-m3-primary"
                              : "border-m3-border text-m3-secondary hover:bg-m3-hover"
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-m3-secondary">
                    {t("settings.responsibilities.incompatibleEmpty")}
                  </p>
                )}
              </section>

              <section className="border-t border-m3-border pt-5">
                <button
                  type="button"
                  aria-expanded={showAdvanced}
                  onClick={() => setShowAdvanced((value) => !value)}
                  className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-md text-left text-sm font-semibold text-m3-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
                >
                  <span>{t("settings.responsibilities.advancedTitle")}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-m3-secondary transition-transform duration-200 ${
                      showAdvanced ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <p className="mt-1 text-caption">{t("settings.responsibilities.advancedHint")}</p>
                {showAdvanced && (
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <Input
                      label={t("settings.responsibilities.description")}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      disabled={editorDisabled}
                      maxLength={240}
                    />
                    <Input
                      label={t("settings.responsibilities.instructions")}
                      value={instructions}
                      onChange={(event) => setInstructions(event.target.value)}
                      disabled={editorDisabled}
                      maxLength={500}
                    />
                  </div>
                )}
              </section>
            </div>

            <aside className="border-t border-m3-border bg-m3-sidebar/25 px-5 py-6 sm:px-7 xl:border-l xl:border-t-0">
              <p className="text-label">{t("settings.responsibilities.previewLabel")}</p>
              <div className="mt-4 flex items-start gap-3">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${selectedColors.bg} ${selectedColors.text}`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="truncate text-base font-semibold text-m3-text">
                    {label.trim() || t("settings.responsibilities.namePlaceholder")}
                  </p>
                  <p className="mt-1 text-sm text-m3-secondary">
                    {t(`settings.responsibilities.strategy.${strategy}`)}
                  </p>
                </div>
              </div>
              {description.trim() && (
                <p className="mt-4 text-sm leading-6 text-m3-secondary">{description.trim()}</p>
              )}
              <div className="mt-5 border-t border-m3-border/70 pt-4">
                <p className="text-label">{t("settings.responsibilities.pool")}</p>
                {selectedPoolItems.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedPoolItems.slice(0, 5).map((item) => (
                      <Badge key={`${item.kind}:${item.id}`} variant="neutral">
                        {item.name}
                      </Badge>
                    ))}
                    {selectedPoolItems.length > 5 && (
                      <Badge variant="neutral">+{selectedPoolItems.length - 5}</Badge>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-m3-secondary">
                    {t("settings.responsibilities.poolEmpty")}
                  </p>
                )}
              </div>
              {strategy === "rotate" && (
                <div className="mt-5 border-t border-m3-border/70 pt-4">
                  <p className="text-label">{t("settings.responsibilities.rotateCount")}</p>
                  <p className="mt-1 text-sm font-medium tabular-nums text-m3-text">
                    {tc(
                      "settings.responsibilities.peopleToSuggest",
                      Number(strategyConfig.count ?? 1),
                    )}
                  </p>
                </div>
              )}
              {instructions.trim() && (
                <div className="mt-5 border-t border-m3-border/70 pt-4">
                  <p className="text-label">{t("settings.responsibilities.instructions")}</p>
                  <p className="mt-1 line-clamp-4 text-sm leading-6 text-m3-secondary">
                    {instructions.trim()}
                  </p>
                </div>
              )}
            </aside>
          </div>
        </form>
      </Surface>

      <ResponsibilityPoolDrawer
        isOpen={poolDrawerOpen}
        title={t("settings.responsibilities.editPool")}
        pool={{ teamIds, memberIds }}
        members={(organization.members ?? []).map((member) => ({
          id: member.id,
          name: member.user.name,
        }))}
        teams={teams.map((team) => ({ id: team.id, name: team.name }))}
        disabled={editorDisabled}
        onChange={(pool) => {
          setTeamIds(pool.teamIds);
          setMemberIds(pool.memberIds);
        }}
        onClose={() => setPoolDrawerOpen(false)}
      />

      <section aria-labelledby="responsibility-list-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="responsibility-list-title" className="text-title text-m3-text">
              {t("settings.responsibilities.savedTitle")}
            </h3>
            <p className="mt-1 text-muted">{t("settings.responsibilities.savedHint")}</p>
          </div>
          <button
            type="button"
            aria-pressed={showArchived}
            onClick={() => setShowArchived((value) => !value)}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary ${
              showArchived
                ? "border-m3-primary/40 bg-m3-primary/5 text-m3-primary"
                : "border-m3-border bg-m3-card text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
            }`}
          >
            <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
            {t("settings.responsibilities.showArchived")}
            {showArchived && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        </div>
        <Surface padding="none" className="overflow-hidden">
          {isLoading ? (
            <div className="flex justify-center p-8">
              <Spinner label={t("settings.loading")} />
            </div>
          ) : displayedResponsibilities.length > 0 ? (
            <div className="divide-y divide-m3-border/70">
              {displayedResponsibilities.map((entry) => (
                <ResponsibilityDefinitionRow
                  key={entry.id}
                  entry={entry}
                  organization={organization}
                  teams={teams}
                  selected={entry.id === editingId}
                  canUpdate={canUpdateResponsibilities}
                  disabled={isSaving}
                  onEdit={() => edit(entry)}
                  onMove={(offset) => void move(entry.id, offset)}
                  onArchive={() => void changeArchivedState(entry.id, "archive")}
                  onRestore={() => void changeArchivedState(entry.id, "restore")}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-m3-sidebar text-m3-secondary">
                <Users className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold text-m3-text">
                {showArchived
                  ? t("settings.responsibilities.empty")
                  : t("settings.responsibilities.emptyList")}
              </p>
              <p className="mt-1 max-w-md text-sm text-m3-secondary">
                {t("settings.responsibilities.emptyListHint")}
              </p>
            </div>
          )}
        </Surface>
      </section>

      <ConfirmDialog
        isOpen={archiveConfirmId !== null}
        onClose={() => !isArchiving && setArchiveConfirmId(null)}
        onConfirm={() => void confirmArchive()}
        title={t("settings.responsibilities.remove")}
        message={t("settings.responsibilities.archiveConfirm")}
        confirmText={t("settings.responsibilities.remove")}
        cancelText={t("common.cancel")}
        isLoading={isArchiving}
      />
    </div>
  );
};

interface ResponsibilityDefinitionRowProps {
  entry: ResponsibilityCategory;
  organization: NonNullable<ReturnType<typeof useAuth>["organization"]>;
  teams: NonNullable<ReturnType<typeof useAuth>["teams"]>;
  selected: boolean;
  canUpdate: boolean;
  disabled: boolean;
  onEdit: () => void;
  onMove: (offset: -1 | 1) => void;
  onArchive: () => void;
  onRestore: () => void;
}

const ResponsibilityDefinitionRow: React.FC<ResponsibilityDefinitionRowProps> = ({
  entry,
  organization,
  teams,
  selected,
  canUpdate,
  disabled,
  onEdit,
  onMove,
  onArchive,
  onRestore,
}) => {
  const { t } = useI18n();
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const Icon = ICON_MAP[entry.icon];
  const colors = COLOR_MAP[entry.color];
  const archived = Boolean(entry.archivedAt);
  const pool = useMemo(
    () => [
      ...entry.teamIds.flatMap((id) => {
        const team = teams.find((candidate) => candidate.id === id);
        return team ? [{ id, label: team.name, kind: "team" as const }] : [];
      }),
      ...entry.memberIds.flatMap((id) => {
        const member = organization.members?.find((candidate) => candidate.id === id);
        return member ? [{ id, label: member.user.name, kind: "member" as const }] : [];
      }),
    ],
    [entry.memberIds, entry.teamIds, organization.members, teams],
  );

  return (
    <article
      className={`group flex flex-col gap-4 px-4 py-4 transition-colors sm:flex-row sm:items-center sm:px-5 ${
        selected ? "bg-m3-primary/[0.045]" : "hover:bg-m3-hover/45"
      } ${archived ? "opacity-75" : ""}`}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${colors.bg} ${colors.text}`}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="truncate text-sm font-semibold text-m3-text">{entry.label}</h4>
          {archived && <Badge variant="neutral">{t("settings.responsibilities.archived")}</Badge>}
        </div>
        {entry.description && (
          <p className="mt-1 line-clamp-1 text-sm text-m3-secondary">{entry.description}</p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {pool.length > 0 ? (
            <>
              {pool.slice(0, 3).map((item) => (
                <Badge key={`${item.kind}:${item.id}`} variant="neutral">
                  {item.kind === "team" && <Users className="mr-1 h-3 w-3" aria-hidden="true" />}
                  {item.kind === "member" && (
                    <UserRound className="mr-1 h-3 w-3" aria-hidden="true" />
                  )}
                  {item.label}
                </Badge>
              ))}
              {pool.length > 3 && <Badge variant="neutral">+{pool.length - 3}</Badge>}
            </>
          ) : (
            <span className="text-caption">{t("settings.responsibilities.poolEmpty")}</span>
          )}
          <Badge variant={entry.strategy === "manual" ? "neutral" : "accent"}>
            {t(`settings.responsibilities.strategy.${entry.strategy}`)}
          </Badge>
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-1 sm:pl-2">
        {!archived && canUpdate && (
          <Button variant="outline" size="sm" type="button" disabled={disabled} onClick={onEdit}>
            {t("settings.responsibilities.edit")}
          </Button>
        )}
        {canUpdate && (
          <div>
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
              aria-label={t("agenda.moreOptions")}
              aria-haspopup="menu"
              aria-expanded={Boolean(menuPosition)}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
            {menuPosition && (
              <ContextMenuSurface
                x={menuPosition.x}
                y={menuPosition.y}
                onClose={() => setMenuPosition(null)}
                ariaLabel={t("agenda.moreOptions")}
              >
                <ContextMenuLabel>{entry.label}</ContextMenuLabel>
                {!archived && (
                  <>
                    <ContextMenuItem
                      disabled={disabled}
                      onClick={() => {
                        setMenuPosition(null);
                        onMove(-1);
                      }}
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      {t("settings.responsibilities.moveUp")}
                    </ContextMenuItem>
                    <ContextMenuItem
                      disabled={disabled}
                      onClick={() => {
                        setMenuPosition(null);
                        onMove(1);
                      }}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      {t("settings.responsibilities.moveDown")}
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem
                      disabled={disabled}
                      className="text-m3-danger"
                      onClick={() => {
                        setMenuPosition(null);
                        onArchive();
                      }}
                    >
                      <Archive className="h-4 w-4" aria-hidden="true" />
                      {t("settings.responsibilities.remove")}
                    </ContextMenuItem>
                  </>
                )}
                {archived && (
                  <ContextMenuItem
                    disabled={disabled}
                    onClick={() => {
                      setMenuPosition(null);
                      onRestore();
                    }}
                  >
                    <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                    {t("settings.responsibilities.restore")}
                  </ContextMenuItem>
                )}
              </ContextMenuSurface>
            )}
          </div>
        )}
        {archived && !canUpdate && (
          <Badge variant="neutral">{t("settings.responsibilities.archived")}</Badge>
        )}
      </div>
    </article>
  );
};
