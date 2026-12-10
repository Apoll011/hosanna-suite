/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { COLOR_MAP, ICON_MAP } from "@hosanna/calendar";
import {
  Badge,
  Button,
  SpringDropdown,
  getAvatarGradient,
  getInitials,
  useFocusTrap,
  usePresence,
} from "@hosanna/ui";
import type { SpringDropdownOption } from "@hosanna/ui";
import type {
  Responsibility,
  ResponsibilityCategory,
  ResponsibilityStatus,
} from "@hosanna/workspace-data/types";
import { CheckCircle2, Clock, UserPlus, X, XCircle } from "lucide-react";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";

interface ResponsibilityStatusDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  responsibility: Responsibility;
  category: ResponsibilityCategory | undefined;
  canUpdate: boolean;
  onStatusChange?: (status: ResponsibilityStatus) => Promise<void> | void;
  onEditAssignees?: () => void;
}

const STATUS_BADGE_VARIANT: Record<ResponsibilityStatus, "success" | "danger" | "warning"> = {
  accepted: "success",
  declined: "danger",
  pending: "warning",
};

const STATUS_ICON: Record<ResponsibilityStatus, React.ElementType> = {
  accepted: CheckCircle2,
  declined: XCircle,
  pending: Clock,
};

interface PersonRow {
  key: string;
  name: string;
  avatarUrl?: string;
  member: boolean;
  status: ResponsibilityStatus;
}

export const ResponsibilityStatusDrawer: React.FC<ResponsibilityStatusDrawerProps> = ({
  isOpen,
  onClose,
  responsibility,
  category,
  canUpdate,
  onStatusChange,
  onEditAssignees,
}) => {
  const { t } = useI18n();
  const { organization } = useAuth();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const mounted = usePresence(isOpen, 220);
  const [updatingStatus, setUpdatingStatus] = useState<ResponsibilityStatus | null>(null);

  useFocusTrap(isOpen && mounted, panelRef, { focusPanel: true });

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onCloseRef.current();
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const memberById = useMemo(
    () => new Map((organization?.members ?? []).map((member) => [member.id, member])),
    [organization?.members],
  );

  const people = useMemo<PersonRow[]>(
    () =>
      responsibility.assignees.map((assignee, index) => {
        if (assignee.type === "external") {
          return {
            key: `external:${assignee.name}:${index}`,
            name: assignee.name,
            member: false,
            status: "pending",
          };
        }
        const member = memberById.get(assignee.memberId);
        return {
          key: `member:${assignee.memberId}`,
          name: member?.user.name ?? assignee.memberId,
          avatarUrl: member?.user.image ?? undefined,
          member: true,
          status: assignee.responseStatus ?? "pending",
        };
      }),
    [responsibility.assignees, memberById],
  );

  const hasMemberResponses = responsibility.assignees.some(
    (assignee) => assignee.type === "member" && assignee.responseStatus !== undefined,
  );
  const showStatusSelector = canUpdate && Boolean(onStatusChange) && !hasMemberResponses;

  if (!mounted) return null;

  const Icon = ICON_MAP[category?.icon ?? "custom"];
  const colors = COLOR_MAP[category?.color ?? "slate"];

  return (
    <div className="fixed inset-0 z-50 overscroll-contain">
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`absolute inset-0 bg-m3-bg/55 ${
          isOpen ? "planning-drawer-scrim-in" : "planning-drawer-scrim-out"
        }`}
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-m3-border bg-m3-card shadow-[var(--shadow-lg)] outline-none ${
          isOpen ? "planning-drawer-in" : "planning-drawer-out"
        }`}
      >
        <header className="flex items-start justify-between gap-3 border-b border-m3-border px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${colors.bg} ${colors.text}`}
            >
              <Icon className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <p className="text-label">{t("agenda.assignmentDetails")}</p>
              <h2 id={titleId} className="mt-0.5 truncate text-title text-m3-text">
                {category?.label ?? t("agenda.responsibility")}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            title={t("common.close")}
            className="-m-1 shrink-0 cursor-pointer rounded-md p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          <section>
            <h3 className="text-label">{t("agenda.assignedPeople")}</h3>
            {people.length === 0 ? (
              <p className="mt-3 text-sm text-m3-secondary">{t("agenda.noPeopleAssigned")}</p>
            ) : (
              <ul className="mt-2 divide-y divide-m3-border/60">
                {people.map((person) => {
                  const StatusIcon = STATUS_ICON[person.status];
                  return (
                    <li
                      key={person.key}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          aria-hidden="true"
                          className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-linear-to-tr text-xs font-extrabold text-white ${getAvatarGradient(person.name)}`}
                        >
                          {person.avatarUrl ? (
                            <img
                              src={person.avatarUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            getInitials(person.name)
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-m3-text">
                            {person.name}
                          </p>
                          {!person.member && (
                            <p className="text-caption">{t("agenda.externalAssignee")}</p>
                          )}
                        </div>
                      </div>
                      <Badge
                        variant={STATUS_BADGE_VARIANT[person.status]}
                        className="shrink-0 gap-1"
                      >
                        <StatusIcon className="h-3 w-3" aria-hidden="true" />
                        {t(`agenda.status.${person.status}`)}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {showStatusSelector && onStatusChange && (
            <section className="mt-6 border-t border-m3-border pt-5">
              <p className="text-label">{t("agenda.updateAssignmentStatus")}</p>
              <div className="mt-2">
                <SpringDropdown<ResponsibilityStatus>
                  mode="single"
                  ariaLabel={t("agenda.updateAssignmentStatus")}
                  options={
                    (["pending", "accepted", "declined"] as const).map((status) => ({
                      id: status,
                      label: t(`agenda.status.${status}`),
                    })) satisfies SpringDropdownOption<ResponsibilityStatus>[]
                  }
                  selected={responsibility.status}
                  onChange={(status) => {
                    setUpdatingStatus(status);
                    void Promise.resolve(onStatusChange(status)).finally(() =>
                      setUpdatingStatus(null),
                    );
                  }}
                  disabled={!canUpdate || updatingStatus !== null}
                />
              </div>
            </section>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-m3-border bg-m3-sidebar/40 px-5 py-4 sm:px-6">
          {canUpdate && onEditAssignees && (
            <Button
              variant="outline"
              size="md"
              onClick={onEditAssignees}
              icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
            >
              {t("agenda.editAssignments")}
            </Button>
          )}
          <Button variant="ghost" size="md" onClick={onClose}>
            {t("common.close")}
          </Button>
        </footer>
      </div>
    </div>
  );
};
