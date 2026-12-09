/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Button, Spinner } from "@hosanna/ui";
import { ExternalLink, X } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCatalogService } from "../../host/catalog";
import { useLogosHost, useLogosI18n } from "../../host";
import { hasCapability, planningAppId } from "../../host/capabilities";
import { useProposalActions } from "../actions";
import type { ServiceProposal } from "../store";
import { computeServiceProposalDiff } from "../serviceDiff";
import { ServiceProposalCounts, ServiceProposalDiffList } from "./ServiceProposalDiffList";

type Props = {
  proposal: ServiceProposal;
  onClose: () => void;
};

/**
 * Full review of a service proposal from anywhere in the app. Compares the
 * AI plan against the service as it is right now and shows each item's
 * additions, changes and removals before the user accepts.
 */
export const AiServiceProposalReview: React.FC<Props> = ({ proposal, onClose }) => {
  const { t } = useLogosI18n();
  const host = useLogosHost();
  const { data: service, isLoading } = useCatalogService(proposal.entityId);
  const { applyService, decline, openInEditor } = useProposalActions();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUnchanged, setShowUnchanged] = useState(true);

  const openEditorLabel = hasCapability(host.profile, "editor.services")
    ? t("ai.chat.proposals.openEditor")
    : t("ai.chat.proposals.openInMusic", { app: planningAppId(host.profile) });

  const diff = useMemo(
    () =>
      computeServiceProposalDiff({
        current: service?.elements ?? [],
        proposed: proposal.elements,
        currentName: service?.name,
        proposedName: proposal.name,
        currentNotes: service?.notes,
        proposedNotes: proposal.notes,
      }),
    [service, proposal],
  );

  useEffect(() => {
    dialogRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const title = proposal.name || service?.name || t("ai.chat.proposals.untitled");

  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      const ok = await applyService(proposal);
      if (ok) onClose();
      else setError(t("ai.chat.proposals.applyFailed"));
    } finally {
      setBusy(false);
    }
  };

  const declineAndClose = () => {
    decline(proposal);
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-70 flex items-center justify-center bg-m3-bg/75 p-3 backdrop-blur-sm sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("ai.chat.proposals.reviewTitle", { title })}
        tabIndex={-1}
        className="flex h-[min(88vh,820px)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-m3-border bg-m3-card shadow-lg outline-none"
      >
        <div className="flex shrink-0 items-start gap-3 border-b border-m3-border px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="m-0 truncate text-sm font-semibold text-m3-text">
              {t("ai.chat.proposals.reviewTitle", { title })}
            </h2>
            <p className="m-0 mt-0.5 text-[11px] text-m3-secondary">
              {t("ai.chat.proposals.serviceReviewHint")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("ai.chat.close")}
            className="shrink-0 rounded-md p-2 text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {isLoading ? (
          <div className="flex flex-1 items-center justify-center">
            <Spinner size="md" label={t("ai.chat.proposals.loadingService")} />
          </div>
        ) : !service ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-m3-secondary">
            {t("ai.chat.proposals.serviceGone")}
            <Button variant="outline" size="sm" onClick={declineAndClose}>
              {t("ai.chat.decline")}
            </Button>
          </div>
        ) : (
          <>
            <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-m3-border/70 px-4 py-2.5">
                <ServiceProposalCounts diff={diff} />
              </div>

              {diff.nameChanged && (
                <div className="border-b border-m3-border/60 bg-m3-warning/5 px-4 py-2">
                  <p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-m3-secondary">
                    {t("ai.chat.proposals.serviceNameTitle")}
                  </p>
                  <p className="m-0 mt-1 text-[11px] text-m3-danger line-through">
                    {diff.nameChanged.before || t("ai.chat.proposals.serviceEmptyValue")}
                  </p>
                  <p className="m-0 mt-0.5 text-[11px] font-medium text-m3-success">
                    {diff.nameChanged.after || t("ai.chat.proposals.serviceEmptyValue")}
                  </p>
                </div>
              )}

              {diff.notesChanged && (
                <div className="border-b border-m3-border/60 bg-m3-warning/5 px-4 py-2">
                  <p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-m3-secondary">
                    {t("ai.chat.proposals.serviceNotesTitle")}
                  </p>
                  <p className="m-0 mt-1 whitespace-pre-wrap text-[11px] leading-5 text-m3-danger line-through">
                    {diff.notesChanged.before || t("ai.chat.proposals.serviceEmptyValue")}
                  </p>
                  <p className="m-0 mt-0.5 whitespace-pre-wrap text-[11px] leading-5 text-m3-success">
                    {diff.notesChanged.after || t("ai.chat.proposals.serviceEmptyValue")}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 px-4 py-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-m3-secondary">
                  {t("ai.chat.proposals.servicePanelItems")}
                </span>
                {diff.counts.unchanged > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowUnchanged((value) => !value)}
                    className="text-[10.5px] font-medium text-m3-primary hover:underline"
                  >
                    {showUnchanged
                      ? t("ai.chat.proposals.serviceHideUnchanged")
                      : t("ai.chat.proposals.serviceShowUnchanged")}
                  </button>
                )}
              </div>

              <ServiceProposalDiffList
                diff={diff}
                songTitleForId={(id) =>
                  [...(service.elements ?? []), ...proposal.elements].find(
                    (element) => element.songId === id,
                  )?.title
                }
                showUnchanged={showUnchanged}
              />
            </div>

            {error ? (
              <p className="m-0 border-t border-m3-danger/20 bg-m3-danger/5 px-4 py-1.5 text-[11px] text-m3-danger">
                {error}
              </p>
            ) : null}

            <div className="flex shrink-0 items-center gap-1.5 border-t border-m3-border bg-m3-sidebar/40 px-3 py-2">
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-sm px-1.5 py-1 text-[11px] text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
                onClick={() => {
                  onClose();
                  openInEditor(proposal);
                }}
                title={openEditorLabel}
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                {openEditorLabel}
              </button>
              <span className="flex-1" />
              <Button
                variant="outline"
                size="sm"
                icon={<X className="h-3.5 w-3.5" />}
                disabled={busy}
                onClick={declineAndClose}
              >
                {t("ai.chat.decline")}
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || !host.canUpdateService}
                onClick={() => void accept()}
              >
                {t("ai.chat.proposals.servicePanelAccept")}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
};
