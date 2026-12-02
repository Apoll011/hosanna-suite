// SPDX-License-Identifier: AGPL-3.0-only
import { MessageSquare } from "lucide-react";
import React from "react";
import {
  ServiceTextItemModal,
  type ServiceTextItemModalConfig,
  type ServiceTextItemModalProps,
} from "./ServiceTextItemModal";

export type MessageModalProps = ServiceTextItemModalProps;

const MESSAGE_CONFIG: ServiceTextItemModalConfig = {
  modalTitleKey: "serviceModals.message.modalTitle",
  defaultTitleKey: "serviceModals.message.modalTitle",
  badgeBackgroundColor: "#FEF3C7",
  badgeAccentColor: "#D97706",
  badgeIcon: <MessageSquare className="w-5 h-5" />,
  badgeTitleKey: "serviceModals.message.badgeTitle",
  badgeDescKey: "serviceModals.message.badgeDesc",
  titleLabelKey: "serviceModals.message.titleLabel",
  titlePlaceholderKey: "serviceModals.message.titlePlaceholder",
  contentLabelKey: "serviceModals.message.summaryLabel",
  contentPlaceholderKey: "serviceModals.message.summaryPlaceholder",
  contentRows: 4,
  notesLabelKey: "serviceModals.message.notesLabel",
  notesPlaceholderKey: "serviceModals.message.notesPlaceholder",
  notesShowDetailsHint: true,
  inputFocusRingClass: "focus:ring-amber-500",
  durationAccentRingClass: "focus:ring-amber-500/40",
  durationBadgeClass:
    "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200/50 dark:border-amber-800/50",
  durationPresets: [
    { label: "30:00", sec: 1800 },
    { label: "40:00", sec: 2400 },
    { label: "45:00", sec: 2700 },
    { label: "60:00", sec: 3600 },
  ],
};

export const MessageModal: React.FC<MessageModalProps> = (props) => (
  <ServiceTextItemModal {...props} config={MESSAGE_CONFIG} />
);
