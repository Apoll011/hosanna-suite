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
  toneChipClass: "bg-amber-500/12 text-amber-700 dark:text-amber-400",
  icon: <MessageSquare className="h-5 w-5" />,
  badgeTitleKey: "serviceModals.message.badgeTitle",
  badgeDescKey: "serviceModals.message.badgeDesc",
  titleLabelKey: "serviceModals.message.titleLabel",
  titlePlaceholderKey: "serviceModals.message.titlePlaceholder",
  contentLabelKey: "serviceModals.message.summaryLabel",
  contentPlaceholderKey: "serviceModals.message.summaryPlaceholder",
  contentRows: 5,
  contentShowDetailsHint: true,
  notesLabelKey: "serviceModals.message.notesLabel",
  notesPlaceholderKey: "serviceModals.message.notesPlaceholder",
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
