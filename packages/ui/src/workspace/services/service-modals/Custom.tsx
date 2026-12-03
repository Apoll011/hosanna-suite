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
  toneChipClass: "bg-m3-hover text-m3-secondary",
  icon: <Plus className="h-5 w-5" />,
  badgeTitleKey: "serviceModals.custom.badgeTitle",
  badgeDescKey: "serviceModals.custom.badgeDesc",
  titleLabelKey: "serviceModals.custom.titleLabel",
  titlePlaceholderKey: "serviceModals.custom.titlePlaceholder",
  contentLabelKey: "serviceModals.custom.contentLabel",
  contentPlaceholderKey: "serviceModals.custom.contentPlaceholder",
  contentRows: 4,
  contentShowDetailsHint: true,
  notesLabelKey: "serviceModals.custom.notesLabel",
  notesPlaceholderKey: "serviceModals.custom.notesPlaceholder",
  durationPresets: [
    { label: "2:00", sec: 120 },
    { label: "5:00", sec: 300 },
    { label: "10:00", sec: 600 },
  ],
};

export const CustomModal: React.FC<CustomModalProps> = (props) => (
  <ServiceTextItemModal {...props} config={CUSTOM_CONFIG} />
);
