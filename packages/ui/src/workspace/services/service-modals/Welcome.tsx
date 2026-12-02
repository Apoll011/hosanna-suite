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
  badgeBackgroundColor: "#EBF5FF",
  badgeAccentColor: "#1D4ED8",
  badgeIcon: <FileText className="w-5 h-5" />,
  badgeTitleKey: "serviceModals.welcome.badgeTitle",
  badgeDescKey: "serviceModals.welcome.badgeDesc",
  titleLabelKey: "serviceModals.welcome.titleLabel",
  titlePlaceholderKey: "serviceModals.welcome.titlePlaceholder",
  contentLabelKey: "serviceModals.welcome.contentLabel",
  contentPlaceholderKey: "serviceModals.welcome.contentPlaceholder",
  contentRows: 3,
  notesLabelKey: "serviceModals.welcome.notesLabel",
  notesPlaceholderKey: "serviceModals.welcome.notesPlaceholder",
  notesShowDetailsHint: true,
  inputFocusRingClass: "focus:ring-blue-500",
  durationAccentRingClass: "focus:ring-blue-500/40",
  durationBadgeClass:
    "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 border-blue-200/50 dark:border-blue-800/50",
  durationPresets: [
    { label: "2:00", sec: 120 },
    { label: "5:00", sec: 300 },
    { label: "10:00", sec: 600 },
  ],
};

export const WelcomeModal: React.FC<WelcomeModalProps> = (props) => (
  <ServiceTextItemModal {...props} config={WELCOME_CONFIG} />
);
