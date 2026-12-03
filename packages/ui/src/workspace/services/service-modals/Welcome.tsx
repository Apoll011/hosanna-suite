// SPDX-License-Identifier: AGPL-3.0-only
import { FileText } from "lucide-react";
import React from "react";
import {
  ServiceTextItemModal,
  type ServiceTextItemModalConfig,
  type ServiceTextItemModalProps,
} from "./ServiceTextItemModal";

export type WelcomeModalProps = ServiceTextItemModalProps;

const WELCOME_CONFIG: ServiceTextItemModalConfig = {
  modalTitleKey: "serviceModals.welcome.modalTitle",
  defaultTitleKey: "serviceModals.welcome.defaultTitle",
  toneChipClass: "bg-sky-500/12 text-sky-700 dark:text-sky-400",
  icon: <FileText className="h-5 w-5" />,
  badgeTitleKey: "serviceModals.welcome.badgeTitle",
  badgeDescKey: "serviceModals.welcome.badgeDesc",
  titleLabelKey: "serviceModals.welcome.titleLabel",
  titlePlaceholderKey: "serviceModals.welcome.titlePlaceholder",
  contentLabelKey: "serviceModals.welcome.contentLabel",
  contentPlaceholderKey: "serviceModals.welcome.contentPlaceholder",
  contentRows: 4,
  contentShowDetailsHint: true,
  notesLabelKey: "serviceModals.welcome.notesLabel",
  notesPlaceholderKey: "serviceModals.welcome.notesPlaceholder",
  durationPresets: [
    { label: "2:00", sec: 120 },
    { label: "5:00", sec: 300 },
    { label: "10:00", sec: 600 },
  ],
};

export const WelcomeModal: React.FC<WelcomeModalProps> = (props) => (
  <ServiceTextItemModal {...props} config={WELCOME_CONFIG} />
);
