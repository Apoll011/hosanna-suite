/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { getEligibleResponsibilityMemberIds } from "@/src/lib/responsibilityEligibility";
import { COLOR_MAP, ICON_MAP } from "@hosanna/calendar";
import { Button, useFocusTrap, usePresence } from "@hosanna/ui";
import type { Assignee, ResponsibilityCategory } from "@hosanna/workspace-data/types";
import { AlertTriangle, CheckCircle2, Plus, UserPlus, X } from "lucide-react";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { AssigneeTagInput } from "../agenda/AssigneeTagInput";

interface ResponsibilityDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  categories: ResponsibilityCategory[];
  existingCategoryIds: string[];
  manualSuggestions?: Assignee[];
  unavailableMemberIds?: string[];
  exclusiveConflictLabels?: (definitionId: string, memberIds: string[]) => string[];
  onSubmit: (definitionId: string, assignees: Assignee[]) => Promise<void>;
}

const StepBadge: React.FC<{ step: number; label: string }> = ({ step, label }) => (
  <div className="flex items-center gap-2">
    <span
      aria-hidden="true"
      className="flex h-5 w-5 items-center justify-center rounded-full bg-m3-primary/10 text-[10px] font-semibold tabular-nums text-m3-primary"
    >
      {step}
    </span>
    <h3 className="text-label">{label}</h3>
  </div>
);

