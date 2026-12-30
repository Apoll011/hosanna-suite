// SPDX-License-Identifier: AGPL-3.0-only
import { AlertCircle, Cloud, CloudOff, RefreshCw } from "lucide-react";
import React from "react";
import { sharedUiT, type Language } from "../utils/i18n";

export type WorkspaceSyncStatus =
  "synced" | "syncing" | "offline" | "error" | "org_required" | "local_only" | string;

export interface SyncStatusBadgeProps {
  syncStatus: WorkspaceSyncStatus;
  lastSyncedAt?: Date | null;
  onSync: () => void | Promise<void>;
  onOrgRequired: () => void;
  className?: string;
  showText?: boolean;
  language?: Language;
}

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  syncStatus,
  lastSyncedAt = null,
  onSync,
  onOrgRequired,
  className = "",
  showText = false,
  language,
}) => {
  const t = sharedUiT(language);

  const getStatusConfig = () => {
    switch (syncStatus) {
      case "syncing":
        return {
          icon: <RefreshCw className="w-4 h-4 animate-spin text-m3-primary" />,
          label: t("misc.syncStatus.syncing"),
          tooltip: t("misc.syncStatus.syncingTooltip"),
          bgClass: "bg-m3-primary/10 text-m3-primary border-m3-primary/25",
        };
      case "offline":
        return {
          icon: <CloudOff className="w-4 h-4 text-m3-warning" />,
          label: t("misc.syncStatus.offline"),
          tooltip: t("misc.syncStatus.offlineTooltip"),
          bgClass: "bg-m3-warning/10 text-m3-warning border-m3-warning/25",
        };
      case "error":
        return {
          icon: <AlertCircle className="w-4 h-4 text-m3-danger" />,
          label: t("misc.syncStatus.error"),
          tooltip: t("misc.syncStatus.errorTooltip"),
          bgClass: "bg-m3-danger/10 text-m3-danger border-m3-danger/25",
        };
      case "org_required":
        return {
          icon: <AlertCircle className="w-4 h-4 text-m3-warning" />,
          label: t("misc.syncStatus.orgRequired"),
          tooltip: t("misc.syncStatus.orgRequiredTooltip"),
          bgClass: "bg-m3-warning/10 text-m3-warning border-m3-warning/25",
        };
      case "synced":
      default:
        return {
          icon: <Cloud className="w-4 h-4 text-m3-success" />,
          label: t("misc.syncStatus.synced"),
          tooltip: lastSyncedAt
            ? t("misc.syncStatus.syncedTooltip", {
                time: lastSyncedAt.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              })
            : t("misc.syncStatus.syncedTooltipNoTime"),
          bgClass: "bg-m3-success/10 text-m3-success border-m3-success/25",
        };
    }
  };

  const config = getStatusConfig();

  return (
    <button
      onClick={() => {
        if (syncStatus === "org_required") {
          onOrgRequired();
          return;
        }
        void onSync();
      }}
      title={config.tooltip}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl border transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95 text-xs font-medium ${config.bgClass} ${className}`}
    >
      {config.icon}
      {showText && <span>{config.label}</span>}
    </button>
  );
};
