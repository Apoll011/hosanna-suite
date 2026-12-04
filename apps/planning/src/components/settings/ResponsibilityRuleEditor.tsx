/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Button, Input, SpringDropdown, useFocusTrap, usePresence } from "@hosanna/ui";
import type {
  ResponsibilityAssignmentRule,
  ResponsibilityRulePool,
} from "@hosanna/workspace-data/types";
import { ArrowDown, ArrowUp, ChevronDown, X } from "lucide-react";
import React, { useEffect, useId, useRef } from "react";

type Strategy = ResponsibilityAssignmentRule["strategy"];

const STRATEGIES: Strategy[] = ["manual", "all", "rotate", "fixed", "periodRotate"];
const WEEKDAYS = [
  { value: 0, key: "sun" },
  { value: 1, key: "mon" },
  { value: 2, key: "tue" },
  { value: 3, key: "wed" },
  { value: 4, key: "thu" },
  { value: 5, key: "fri" },
  { value: 6, key: "sat" },
] as const;

interface AssignmentRuleEditorProps {
  rule: ResponsibilityAssignmentRule;
  index: number;
  count: number;
  expanded: boolean;
  disabled: boolean;
  members: Array<{ id: string; name: string }>;
  teams: Array<{ id: string; name: string }>;
  defaultPool: ResponsibilityRulePool;
  onToggle: () => void;
  onChange: (rule: ResponsibilityAssignmentRule) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

export function ResponsibilityRuleEditor({
  rule,
  index,
  count,
  expanded,
  disabled,
  members,
  teams,
  defaultPool,
  onToggle,
  onChange,
  onMove,
  onRemove,
}: AssignmentRuleEditorProps) {
  const { t } = useI18n();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const mounted = usePresence(expanded, 220);
  useFocusTrap(expanded && mounted, panelRef, { focusPanel: true });

  useEffect(() => {
    if (!expanded) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onToggle();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [expanded, onToggle]);

  const setStrategy = (strategy: Strategy) => {
    const strategyConfig: ResponsibilityAssignmentRule["strategyConfig"] =
      strategy === "rotate"
        ? { count: 1 }
        : strategy === "fixed"
          ? { memberId: "" }
          : strategy === "periodRotate"
            ? {
                period: "month" as const,
                interval: 1,
                anchorDate: new Date().toISOString().slice(0, 10),
                sequence: [],
              }
            : {};
    const pool =
      strategy === "fixed" || strategy === "periodRotate"
        ? { teamIds: [], memberIds: [] }
        : rule.strategy === "fixed" || rule.strategy === "periodRotate"
          ? undefined
          : rule.pool;
    onChange({ ...rule, strategy, strategyConfig, pool });
  };

  const summary = [
    rule.conditionType === "weekday" && rule.conditions.weekdays?.length
      ? rule.conditions.weekdays
          .map((day) => {
            const weekday = WEEKDAYS.find((item) => item.value === day);
            return weekday ? t(`settings.responsibilities.weekday.${weekday.key}`) : "";
          })
          .filter(Boolean)
          .join(", ")
      : rule.conditionType === "weekday"
        ? t("settings.responsibilities.chooseWeekdays")
        : "",
    rule.conditionType === "eventType"
      ? rule.conditions.eventTypes?.join(", ") || t("settings.responsibilities.chooseEventType")
      : "",
    rule.conditionType === "dateRange"
      ? [rule.conditions.startsOn, rule.conditions.endsOn].filter(Boolean).join(" - ") ||
        t("settings.responsibilities.chooseDateRange")
      : "",
    t(`settings.responsibilities.strategy.${rule.strategy}`),
    rule.strategy === "all" || rule.strategy === "rotate"
      ? rule.pool
        ? t("settings.responsibilities.customPoolSummary")
        : t("settings.responsibilities.sharedPoolSummary")
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const avoidTogether = Array.isArray(rule.strategyConfig.avoidTogether)
    ? rule.strategyConfig.avoidTogether.filter(
        (pair): pair is [string, string] =>
          Array.isArray(pair) &&
          pair.length === 2 &&
          typeof pair[0] === "string" &&
          typeof pair[1] === "string",
      )
    : [];

  const updateConditions = (patch: Partial<ResponsibilityAssignmentRule["conditions"]>) =>
    onChange({ ...rule, conditions: { ...rule.conditions, ...patch } });

  return (
    <article className="overflow-hidden rounded-xl border border-m3-border bg-m3-card">
      <div className="flex items-center gap-2 p-3 sm:p-4">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={onToggle}
          className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-m3-sidebar text-xs font-semibold tabular-nums text-m3-secondary">
            {index + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-m3-text">
              {rule.name || t("settings.responsibilities.newRule")}
            </span>
            <span className="mt-0.5 block truncate text-xs text-m3-secondary">{summary}</span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-m3-secondary transition-transform duration-200 ${
              expanded ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            disabled={disabled || index === 0}
            aria-label={t("settings.responsibilities.moveRuleUp")}
            onClick={() => onMove(-1)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-m3-secondary hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={disabled || index === count - 1}
            aria-label={t("settings.responsibilities.moveRuleDown")}
            onClick={() => onMove(1)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-m3-secondary hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={disabled}
            aria-label={t("settings.responsibilities.removeRule")}
            onClick={onRemove}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-m3-secondary hover:bg-m3-danger/10 hover:text-m3-danger focus-visible:outline-2 focus-visible:outline-m3-danger disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {mounted && (
        <div className="fixed inset-0 z-50 overscroll-contain">
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={onToggle}
            className={`absolute inset-0 cursor-default bg-m3-bg/55 ${
              expanded ? "planning-drawer-scrim-in" : "planning-drawer-scrim-out"
            }`}
          />
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className={`absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-m3-border bg-m3-card shadow-[var(--shadow-lg)] outline-none ${
              expanded ? "planning-drawer-in" : "planning-drawer-out"
            }`}
          >
            <header className="flex items-start justify-between gap-3 border-b border-m3-border px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-label">{t("settings.responsibilities.rulesTitle")}</p>
                <h2 id={titleId} className="mt-1 truncate text-title text-m3-text">
                  {rule.name || t("settings.responsibilities.newRule")}
                </h2>
              </div>
              <button
                type="button"
                onClick={onToggle}
                aria-label={t("common.close")}
                title={t("common.close")}
                className="-m-1 shrink-0 cursor-pointer rounded-md p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </header>
            <div className="custom-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
              <Input
                label={t("settings.responsibilities.ruleName")}
                value={rule.name}
                onChange={(event) => onChange({ ...rule, name: event.target.value })}
                disabled={disabled}
                maxLength={80}
              />

              <section className="space-y-3">
                <h5 className="text-sm font-semibold text-m3-text">
                  {t("settings.responsibilities.when")}
                </h5>
                {rule.conditionType === "weekday" && (
                  <div>
                    <span className="mb-1.5 block text-label">
                      {t("settings.responsibilities.ruleWeekdays")}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {WEEKDAYS.map(({ value, key }) => {
                        const selected = rule.conditions.weekdays?.includes(value) ?? false;
                        return (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={selected}
                            disabled={disabled}
                            onClick={() => {
                              const weekdays = rule.conditions.weekdays ?? [];
                              const next = selected
                                ? weekdays.filter((day) => day !== value)
                                : [...weekdays, value].sort();
                              updateConditions({ weekdays: next.length ? next : undefined });
                            }}
                            className={`min-h-9 min-w-10 cursor-pointer rounded-md border px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                              selected
                                ? "border-m3-primary/50 bg-m3-primary/10 text-m3-primary"
                                : "border-m3-border text-m3-secondary hover:bg-m3-hover"
                            }`}
                          >
                            {t(`settings.responsibilities.weekday.${key}`)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {rule.conditionType === "eventType" && (
                  <Input
                    label={t("settings.responsibilities.ruleEventTypes")}
                    value={rule.conditions.eventTypes?.join(", ") ?? ""}
                    placeholder={t("settings.responsibilities.eventTypePlaceholder")}
                    onChange={(event) => {
                      const eventTypes = event.target.value
                        .split(",")
                        .map((value) => value.trim())
                        .filter(Boolean);
                      updateConditions({ eventTypes: eventTypes.length ? eventTypes : undefined });
                    }}
                    disabled={disabled}
                  />
                )}
                {rule.conditionType === "dateRange" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      type="date"
                      label={t("settings.responsibilities.ruleStartsOn")}
                      value={rule.conditions.startsOn ?? ""}
                      onChange={(event) =>
                        updateConditions({ startsOn: event.target.value || undefined })
                      }
                      disabled={disabled}
                    />
                    <Input
                      type="date"
                      label={t("settings.responsibilities.ruleEndsOn")}
                      value={rule.conditions.endsOn ?? ""}
                      onChange={(event) =>
                        updateConditions({ endsOn: event.target.value || undefined })
                      }
                      disabled={disabled}
                    />
                  </div>
                )}
              </section>

              <section className="space-y-3 border-t border-m3-border pt-4">
                <h5 className="text-sm font-semibold text-m3-text">
                  {t("settings.responsibilities.assign")}
                </h5>
                <SpringDropdown
                  ariaLabel={t("settings.responsibilities.ruleStrategy")}
                  options={STRATEGIES.map((strategy) => ({
                    id: strategy,
                    label: t(`settings.responsibilities.strategy.${strategy}`),
                  }))}
                  mode="single"
                  selected={rule.strategy}
                  onChange={setStrategy}
                  disabled={disabled}
                />
                {rule.strategy === "rotate" && (
                  <>
                    <Input
                      type="number"
                      min={1}
                      max={50}
                      label={t("settings.responsibilities.rotateCount")}
                      value={Number(rule.strategyConfig.count ?? 1)}
                      onChange={(event) =>
                        onChange({
                          ...rule,
                          strategyConfig: {
                            ...rule.strategyConfig,
                            count: Math.min(50, Math.max(1, Number(event.target.value) || 1)),
                          },
                        })
                      }
                      disabled={disabled}
                    />
                    <div className="space-y-2 border-t border-m3-border pt-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-m3-text">
                            {t("settings.responsibilities.avoidTogether")}
                          </p>
                          <p className="mt-0.5 text-caption">
                            {t("settings.responsibilities.avoidTogetherHint")}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={
                            disabled ||
                            members.length < 2 ||
                            Number(rule.strategyConfig.count ?? 1) < 2
                          }
                          onClick={() => {
                            const existing = avoidTogether;
                            const candidates = members.filter(
                              (member) => !existing.some((pair) => pair.includes(member.id)),
                            );
                            const available = candidates.length >= 2 ? candidates : members;
                            if (available.length < 2) return;
                            onChange({
                              ...rule,
                              strategyConfig: {
                                ...rule.strategyConfig,
                                avoidTogether: [...existing, [available[0]!.id, available[1]!.id]],
                              },
                            });
                          }}
                        >
                          {t("settings.responsibilities.addAvoidPair")}
                        </Button>
                      </div>
                      {avoidTogether.map((pair, index) => {
                        const pairs = avoidTogether;
                        return (
                          <div
                            key={`avoid-pair-${index}`}
                            className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2"
                          >
                            {[0, 1].map((side) => {
                              const selectedId = pair[side];
                              const excludedId = pair[side === 0 ? 1 : 0];
                              return (
                                <React.Fragment key={side}>
                                  {side === 1 && (
                                    <span className="text-xs text-m3-secondary">
                                      {t("settings.responsibilities.notWith")}
                                    </span>
                                  )}
                                  <SpringDropdown
                                    ariaLabel={`${t("settings.responsibilities.avoidTogether")} ${side + 1}`}
                                    options={members
                                      .filter(
                                        (member) =>
                                          member.id === selectedId || member.id !== excludedId,
                                      )
                                      .map((member) => ({
                                        id: member.id,
                                        label: member.name,
                                      }))}
                                    mode="single"
                                    selected={selectedId}
                                    onChange={(memberId) => {
                                      const next = [...pairs];
                                      const updated: [string, string] = [...pair];
                                      updated[side as 0 | 1] = memberId;
                                      next[index] = updated;
                                      onChange({
                                        ...rule,
                                        strategyConfig: {
                                          ...rule.strategyConfig,
                                          avoidTogether: next,
                                        },
                                      });
                                    }}
                                    disabled={disabled || members.length < 2}
                                  />
                                </React.Fragment>
                              );
                            })}
                            <button
                              type="button"
                              aria-label={t("settings.responsibilities.removeAvoidPair")}
                              disabled={disabled}
                              onClick={() =>
                                onChange({
                                  ...rule,
                                  strategyConfig: {
                                    ...rule.strategyConfig,
                                    avoidTogether: pairs.filter(
                                      (_, pairIndex) => pairIndex !== index,
                                    ),
                                  },
                                })
                              }
                              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-m3-secondary hover:bg-m3-danger/10 hover:text-m3-danger focus-visible:outline-2 focus-visible:outline-m3-danger disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
                {rule.strategy === "fixed" && (
                  <SpringDropdown
                    ariaLabel={t("settings.responsibilities.fixedPerson")}
                    options={members.map((member) => ({ id: member.id, label: member.name }))}
                    mode="single"
                    selected={
                      typeof rule.strategyConfig.memberId === "string"
                        ? rule.strategyConfig.memberId
                        : (members[0]?.id ?? "")
                    }
                    onChange={(memberId) =>
                      onChange({
                        ...rule,
                        pool: { teamIds: [], memberIds: [memberId] },
                        strategyConfig: { memberId },
                      })
                    }
                    disabled={disabled || members.length === 0}
                  />
                )}
                {rule.strategy === "periodRotate" && (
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
                        rule.strategyConfig.period === "week" ||
                        rule.strategyConfig.period === "days"
                          ? rule.strategyConfig.period
                          : "month"
                      }
                      onChange={(period) =>
                        onChange({
                          ...rule,
                          strategyConfig: { ...rule.strategyConfig, period },
                        })
                      }
                      disabled={disabled}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        type="date"
                        label={t("settings.responsibilities.anchorDate")}
                        value={
                          typeof rule.strategyConfig.anchorDate === "string"
                            ? rule.strategyConfig.anchorDate
                            : new Date().toISOString().slice(0, 10)
                        }
                        onChange={(event) =>
                          onChange({
                            ...rule,
                            strategyConfig: {
                              ...rule.strategyConfig,
                              anchorDate: event.target.value,
                              period: rule.strategyConfig.period ?? "month",
                              interval: Number(rule.strategyConfig.interval ?? 1),
                            },
                          })
                        }
                        disabled={disabled}
                      />
                      <Input
                        type="number"
                        min={1}
                        max={366}
                        label={t("settings.responsibilities.interval")}
                        value={Number(rule.strategyConfig.interval ?? 1)}
                        onChange={(event) =>
                          onChange({
                            ...rule,
                            strategyConfig: {
                              ...rule.strategyConfig,
                              anchorDate:
                                rule.strategyConfig.anchorDate ??
                                new Date().toISOString().slice(0, 10),
                              period: rule.strategyConfig.period ?? "month",
                              interval: Math.max(1, Number(event.target.value) || 1),
                            },
                          })
                        }
                        disabled={disabled}
                      />
                    </div>
                    <div>
                      <span className="mb-1.5 block text-label">
                        {t("settings.responsibilities.sequence")}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {members.map((member) => {
                          const sequence = Array.isArray(rule.strategyConfig.sequence)
                            ? rule.strategyConfig.sequence
                            : [];
                          const selected = sequence.includes(member.id);
                          const sequencePosition = sequence.indexOf(member.id);
                          return (
                            <button
                              key={member.id}
                              type="button"
                              aria-pressed={selected}
                              disabled={disabled}
                              onClick={() => {
                                const next = selected
                                  ? sequence.filter((id) => id !== member.id)
                                  : [...sequence, member.id];
                                onChange({
                                  ...rule,
                                  pool: { teamIds: [], memberIds: next },
                                  strategyConfig: { ...rule.strategyConfig, sequence: next },
                                });
                              }}
                              className={`min-h-9 cursor-pointer rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                                selected
                                  ? "border-m3-primary/50 bg-m3-primary/10 text-m3-primary"
                                  : "border-m3-border text-m3-secondary hover:bg-m3-hover"
                              }`}
                            >
                              {selected ? `${sequencePosition + 1}. ${member.name}` : member.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
                {(rule.strategy === "all" || rule.strategy === "rotate") && (
                  <div className="border-t border-m3-border pt-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-m3-text">
                          {t("settings.responsibilities.rulePool")}
                        </p>
                        <p className="mt-0.5 truncate text-caption">
                          {rule.pool
                            ? t("settings.responsibilities.customPoolSummary")
                            : t("settings.responsibilities.sharedPoolSummary")}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 space-y-3">
                      {[
                        {
                          kind: "member" as const,
                          label: t("settings.responsibilities.poolTab.people"),
                          items: members,
                          selectedIds: (rule.pool ?? defaultPool).memberIds,
                        },
                        {
                          kind: "team" as const,
                          label: t("settings.responsibilities.poolTab.teams"),
                          items: teams,
                          selectedIds: (rule.pool ?? defaultPool).teamIds,
                        },
                      ].map((group) => (
                        <div key={group.kind}>
                          <p className="mb-1.5 text-xs font-medium text-m3-secondary">
                            {group.label}
                          </p>
                          {group.items.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {group.items.map((item) => {
                                const selected = group.selectedIds.includes(item.id);
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    aria-pressed={selected}
                                    disabled={disabled}
                                    onClick={() => {
                                      const source = rule.pool ?? {
                                        teamIds: [...defaultPool.teamIds],
                                        memberIds: [...defaultPool.memberIds],
                                      };
                                      const ids =
                                        group.kind === "member" ? source.memberIds : source.teamIds;
                                      const nextIds = selected
                                        ? ids.filter((id) => id !== item.id)
                                        : [...ids, item.id];
                                      onChange({
                                        ...rule,
                                        pool:
                                          group.kind === "member"
                                            ? { ...source, memberIds: nextIds }
                                            : { ...source, teamIds: nextIds },
                                      });
                                    }}
                                    className={`min-h-9 cursor-pointer rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                                      selected
                                        ? "border-m3-primary/50 bg-m3-primary/10 text-m3-primary"
                                        : "border-m3-border text-m3-secondary hover:bg-m3-hover"
                                    }`}
                                  >
                                    {item.name}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-xs text-m3-secondary">
                              {group.kind === "member"
                                ? t("settings.responsibilities.noMembers")
                                : t("settings.responsibilities.noTeams")}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                    {rule.pool && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-2"
                        disabled={disabled}
                        onClick={() => onChange({ ...rule, pool: undefined })}
                      >
                        {t("settings.responsibilities.useDefaultPool")}
                      </Button>
                    )}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
