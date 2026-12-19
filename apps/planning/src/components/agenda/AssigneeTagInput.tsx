/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useAuth } from "@/src/contexts/AuthContext";
import { useI18n } from "@/src/lib/i18n";
import type { Assignee } from "@hosanna/workspace-data/types";
import { getAvatarGradient, getInitials } from "@hosanna/ui";
import { X } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface AssigneeTagInputProps {
  assignees: Assignee[];
  onChange: (assignees: Assignee[]) => void;
  manualSuggestions?: Assignee[];
  eligibleMemberIds?: string[];
  unavailableMemberIds?: string[];
  disabled?: boolean;
  externalBadgeLabel?: string;
  inputAriaLabel?: string;
  maxAssignees?: number;
}

type AssigneeView = {
  value: Assignee;
  key: string;
  name: string;
  avatarUrl?: string;
  member: boolean;
};

export const AssigneeTagInput: React.FC<AssigneeTagInputProps> = ({
  assignees,
  onChange,
  manualSuggestions = [],
  eligibleMemberIds,
  unavailableMemberIds,
  disabled = false,
  externalBadgeLabel,
  inputAriaLabel,
  maxAssignees,
}) => {
  const { organization } = useAuth();
  const { t } = useI18n();
  const [draft, setDraft] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const atLimit = maxAssignees !== undefined && assignees.length >= maxAssignees;
  const inputDisabled = disabled || atLimit;
  const [prevInputDisabled, setPrevInputDisabled] = useState(inputDisabled);
  if (prevInputDisabled !== inputDisabled) {
    setPrevInputDisabled(inputDisabled);
    if (inputDisabled) setOpen(false);
  }

  const unavailable = useMemo(() => new Set(unavailableMemberIds ?? []), [unavailableMemberIds]);
  const memberById = useMemo(
    () => new Map((organization?.members ?? []).map((member) => [member.id, member])),
    [organization?.members],
  );
  const toView = useCallback(
    (value: Assignee): AssigneeView => {
      if (value.type === "external") {
        return {
          value,
          key: `external:${value.name.trim().toLowerCase()}`,
          name: value.name,
          member: false,
        };
      }
      const member = memberById.get(value.memberId);
      return {
        value,
        key: `member:${value.memberId}`,
        name: member?.user.name ?? value.memberId,
        avatarUrl: member?.user.image ?? undefined,
        member: true,
      };
    },
    [memberById],
  );

  const suggestions = useMemo(() => {
    const eligible = eligibleMemberIds ? new Set(eligibleMemberIds) : null;
    const members: AssigneeView[] = (organization?.members ?? [])
      .filter((member) => !eligible || eligible.size === 0 || eligible.has(member.id))
      .map((member) => ({
        value: { type: "member", memberId: member.id },
        key: `member:${member.id}`,
        name: member.user.name,
        avatarUrl: member.user.image ?? undefined,
        member: true,
      }));
    const knownNames = new Set(members.map((member) => member.name.trim().toLowerCase()));
    const external = manualSuggestions
      .filter(
        (assignee): assignee is Extract<Assignee, { type: "external" }> =>
          assignee.type === "external" && !knownNames.has(assignee.name.trim().toLowerCase()),
      )
      .map(toView);
    return [...members, ...external];
  }, [eligibleMemberIds, manualSuggestions, organization?.members, toView]);

  const query = draft.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      query
        ? suggestions.filter((suggestion) => suggestion.name.toLowerCase().includes(query))
        : suggestions,
    [query, suggestions],
  );

  const addAssignee = (value: Assignee) => {
    if (inputDisabled) return;
    const candidate = toView(value);
    const exists = assignees.some((assignee) => toView(assignee).key === candidate.key);
    if (!exists) onChange([...assignees, value]);
    setDraft("");
    setOpen(false);
    setHighlight(0);
  };

  const addFromDraft = () => {
    if (inputDisabled) return;
    const name = draft.trim();
    if (!name) return;
    const member = (organization?.members ?? []).find(
      (entry) =>
        (!eligibleMemberIds ||
          eligibleMemberIds.length === 0 ||
          eligibleMemberIds.includes(entry.id)) &&
        entry.user.name.trim().toLowerCase() === name.toLowerCase(),
    );
    addAssignee(member ? { type: "member", memberId: member.id } : { type: "external", name });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (inputDisabled) return;
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      if (draft.trim() && filtered.length > 0)
        addAssignee(filtered[highlight % filtered.length].value);
      else addFromDraft();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setHighlight((value) => (filtered.length ? (value + 1) % filtered.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((value) =>
        filtered.length ? (value - 1 + filtered.length) % filtered.length : 0,
      );
    } else if (event.key === "Escape") {
      if (open) event.stopPropagation();
      setOpen(false);
    } else {
      setOpen(true);
      setHighlight(0);
    }
  };

  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const avatar = (entry: AssigneeView, className: string) => (
    <span
      className={`${className} flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-linear-to-tr font-extrabold text-white ${getAvatarGradient(entry.name)}`}
    >
      {entry.avatarUrl ? (
        <img src={entry.avatarUrl} alt={entry.name} className="h-full w-full object-cover" />
      ) : (
        getInitials(entry.name)
      )}
    </span>
  );

  return (
    <div ref={rootRef}>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {assignees.map((assignee) => {
          const entry = toView(assignee);
          return (
            <span
              key={entry.key}
              className="flex items-center gap-1.5 rounded-(--radius-pill) bg-m3-sidebar py-1 pl-1 pr-2 text-xs font-semibold text-m3-text"
            >
              {avatar(entry, "h-5 w-5 text-[9px]")}
              {entry.name}
              {entry.member &&
              entry.value.type === "member" &&
              unavailable.has(entry.value.memberId) ? (
                <span className="rounded-(--radius-pill) border border-m3-danger/30 bg-m3-danger/10 px-1.5 py-0.5 text-label text-m3-danger">
                  {t("agenda.unavailableBadge")}
                </span>
              ) : entry.member ? (
                <span className="rounded-(--radius-pill) border border-m3-primary/20 bg-m3-primary/10 px-1.5 py-0.5 text-label text-m3-primary">
                  {t("agenda.memberBadge")}
                </span>
              ) : null}
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(assignees.filter((item) => toView(item).key !== entry.key))}
                aria-label={`${t("agenda.remove")} ${entry.name}`}
                title={t("agenda.remove")}
                className="inline-flex min-h-6 min-w-6 cursor-pointer items-center justify-center text-m3-secondary hover:text-m3-danger disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-m3-secondary"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          );
        })}
      </div>

      <div className="relative">
        <div className="flex gap-2">
          <input
            value={draft}
            aria-label={inputAriaLabel ?? t("agenda.assignedPeople")}
            onChange={(event) => {
              setDraft(event.target.value);
              setOpen(true);
              setHighlight(0);
            }}
            onFocus={() => {
              if (!inputDisabled) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={t("agenda.assigneePlaceholder")}
            disabled={inputDisabled}
            className="min-h-10 flex-1 rounded-md border border-m3-border bg-m3-card px-3 text-xs font-semibold text-m3-text placeholder:text-m3-input transition-colors focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="button"
            onClick={addFromDraft}
            disabled={inputDisabled}
            className="min-h-10 cursor-pointer rounded-md border border-m3-border px-3 text-xs font-semibold text-m3-text transition-colors hover:bg-m3-hover disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
          >
            {t("agenda.add")}
          </button>
        </div>

        {open && !inputDisabled && filtered.length > 0 && (
          <div className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-lg border border-m3-border bg-m3-card p-1.5 shadow-lg">
            {filtered.map((suggestion, index) => (
              <button
                key={suggestion.key}
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault();
                  addAssignee(suggestion.value);
                }}
                onMouseEnter={() => setHighlight(index)}
                className={`flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors ${
                  index === highlight ? "bg-m3-hover" : "hover:bg-m3-hover/60"
                }`}
              >
                {avatar(suggestion, "h-6 w-6 text-[10px]")}
                <span className="min-w-0 flex-1 truncate text-xs font-semibold text-m3-text">
                  {suggestion.name}
                </span>
                <span
                  className={`shrink-0 text-label ${
                    suggestion.member &&
                    suggestion.value.type === "member" &&
                    unavailable.has(suggestion.value.memberId)
                      ? "text-m3-danger"
                      : ""
                  }`}
                >
                  {suggestion.member &&
                  suggestion.value.type === "member" &&
                  unavailable.has(suggestion.value.memberId)
                    ? t("agenda.unavailableBadge")
                    : suggestion.member
                      ? t("agenda.memberBadge")
                      : (externalBadgeLabel ?? t("agenda.otherEvents"))}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
