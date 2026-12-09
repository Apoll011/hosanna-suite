/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Button } from "@hosanna/ui";
import type { LogosServiceElement } from "../../host";
import { useLogosI18n } from "../../host";
import { Check, ChevronDown, ChevronUp, Sparkles, X } from "lucide-react";
import React, { useMemo, useState } from "react";
import type { ServiceProposal } from "../store";
import { computeServiceProposalDiff } from "../serviceDiff";
import { ServiceProposalCounts, ServiceProposalDiffList } from "./ServiceProposalDiffList";

export type AiServiceProposalPanelProps = {
  proposal: ServiceProposal;
  current: readonly LogosServiceElement[];
  currentNotes?: string | null;
  songTitleForId?: (id: string) => string | undefined;
  canAccept?: boolean;
  busy?: boolean;
  error?: string | null;
  onAccept: () => void;
  onDecline: () => void;
};

/**
 * Full, inline review of a staged service plan. Replaces the old thin accept
 * banner: the complete proposed plan is visible, with added, changed and
 * removed items called out at the service-item level.
 */
export const AiServiceProposalPanel: React.FC<AiServiceProposalPanelProps> = ({
  proposal,
  current,
  currentNotes,
  songTitleForId,
  canAccept = true,
  busy = false,
  error,
  onAccept,
  onDecline,
}) => {
  const { t } = useLogosI18n();
  const [expanded, setExpanded] = useState(true);
  const [showUnchanged, setShowUnchanged] = useState(true);

  const diff = useMemo(
    () =>
      computeServiceProposalDiff({
        current,
        proposed: proposal.elements,
        currentNotes,
        proposedNotes: proposal.notes,
      }),
    [current, proposal.elements, proposal.notes, currentNotes],
  );

  return (
    <section
      aria-label={t("ai.chat.proposals.servicePanelTitle")}
      className="shrink-0 border-b border-m3-primary/30 bg-m3-card"
    >
      <div className="flex flex-wrap items-center gap-2 border-l-4 border-m3-primary bg-m3-primary/5 px-3 py-2 sm:px-4">
        <Sparkles className="h-4 w-4 shrink-0 text-m3-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-m3-text">
              {t("ai.chat.proposals.servicePanelTitle")}
            </span>
            <ServiceProposalCounts diff={diff} />
          </div>
          <p className="m-0 mt-0.5 text-[10.5px] text-m3-secondary">
            {t("ai.chat.proposals.servicePanelHint")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            icon={<X className="h-3.5 w-3.5" />}
            disabled={busy}
            onClick={onDecline}
          >
            {t("ai.chat.decline")}
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<Check className="h-3.5 w-3.5" />}
            disabled={busy || !canAccept}
            onClick={onAccept}
          >
            {t("ai.chat.proposals.servicePanelAccept")}
          </Button>
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-label={
              expanded
                ? t("ai.chat.proposals.serviceHideDetails")
                : t("ai.chat.proposals.serviceShowDetails")
            }
            title={
              expanded
                ? t("ai.chat.proposals.serviceHideDetails")
                : t("ai.chat.proposals.serviceShowDetails")
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {error ? (
        <p className="m-0 border-t border-m3-danger/20 bg-m3-danger/5 px-3 py-1.5 text-[11px] text-m3-danger">
          {error}
        </p>
      ) : null}

      {expanded && (
        <div className="border-t border-m3-border/70">
          {diff.notesChanged ? (
            <div className="border-b border-m3-border/60 bg-m3-warning/5 px-3 py-2 sm:px-4">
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
          ) : null}

          <div className="flex items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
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

          <div className="custom-scrollbar max-h-[40vh] overflow-y-auto overscroll-contain">
            <ServiceProposalDiffList
              diff={diff}
              songTitleForId={songTitleForId}
              showUnchanged={showUnchanged}
            />
          </div>
        </div>
      )}
    </section>
  );
};
