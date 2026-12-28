/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Button, Drawer, Input } from "@hosanna/ui";
import type { ResponsibilityRulePool } from "@hosanna/workspace-data/types";
import { Check, Search, Users, UserRound, X } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

type PoolTab = "people" | "teams";

interface ResponsibilityPoolDrawerProps {
  isOpen: boolean;
  title: string;
  pool: ResponsibilityRulePool;
  members: Array<{ id: string; name: string }>;
  teams: Array<{ id: string; name: string }>;
  disabled?: boolean;
  onChange: (pool: ResponsibilityRulePool) => void;
  onClose: () => void;
}

export function ResponsibilityPoolDrawer({
  isOpen,
  title,
  pool,
  members,
  teams,
  disabled = false,
  onChange,
  onClose,
}: ResponsibilityPoolDrawerProps) {
  const { t, tc } = useI18n();
  const [tab, setTab] = useState<PoolTab>("people");
  const [search, setSearch] = useState("");
  const [prevOpen, setPrevOpen] = useState(isOpen);

  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setTab("people");
      setSearch("");
    }
  }

  const filtered =
    tab === "people"
      ? members.filter((member) =>
          member.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
        )
      : teams.filter((team) => team.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const selectedIds = tab === "people" ? pool.memberIds : pool.teamIds;

  const toggle = (id: string) => {
    const selected = selectedIds.includes(id);
    const next = selectedIds.filter((value) => value !== id);
    if (!selected) next.push(id);
    onChange(tab === "people" ? { ...pool, memberIds: next } : { ...pool, teamIds: next });
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={t("settings.responsibilities.pool")}
      closeLabel={t("common.close")}
      size="md"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-caption">
            {tc(
              "settings.responsibilities.poolCount",
              pool.teamIds.length + pool.memberIds.length,
            )}
          </span>
          <Button type="button" variant="primary" onClick={onClose}>
            {t("common.close")}
          </Button>
        </div>
      }
    >
      <div className="-mx-6 -my-5 flex flex-col">
        <div className="flex items-center gap-2 border-b border-m3-border px-3 py-3 sm:gap-3 sm:px-6">
            <div className="inline-flex shrink-0 rounded-lg bg-m3-hover p-1" role="tablist">
              {(["people", "teams"] as const).map((nextTab) => {
                const isSelected = tab === nextTab;
                const count = nextTab === "people" ? pool.memberIds.length : pool.teamIds.length;
                const Icon = nextTab === "people" ? UserRound : Users;
                return (
                  <button
                    key={nextTab}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setTab(nextTab);
                      setSearch("");
                    }}
                    className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary ${
                      isSelected
                        ? "bg-m3-card text-m3-text shadow-sm"
                        : "text-m3-secondary hover:text-m3-text"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(`settings.responsibilities.poolTab.${nextTab}`)}
                    {count > 0 && <span className="tabular-nums">{count}</span>}
                  </button>
                );
              })}
            </div>
            <div className="min-w-0 flex-1">
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("settings.responsibilities.poolSearch")}
                aria-label={t("settings.responsibilities.poolSearch")}
                icon={<Search className="h-4 w-4" />}
                disabled={disabled}
              />
            </div>
          </div>
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
            {filtered.length > 0 ? (
              filtered.map((item) => {
                const selected = selectedIds.includes(item.id);
                const Icon = tab === "people" ? UserRound : Users;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    disabled={disabled}
                    onClick={() => toggle(item.id)}
                    className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-m3-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                      selected ? "bg-m3-primary/5" : ""
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-m3-sidebar text-m3-secondary">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-m3-text">
                      {item.name}
                    </span>
                    {selected && <Check className="h-4 w-4 text-m3-primary" aria-hidden="true" />}
                  </button>
                );
              })
            ) : (
              <p className="px-3 py-8 text-center text-sm text-m3-secondary">
                {search
                  ? t("settings.responsibilities.poolNoResults")
                  : tab === "people"
                    ? t("settings.responsibilities.noMembers")
                    : t("settings.responsibilities.noTeams")}
              </p>
            )}
          </div>
        </div>
    </Drawer>
  );
}
