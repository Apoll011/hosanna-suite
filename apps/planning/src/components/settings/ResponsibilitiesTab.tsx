/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import {
  Badge,
  Button,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSurface,
  Input,
  Spinner,
  Surface,
  useCan,
} from "@hosanna/ui";
import { useResponsibilities } from "@hosanna/workspace-data/react";
import { COLOR_MAP, ICON_MAP } from "@hosanna/calendar";
import type {
  ResponsibilityCategory,
  ResponsibilityAssignmentRule,
  ResponsibilityColor,
  ResponsibilityIconKey,
  DelegationStrategyId,
} from "@hosanna/workspace-data/types";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Lock,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  Users,
  UserRound,
  X,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useSync } from "../../contexts/SyncContext";
import { ResponsibilityRuleEditor } from "./ResponsibilityRuleEditor";

export interface ResponsibilitiesTabProps {
  active: boolean;
}

type ResponsibilityStrategy = DelegationStrategyId;
type PoolTab = "people" | "teams";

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

const STRATEGIES: ResponsibilityStrategy[] = ["manual", "all", "rotate"];
export const ResponsibilitiesTab: React.FC<ResponsibilitiesTabProps> = ({ active }) => {
  const { organization } = useAuth();
  const { t, tc } = useI18n();
  const { showToast } = useSync();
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
  const [rotateCount, setRotateCount] = useState(1);
  const [assignmentRules, setAssignmentRules] = useState<ResponsibilityAssignmentRule[]>([]);
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);
  const [choosingRuleType, setChoosingRuleType] = useState(false);
  const [poolTab, setPoolTab] = useState<PoolTab>("people");
  const [poolSearch, setPoolSearch] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [attemptedSave, setAttemptedSave] = useState(false);
  const { responsibilities, isLoading, isSaving, create, update, archive, restore, reorder } =
    useResponsibilities({ includeArchived: showArchived });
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
  const canManageOrg = canUpdateResponsibilities || canCreateResponsibilities;
  const editing = editingId !== null;
  const editorDisabled =
    isSaving || (editing ? !canUpdateResponsibilities : !canCreateResponsibilities);
  const hasIncompleteRule = assignmentRules.some(
    (rule) =>
      (rule.conditionType === "weekday" && !rule.conditions.weekdays?.length) ||
      (rule.conditionType === "eventType" && !rule.conditions.eventTypes?.length) ||
      (rule.conditionType === "dateRange" && !rule.conditions.startsOn && !rule.conditions.endsOn),
  );
  const Icon = ICON_MAP[icon];
  const selectedColors = COLOR_MAP[color];
  const search = poolSearch.trim().toLocaleLowerCase();
  const filteredTeams = (organization.teams ?? []).filter((team) =>
    team.name.toLocaleLowerCase().includes(search),
  );
  const filteredMembers = (organization.members ?? []).filter((member) =>
    member.user.name.toLocaleLowerCase().includes(search),
  );
  const selectedPoolItems = [
    ...(organization.teams ?? [])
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
    setRotateCount(1);
    setAssignmentRules([]);
    setExpandedRuleId(null);
    setChoosingRuleType(false);
    setPoolSearch("");
    setPoolTab("people");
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
    setRotateCount(entry.strategyConfig.count ?? 1);
    setAssignmentRules(entry.assignmentRules?.version === 1 ? entry.assignmentRules.rules : []);
    setExpandedRuleId(null);
    setPoolSearch("");
    setPoolTab(entry.teamIds.length > 0 ? "teams" : "people");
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
    } catch {
      showToast({
        type: "error",
        title: t("settings.toast.orgSaveError"),
        description: t("settings.saveErrorDescription"),
      });
    }
  };

  const changeArchivedState = async (id: string, action: "archive" | "restore") => {
    if (action === "archive" && !window.confirm(t("settings.responsibilities.archiveConfirm"))) {
      return;
    }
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

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setAttemptedSave(true);
    if (!label.trim() || editorDisabled) return;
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
        assignmentRules: { version: 1 as const, rules: assignmentRules },
      };
      if (editingId) {
        await update(editingId, payload);
      } else {
        await create(payload);
      }
      showToast({ type: "success", title: t("settings.toast.orgSaved") });
      resetEditor();
    } catch {
      showToast({
        type: "error",
        title: t("settings.toast.orgSaveError"),
        description: t("settings.saveErrorDescription"),
      });
    }
  };

  const toggleTeam = (id: string) => {
    setTeamIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  };
  const toggleMember = (id: string) => {
    setMemberIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  };

  return (
    <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-title text-m3-text">{t("settings.responsibilities.title")}</h2>
          <p className="mt-1 max-w-2xl text-muted">{t("settings.responsibilities.pageDesc")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="neutral">
            {tc("settings.responsibilities.count", activeResponsibilities.length)}
          </Badge>
          {!canManageOrg && (
            <Badge variant="warning">
              <Lock className="mr-1 h-3 w-3" aria-hidden="true" />
              {t("settings.readOnly")}
            </Badge>
          )}
        </div>
      </div>

      <Surface padding="none" className="overflow-hidden">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-m3-border px-5 py-5 sm:px-7">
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
          {editing && (
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={resetEditor}
              disabled={isSaving}
              icon={<X className="h-4 w-4" aria-hidden="true" />}
            >
              {t("common.cancel")}
            </Button>
          )}
        </header>

        <form onSubmit={(event) => void handleSave(event)}>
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

              <section className="space-y-4 border-t border-m3-border pt-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-m3-text">
                      {t("settings.responsibilities.pool")}
                    </h4>
                    <p className="mt-1 text-caption">{t("settings.responsibilities.poolHint")}</p>
                  </div>
                  <Badge variant={selectedPoolItems.length > 0 ? "accent" : "neutral"}>
                    {tc("settings.responsibilities.poolCount", selectedPoolItems.length)}
                  </Badge>
                </div>

                {selectedPoolItems.length > 0 && (
                  <div
                    className="flex flex-wrap gap-1.5"
                    aria-label={t("settings.responsibilities.selectedPool")}
                  >
                    {selectedPoolItems.map((item) => (
                      <span
                        key={`${item.kind}:${item.id}`}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-m3-sidebar px-2.5 py-1.5 text-xs font-medium text-m3-text"
                      >
                        {item.kind === "team" ? (
                          <Users
                            className="h-3.5 w-3.5 shrink-0 text-m3-secondary"
                            aria-hidden="true"
                          />
                        ) : (
                          <UserRound
                            className="h-3.5 w-3.5 shrink-0 text-m3-secondary"
                            aria-hidden="true"
                          />
                        )}
                        <span className="max-w-40 truncate">{item.name}</span>
                        <button
                          type="button"
                          className="ml-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-m3-secondary hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-m3-primary"
                          aria-label={t("settings.responsibilities.removePoolItem", {
                            name: item.name,
                          })}
                          onClick={() =>
                            item.kind === "team" ? toggleTeam(item.id) : toggleMember(item.id)
                          }
                          disabled={editorDisabled}
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="overflow-hidden rounded-xl border border-m3-border">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-m3-border bg-m3-sidebar/40 p-3">
                    <div className="inline-flex rounded-lg bg-m3-hover p-1" role="tablist">
                      {(["people", "teams"] as const).map((tab) => {
                        const selected = poolTab === tab;
                        const count = tab === "people" ? memberIds.length : teamIds.length;
                        return (
                          <button
                            key={tab}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => {
                              setPoolTab(tab);
                              setPoolSearch("");
                            }}
                            className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary ${
                              selected
                                ? "bg-m3-card text-m3-text shadow-sm"
                                : "text-m3-secondary hover:text-m3-text"
                            }`}
                          >
                            {tab === "people" ? (
                              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {t(`settings.responsibilities.poolTab.${tab}`)}
                            {count > 0 && <span className="tabular-nums">{count}</span>}
                          </button>
                        );
                      })}
                    </div>
                    <div className="w-full sm:w-56">
                      <Input
                        value={poolSearch}
                        onChange={(event) => setPoolSearch(event.target.value)}
                        placeholder={t("settings.responsibilities.poolSearch")}
                        aria-label={t("settings.responsibilities.poolSearch")}
                        icon={<Search className="h-4 w-4" />}
                        disabled={editorDisabled}
                      />
                    </div>
                  </div>
                  <div role="tabpanel" className="custom-scrollbar max-h-64 overflow-y-auto p-2">
                    {poolTab === "teams" ? (
                      filteredTeams.length > 0 ? (
                        filteredTeams.map((team) => {
                          const selected = teamIds.includes(team.id);
                          return (
                            <button
                              key={team.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleTeam(team.id)}
                              disabled={editorDisabled}
                              className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                                selected ? "bg-m3-primary/5" : ""
                              }`}
                            >
                              <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                                  selected
                                    ? "bg-m3-primary/10 text-m3-primary"
                                    : "bg-m3-sidebar text-m3-secondary"
                                }`}
                              >
                                <Users className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <span className="min-w-0 flex-1 truncate text-sm font-medium text-m3-text">
                                {team.name}
                              </span>
                              {selected && (
                                <Check className="h-4 w-4 text-m3-primary" aria-hidden="true" />
                              )}
                            </button>
                          );
                        })
                      ) : (
                        <p className="px-3 py-8 text-center text-sm text-m3-secondary">
                          {search
                            ? t("settings.responsibilities.poolNoResults")
                            : t("settings.responsibilities.noTeams")}
                        </p>
                      )
                    ) : filteredMembers.length > 0 ? (
                      filteredMembers.map((member) => {
                        const selected = memberIds.includes(member.id);
                        return (
                          <button
                            key={member.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleMember(member.id)}
                            disabled={editorDisabled}
                            className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                              selected ? "bg-m3-primary/5" : ""
                            }`}
                          >
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                                selected
                                  ? "bg-m3-primary/10 text-m3-primary"
                                  : "bg-m3-sidebar text-m3-secondary"
                              }`}
                            >
                              {member.user.name
                                .split(/\s+/)
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((part) => part[0])
                                .join("")
                                .toLocaleUpperCase()}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-sm font-medium text-m3-text">
                              {member.user.name}
                            </span>
                            {selected && (
                              <Check className="h-4 w-4 text-m3-primary" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })
                    ) : (
                      <p className="px-3 py-8 text-center text-sm text-m3-secondary">
                        {search
                          ? t("settings.responsibilities.poolNoResults")
                          : t("settings.responsibilities.noMembers")}
                      </p>
                    )}
                  </div>
                </div>
              </section>

              <section className="space-y-4 border-t border-m3-border pt-6">
                <div>
                  <h4 className="text-sm font-semibold text-m3-text">
                    {t("settings.responsibilities.fallbackTitle")}
                  </h4>
                  <p className="mt-1 text-caption">{t("settings.responsibilities.fallbackHint")}</p>
                </div>
                <div className="grid gap-2 md:grid-cols-3">
                  {STRATEGIES.map((option) => {
                    const selected = strategy === option;
                    const OptionIcon = option === "manual" ? UserRound : Sparkles;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setStrategy(option)}
                        disabled={editorDisabled}
                        className={`flex min-h-24 cursor-pointer flex-col items-start rounded-xl border p-3 text-left transition-[background-color,border-color,box-shadow,transform] hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${
                          selected
                            ? "border-m3-primary/50 bg-m3-primary/[0.045] shadow-sm"
                            : "border-m3-border bg-m3-card"
                        }`}
                      >
                        <span className="flex w-full items-center justify-between gap-2">
                          <OptionIcon
                            className={`h-4 w-4 ${selected ? "text-m3-primary" : "text-m3-secondary"}`}
                            aria-hidden="true"
                          />
                          {selected && (
                            <Check className="h-4 w-4 text-m3-primary" aria-hidden="true" />
                          )}
                        </span>
                        <span className="mt-2 text-sm font-semibold text-m3-text">
                          {t(`settings.responsibilities.strategy.${option}`)}
                        </span>
                        <span className="mt-1 text-caption">
                          {t(`settings.responsibilities.strategyDescription.${option}`)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {strategy === "rotate" && (
                  <div className="max-w-xs">
                    <Input
                      type="number"
                      min={1}
                      max={50}
                      label={t("settings.responsibilities.rotateCount")}
                      helperText={t("settings.responsibilities.rotateCountHint")}
                      value={rotateCount}
                      onChange={(event) =>
                        setRotateCount(Math.min(50, Math.max(1, Number(event.target.value) || 1)))
                      }
                      disabled={editorDisabled}
                    />
                  </div>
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
                        className="min-h-10 cursor-pointer rounded-lg border border-m3-border bg-m3-card px-3 text-sm font-medium text-m3-text transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {t(`settings.responsibilities.ruleType.${conditionType}`)}
                      </button>
                    ))}
                  </div>
                )}
                {hasIncompleteRule && (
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
                        members={(organization.members ?? []).map((member) => ({
                          id: member.id,
                          name: member.user.name,
                        }))}
                        teams={(organization.teams ?? []).map((team) => ({
                          id: team.id,
                          name: team.name,
                        }))}
                        defaultPool={{ teamIds, memberIds }}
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
                <p className="text-caption">
                  {t("settings.responsibilities.fallbackForRules", {
                    strategy: t(`settings.responsibilities.strategy.${strategy}`),
                  })}
                </p>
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

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-m3-border pt-5">
                {editing && (
                  <Button variant="ghost" type="button" onClick={resetEditor} disabled={isSaving}>
                    {t("common.cancel")}
                  </Button>
                )}
                <Button
                  variant="primary"
                  type="submit"
                  disabled={!label.trim() || editorDisabled || hasIncompleteRule}
                  isLoading={isSaving}
                  icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  {isSaving
                    ? t("settings.saving")
                    : editing
                      ? t("common.save")
                      : t("settings.responsibilities.add")}
                </Button>
              </div>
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
                    {tc("settings.responsibilities.peopleToSuggest", rotateCount)}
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
    </div>
  );
};

interface ResponsibilityDefinitionRowProps {
  entry: ResponsibilityCategory;
  organization: NonNullable<ReturnType<typeof useAuth>["organization"]>;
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
        const team = organization.teams?.find((candidate) => candidate.id === id);
        return team ? [{ id, label: team.name, kind: "team" as const }] : [];
      }),
      ...entry.memberIds.flatMap((id) => {
        const member = organization.members?.find((candidate) => candidate.id === id);
        return member ? [{ id, label: member.user.name, kind: "member" as const }] : [];
      }),
    ],
    [entry.memberIds, entry.teamIds, organization.members, organization.teams],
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
