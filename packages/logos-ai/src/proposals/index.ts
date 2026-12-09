/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export { useProposalActions } from "./actions";
export { DIFF_THEME_STYLE, useDiffLabels } from "./diff";
export {
  computeServiceProposalDiff,
  formatServiceDuration,
  type ServiceElementChangeStatus,
  type ServiceElementDiffItem,
  type ServiceElementField,
  type ServiceElementFieldChange,
  type ServiceProposalDiff,
  type ServiceProposalDiffInput,
} from "./serviceDiff";
export {
  extractDestructiveConfirmation,
  extractHostUiOffer,
  extractServiceProposal,
  extractSongProposal,
  type AiDestructiveConfirmation,
  type AiHostUiOffer,
} from "./parse";
export { maybeStageProposal } from "./stage";
export {
  aiProposals,
  useAiProposals,
  useServiceProposal,
  useServiceProposalStatus,
  useSongProposal,
  useSongProposalStatus,
  type AiProposal,
  type ProposalStatus,
  type ServiceProposal,
  type SongProposal,
} from "./store";
export { useOpenEditorKey } from "./hooks/useOpenEditorKey";
export { AiProposalCard } from "./components/Card";
export { AiServiceProposalCard } from "./components/ServiceCard";
export { AiServiceProposalPanel } from "./components/ServicePanel";
export { AiServiceProposalReview } from "./components/ServiceReview";
export {
  ServiceProposalCounts,
  ServiceProposalDiffList,
  type ServiceProposalDiffListProps,
} from "./components/ServiceProposalDiffList";
export { AiProposalTray } from "./components/Tray";
export { AiProposalReview } from "./components/Review";
export { AiDiffView } from "./components/DiffView";
