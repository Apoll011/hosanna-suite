/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Button, Input, SpringDropdown } from "@hosanna/ui";
import type {
  ResponsibilityAssignmentRule,
  ResponsibilityRulePool,
} from "@hosanna/workspace-data/types";
import { ArrowDown, ArrowUp, ChevronDown, X } from "lucide-react";
import React from "react";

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
  const setStrategy = (strategy: Strategy) => {
    const strategyConfig: ResponsibilityAssignmentRule["strategyConfig"] =
      strategy === "rotate"
        ? { count: 1 }
        : strategy === "fixed"
          ? { memberId: members[0]?.id ?? "" }
          : strategy === "periodRotate"
            ? {
                period: "month" as const,
                interval: 1,
                anchorDate: new Date().toISOString().slice(0, 10),
                sequence: [],
              }
            : {};
    onChange({ ...rule, strategy, strategyConfig });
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
    rule.pool
      ? t("settings.responsibilities.customPoolSummary")
      : t("settings.responsibilities.sharedPoolSummary"),
  ]
    .filter(Boolean)
    .join(" · ");

  const updateConditions = (patch: Partial<ResponsibilityAssignmentRule["conditions"]>) =>
    onChange({ ...rule, conditions: { ...rule.conditions, ...patch } });

  const togglePoolItem = (kind: "team" | "member", id: string) => {
    const source = rule.pool ?? {
      teamIds: [...defaultPool.teamIds],
      memberIds: [...defaultPool.memberIds],
    };
    const values = kind === "team" ? source.teamIds : source.memberIds;
    const next = values.includes(id) ? values.filter((value) => value !== id) : [...values, id];
    onChange({
      ...rule,
      pool: kind === "team" ? { ...source, teamIds: next } : { ...source, memberIds: next },
    });
  };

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

      {expanded && (
        <div className="space-y-5 border-t border-m3-border px-4 py-4 sm:px-5">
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
                      count: Math.min(50, Math.max(1, Number(event.target.value) || 1)),
                    },
                  })
                }
                disabled={disabled}
              />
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
                onChange={(memberId) => onChange({ ...rule, strategyConfig: { memberId } })}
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
                    rule.strategyConfig.period === "week" || rule.strategyConfig.period === "days"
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
                            rule.strategyConfig.anchorDate ?? new Date().toISOString().slice(0, 10),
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
            {rule.strategy !== "manual" && (
              <details className="group border-t border-m3-border pt-3">
                <summary className="min-h-9 cursor-pointer text-sm font-medium text-m3-secondary marker:text-m3-secondary focus-visible:outline-2 focus-visible:outline-m3-primary">
                  {rule.pool
                    ? t("settings.responsibilities.rulePool")
                    : t("settings.responsibilities.rulePool")}
                </summary>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    ...teams.map((item) => ({ ...item, kind: "team" as const })),
                    ...members.map((item) => ({ ...item, kind: "member" as const })),
                  ].map((item) => {
                    const selected =
                      item.kind === "team"
                        ? (rule.pool?.teamIds.includes(item.id) ??
                          defaultPool.teamIds.includes(item.id))
                        : (rule.pool?.memberIds.includes(item.id) ??
                          defaultPool.memberIds.includes(item.id));
                    return (
                      <button
                        key={`${item.kind}:${item.id}`}
                        type="button"
                        aria-pressed={selected}
                        disabled={disabled}
                        onClick={() => togglePoolItem(item.kind, item.id)}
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
              </details>
            )}
          </section>
        </div>
      )}
    </article>
  );
}
