// SPDX-License-Identifier: AGPL-3.0-only
import { Plus } from "lucide-react";
import React from "react";
import {
  ServiceTextItemModal,
  type ServiceTextItemModalConfig,
  type ServiceTextItemModalProps,
} from "./ServiceTextItemModal";

export type CustomModalProps = ServiceTextItemModalProps;

const CUSTOM_CONFIG: ServiceTextItemModalConfig = {
  modalTitleKey: "serviceModals.custom.modalTitle",
  badgeBackgroundColor: "#F1F5F9",
  badgeAccentColor: "#475569",
  badgeIcon: <Plus className="w-5 h-5" />,
  badgeTitleKey: "serviceModals.custom.badgeTitle",
  badgeDescKey: "serviceModals.custom.badgeDesc",
  titleLabelKey: "serviceModals.custom.titleLabel",
  titlePlaceholderKey: "serviceModals.custom.titlePlaceholder",
  contentLabelKey: "serviceModals.custom.contentLabel",
  contentPlaceholderKey: "serviceModals.custom.contentPlaceholder",
  contentRows: 3,
  notesLabelKey: "serviceModals.custom.notesLabel",
  notesPlaceholderKey: "serviceModals.custom.notesPlaceholder",
  notesShowDetailsHint: true,
  inputFocusRingClass: "focus:ring-slate-500",
  durationAccentRingClass: "focus:ring-slate-500/40",
  durationBadgeClass:
    "text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700",
  durationPresets: [
    { label: "2:00", sec: 120 },
    { label: "5:00", sec: 300 },
    { label: "10:00", sec: 600 },
  ],
};

export const CustomModal: React.FC<CustomModalProps> = (props) => (
  <ServiceTextItemModal {...props} config={CUSTOM_CONFIG} />
);
