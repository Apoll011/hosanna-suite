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
  toneChipClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  icon: <Megaphone className="h-5 w-5" />,
  badgeTitleKey: "serviceModals.announcement.badgeTitle",
  badgeDescKey: "serviceModals.announcement.badgeDesc",
  titleLabelKey: "serviceModals.announcement.titleLabel",
  titlePlaceholderKey: "serviceModals.announcement.titlePlaceholder",
  contentLabelKey: "serviceModals.announcement.listLabel",
  contentPlaceholderKey: "serviceModals.announcement.listPlaceholder",
  contentRows: 5,
  contentShowDetailsHint: false,
  notesLabelKey: "serviceModals.announcement.notesLabel",
  notesPlaceholderKey: "serviceModals.announcement.notesPlaceholder",
  durationPresets: [
    { label: "2:00", sec: 120 },
    { label: "3:00", sec: 180 },
    { label: "5:00", sec: 300 },
  ],
};

export const AnnouncementModal: React.FC<AnnouncementModalProps> = (props) => (
  <ServiceTextItemModal {...props} config={ANNOUNCEMENT_CONFIG} />
);
