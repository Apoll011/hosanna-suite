// SPDX-License-Identifier: AGPL-3.0-only
import { Megaphone } from "lucide-react";
import React from "react";
import {
  ServiceTextItemModal,
  type ServiceTextItemModalConfig,
  type ServiceTextItemModalProps,
} from "./ServiceTextItemModal";

export type AnnouncementModalProps = ServiceTextItemModalProps;

const ANNOUNCEMENT_CONFIG: ServiceTextItemModalConfig = {
  modalTitleKey: "serviceModals.announcement.modalTitle",
  defaultTitleKey: "serviceModals.announcement.modalTitle",
  badgeBackgroundColor: "#ECFDF5",
  badgeAccentColor: "#059669",
  badgeIcon: <Megaphone className="w-5 h-5" />,
  badgeTitleKey: "serviceModals.announcement.badgeTitle",
  badgeDescKey: "serviceModals.announcement.badgeDesc",
  titleLabelKey: "serviceModals.announcement.titleLabel",
  titlePlaceholderKey: "serviceModals.announcement.titlePlaceholder",
  contentLabelKey: "serviceModals.announcement.listLabel",
  contentPlaceholderKey: "serviceModals.announcement.listPlaceholder",
  contentRows: 4,
  notesLabelKey: "serviceModals.announcement.notesLabel",
  notesPlaceholderKey: "serviceModals.announcement.notesPlaceholder",
  notesShowDetailsHint: false,
  inputFocusRingClass: "focus:ring-emerald-500",
  durationAccentRingClass: "focus:ring-emerald-500/40",
  durationBadgeClass:
    "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/50 dark:border-emerald-800/50",
  durationPresets: [
    { label: "2:00", sec: 120 },
    { label: "3:00", sec: 180 },
    { label: "5:00", sec: 300 },
  ],
};

export const AnnouncementModal: React.FC<AnnouncementModalProps> = (props) => (
  <ServiceTextItemModal {...props} config={ANNOUNCEMENT_CONFIG} />
);
