/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * In-chat service proposal card — Accept/Decline works on any host via catalog API.
 * Opening Planning/Music is optional.
 */

import { Button } from "@hosanna/ui";
import { CalendarDays, Check, ChevronRight, CircleSlash, ExternalLink, X } from "lucide-react";
import React, { memo, useMemo, useState } from "react";
import { useLogosHost, useLogosI18n } from "../../host";
import { useCatalogService } from "../../host/catalog";
import { hasCapability, planningAppId } from "../../host/capabilities";
import { useProposalActions } from "../actions";
import { computeServiceProposalDiff } from "../serviceDiff";
import { useServiceProposal, useServiceProposalStatus, type ServiceProposal } from "../store";
import { useOpenEditorKey } from "../hooks/useOpenEditorKey";
import type { LogosServiceElement } from "../../host/types";
import { AiServiceProposalReview } from "./ServiceReview";
import { ServiceProposalCounts, ServiceProposalDiffList } from "./ServiceProposalDiffList";

export type AiServiceProposalPayload = {
  id: string;
  elements: LogosServiceElement[];
  name?: string;
  notes?: string;
};

export const AiServiceProposalCard: React.FC<{ proposal: AiServiceProposalPayload }> = memo(
  function AiServiceProposalCard({ proposal }) {
    const { t, tc } = useLogosI18n();
    const host = useLogosHost();
    const canUpdate = host.canUpdateService;
    const hasLocalEditor = hasCapability(host.profile, "editor.services");
    const status = useServiceProposalStatus(proposal.id, proposal.elements);
    const stored = useServiceProposal(proposal.id);
    const openKey = useOpenEditorKey();
    const {
      data: service,
      isLoading,
      notFound,
    } = useCatalogService(status === "pending" ? proposal.id : null);
    const { applyService, decline, openInEditor } = useProposalActions();
    const [busy, setBusy] = useState(false);
    const [applyError, setApplyError] = useState<string | null>(null);
    const [review, setReview] = useState<ServiceProposal | null>(null);

    const inEditor = openKey === `service:${proposal.id}`;
    const title = proposal.name || service?.name || t("ai.chat.proposals.untitled");
    const live: ServiceProposal | null =
      stored && JSON.stringify(stored.elements) === JSON.stringify(proposal.elements)
        ? stored
        : null;
    const openLabel = hasLocalEditor
      ? t("ai.chat.proposals.openEditor")
      : t("ai.chat.proposals.openInMusic", { app: planningAppId(host.profile) });

    const summary = useMemo(() => {
      const count = proposal.elements.length;
      const songs = proposal.elements.filter((el) => el.type === "song").length;
      return { count, songs };
    }, [proposal.elements]);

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
      [service, proposal.elements, proposal.name, proposal.notes],
    );

    const accept = async () => {
      if (!live) return;
      setBusy(true);
      setApplyError(null);
      try {
        const ok = await applyService(live);
        if (!ok) setApplyError(t("ai.chat.proposals.applyFailed"));
      } finally {
        setBusy(false);
      }
    };

    const statusLine =
      status === "accepted"
        ? {
            icon: Check,
            text: t("ai.chat.proposals.statusApplied"),
            tone: "text-m3-success",
          }
        : status === "declined"
          ? {
              icon: X,
              text: t("ai.chat.proposals.statusDeclined"),
              tone: "text-m3-secondary",
            }
          : {
              icon: CircleSlash,
              text: t("ai.chat.proposals.statusStale"),
              tone: "text-m3-secondary",
            };

    return (
      <div className="logos-msg-in mt-1.5 overflow-hidden rounded-lg border border-m3-primary/30 bg-m3-card">
        <div className="flex items-center gap-2 border-b border-m3-border/70 px-2.5 py-1.5">
          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-m3-primary" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate text-xs font-semibold text-m3-text">{title}</p>
            <p className="m-0 truncate text-[10.5px] text-m3-secondary">
              {tc("ai.chat.proposals.serviceElements", summary.count)}
              {summary.songs > 0 ? ` · ${tc("ai.chat.proposals.serviceSongs", summary.songs)}` : ""}
            </p>
          </div>
          {status !== "pending" && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-medium ${statusLine.tone}`}
            >
              <statusLine.icon className="h-3.5 w-3.5" aria-hidden="true" />
              {statusLine.text}
            </span>
          )}
        </div>

        {status === "pending" && (
          <>
            {inEditor ? (
              <p className="m-0 px-3 py-2 text-[11.5px] text-m3-secondary">
                {t("ai.chat.proposals.inEditorNoteService")}
              </p>
            ) : isLoading ? (
              <p className="m-0 px-3 py-2 text-[11.5px] text-m3-secondary">
                {t("ai.chat.proposals.loadingService")}
              </p>
            ) : notFound || !service ? (
              <p className="m-0 px-3 py-2 text-[11.5px] text-m3-secondary">
                {t("ai.chat.proposals.serviceGone")}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-m3-border/60 px-3 py-1.5">
                  <ServiceProposalCounts diff={diff} />
                  {live && (
                    <button
                      type="button"
                      onClick={() => setReview(live)}
                      className="inline-flex items-center gap-1 rounded-sm px-1.5 py-1 text-[10.5px] font-medium text-m3-primary hover:bg-m3-primary/10"
                    >
                      {t("ai.chat.proposals.serviceCardReview")}
                      <ChevronRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <div className="custom-scrollbar max-h-56 overflow-y-auto overscroll-contain">
                  <ServiceProposalDiffList
                    diff={diff}
                    songTitleForId={(id) =>
                      [...(service.elements ?? []), ...proposal.elements].find(
                        (element) => element.songId === id,
                      )?.title
                    }
                    showUnchanged={false}
                  />
                </div>
              </>
            )}

            {applyError ? (
              <p className="m-0 px-3 pb-1 text-[11px] text-m3-danger">{applyError}</p>
            ) : null}

            <div className="flex items-center gap-1.5 border-t border-m3-border/70 bg-m3-sidebar/40 px-2 py-1.5">
              {live && !inEditor && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-sm px-1.5 py-1 text-[11px] text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
                  onClick={() => openInEditor(live)}
                  title={openLabel}
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  {openLabel}
                </button>
              )}
              <span className="flex-1" />
              {live && (
                <Button
                  variant="outline"
                  size="sm"
                  icon={<X className="h-3.5 w-3.5" />}
                  disabled={busy}
                  onClick={() => decline(live)}
                >
                  {t("ai.chat.decline")}
                </Button>
              )}
              {live && !inEditor && canUpdate && (
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Check className="h-3.5 w-3.5" />}
                  disabled={busy || !service}
                  onClick={() => void accept()}
                >
                  {t("ai.chat.accept")}
                </Button>
              )}
            </div>
          </>
        )}

        {review && <AiServiceProposalReview proposal={review} onClose={() => setReview(null)} />}
      </div>
    );
  },
);