export const ResponsibilityDrawer: React.FC<ResponsibilityDrawerProps> = ({
  isOpen,
  onClose,
  categories,
  existingCategoryIds,
  manualSuggestions,
  unavailableMemberIds,
  exclusiveConflictLabels,
  onSubmit,
}) => {
  const { t, tc } = useI18n();
  const { organization, teams } = useAuth();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const mounted = usePresence(isOpen, 220);

  const available = useMemo(
    () =>
      categories.filter(
        (category) => !category.archivedAt && !existingCategoryIds.includes(category.id),
      ),
    [categories, existingCategoryIds],
  );
  const [preferredCategoryId, setPreferredCategoryId] = useState(available[0]?.id ?? "");
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [prevOpen, setPrevOpen] = useState(isOpen);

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

  const unavailable = useMemo(() => new Set(unavailableMemberIds ?? []), [unavailableMemberIds]);

  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setPreferredCategoryId(available[0]?.id ?? "");
      setAssignees([]);
      setSubmitting(false);
    }
  }

  if (!mounted) return null;

  const categoryId = available.some((category) => category.id === preferredCategoryId)
    ? preferredCategoryId
    : (available[0]?.id ?? "");
  const selectedCategory = available.find((category) => category.id === categoryId);
  const eligibleMemberIds = selectedCategory
    ? getEligibleResponsibilityMemberIds(selectedCategory, organization, teams)
    : [];
  const SelectedIcon = ICON_MAP[selectedCategory?.icon ?? "custom"];
  const selectedColors = COLOR_MAP[selectedCategory?.color ?? "slate"];
  const unavailableSelectedNames = assignees
    .filter(
      (assignee): assignee is Extract<Assignee, { type: "member" }> =>
        assignee.type === "member" && unavailable.has(assignee.memberId),
    )
    .map(
      (assignee) =>
        organization?.members?.find((member) => member.id === assignee.memberId)?.user.name ??
        assignee.memberId,
    );
  const exclusiveLabels =
    exclusiveConflictLabels?.(
      categoryId,
      assignees.flatMap((assignee) => (assignee.type === "member" ? [assignee.memberId] : [])),
    ) ?? [];

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!categoryId || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(categoryId, assignees);
      setAssignees([]);
      onClose();
    } catch {
      return;
    } finally {
      setSubmitting(false);
    }
  };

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
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-label">
              <UserPlus className="h-3.5 w-3.5 shrink-0 text-m3-primary" aria-hidden="true" />
              <span className="truncate">{t("agenda.responsibilities")}</span>
            </p>
            <h2 id={titleId} className="mt-1 text-title text-m3-text">
              {t("agenda.addResponsibility")}
            </h2>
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

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
            {available.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-m3-border bg-m3-sidebar/50 px-5 py-10 text-center">
                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-m3-success/10 text-m3-success"
                >
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <p className="text-sm font-semibold text-m3-text">
                  {t("agenda.allResponsibilitiesAdded")}
                </p>
                <p className="max-w-64 text-caption">{t("agenda.createCategoriesInSettings")}</p>
              </div>
            ) : (
              <>
                <section>
                  <StepBadge step={1} label={t("agenda.category")} />
                  <p className="mt-1.5 text-caption">{t("agenda.categoryHint")}</p>
                  <div
                    role="radiogroup"
                    aria-label={t("agenda.category")}
                    className="mt-3 grid grid-cols-2 gap-2"
                  >
                    {available.map((category) => {
                      const selected = category.id === categoryId;
                      const Icon = ICON_MAP[category.icon ?? "custom"];
                      const colors = COLOR_MAP[category.color ?? "slate"];
                      return (
                        <button
                          key={category.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setPreferredCategoryId(category.id)}
                          className={`relative flex min-h-16 cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary ${
                            selected
                              ? "border-m3-primary/60 bg-m3-primary/[0.06]"
                              : "border-m3-border hover:border-m3-primary/35 hover:bg-m3-hover/50"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${colors.bg} ${colors.text}`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1 text-xs font-semibold leading-snug text-m3-text">
                            {category.label}
                          </span>
                          {selected && (
                            <CheckCircle2
                              className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-m3-primary"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="mt-6 border-t border-m3-border/60 pt-5">
                  <StepBadge step={2} label={t("agenda.assignTo")} />
                  <p className="mt-1.5 text-caption">
                    {assignees.length > 0
                      ? tc("agenda.selectedAssignees", assignees.length)
                      : t("agenda.assignOptional")}
                  </p>
                  <div className="mt-3">
                    <AssigneeTagInput
                      assignees={assignees}
                      onChange={setAssignees}
                      manualSuggestions={manualSuggestions}
                      eligibleMemberIds={eligibleMemberIds}
                      unavailableMemberIds={unavailableMemberIds}
                    />
                    {exclusiveLabels.length > 0 ? (
                      <p
                        role="status"
                        className="mt-2 flex items-start gap-1.5 rounded-md border border-m3-warning/25 bg-m3-warning/[0.06] px-2.5 py-2 text-caption text-m3-warning"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {t("agenda.exclusiveConflict", {
                            responsibilities: exclusiveLabels.join(", "),
                          })}
                        </span>
                      </p>
                    ) : null}
                    {unavailableSelectedNames.length > 0 ? (
                      <p
                        role="status"
                        className="mt-2 flex items-start gap-1.5 rounded-md border border-m3-danger/25 bg-m3-danger/[0.06] px-2.5 py-2 text-caption text-m3-danger"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {t("agenda.unavailableWarning", {
                            names: unavailableSelectedNames.join(", "),
                          })}
                        </span>
                      </p>
                    ) : null}
                  </div>
                </section>
              </>
            )}
          </div>

          <footer className="border-t border-m3-border bg-m3-sidebar/40 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex min-w-0 items-center gap-1.5 text-caption">
                {selectedCategory ? (
                  <>
                    <SelectedIcon
                      className={`h-3.5 w-3.5 shrink-0 ${selectedColors.text}`}
                      aria-hidden="true"
                    />
                    <span className="truncate font-semibold text-m3-text">
                      {selectedCategory.label}
                    </span>
                    {assignees.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0 tabular-nums">
                          {tc("agenda.selectedAssignees", assignees.length)}
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <span>{t("agenda.allResponsibilitiesAdded")}</span>
                )}
              </p>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                <Button variant="ghost" size="md" type="button" onClick={onClose}>
                  {t("common.cancel")}
                </Button>
                {available.length > 0 && (
                  <Button
                    variant="primary"
                    size="md"
                    type="submit"
                    disabled={!categoryId}
                    isLoading={submitting}
                    icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                  >
                    {t("agenda.add")}
                  </Button>
                )}
              </div>
            </div>
          </footer>
        </form>
      </div>
    </div>
  );
};
