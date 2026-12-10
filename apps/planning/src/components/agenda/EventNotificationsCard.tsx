/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Button, Surface } from "@hosanna/ui";
import type { UseAgendaNotificationsReturn } from "@hosanna/workspace-data/react";
import { Bell, Send } from "lucide-react";
import React from "react";

interface EventNotificationsCardProps {
  notifications: UseAgendaNotificationsReturn;
}

export const EventNotificationsCard: React.FC<EventNotificationsCardProps> = ({
  notifications,
}) => {
  const { t, tc } = useI18n();

  if (!notifications.canNotify) return null;

  return (
    <Surface padding="md">
      <p className="flex items-center gap-1.5 text-label">
        <Bell className="h-3.5 w-3.5 text-m3-secondary" aria-hidden="true" />
        {t("agenda.notifications")}
      </p>

      <div className="mt-3 space-y-3">
        <div>
          <p className="text-xs font-semibold text-m3-text">{t("agenda.notify.assignSection")}</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-m3-secondary">
            {notifications.unnotifiedCount > 0
              ? tc("agenda.notify.pending", notifications.unnotifiedCount)
              : t("agenda.notify.allNotified")}
          </p>
          <Button
            variant="primary"
            size="sm"
            className="mt-2 w-full"
            disabled={notifications.unnotifiedCount === 0 || notifications.isNotifying}
            isLoading={notifications.isNotifying}
            onClick={() => void notifications.notifyAssignments()}
            icon={<Bell className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {t("agenda.notify.assignBtn")}
          </Button>
        </div>

        <div className="border-t border-m3-border/40 pt-3">
          <p className="text-xs font-semibold text-m3-text">{t("agenda.notify.updateSection")}</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-m3-secondary">
            {notifications.pendingDate && notifications.pendingLocation
              ? t("agenda.notify.bothHint")
              : notifications.pendingDate
                ? t("agenda.notify.datePending")
                : notifications.pendingLocation
                  ? t("agenda.notify.locationPending")
                  : t("agenda.notify.noPendingChanges")}
          </p>
          {(notifications.pendingDate || notifications.pendingLocation) && (
            <Button
              variant="primary"
              size="sm"
              className="mt-2 w-full"
              disabled={notifications.isNotifying}
              isLoading={notifications.isNotifying}
              onClick={() => void notifications.notifyUpdate()}
              icon={<Send className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {notifications.pendingDate && notifications.pendingLocation
                ? t("agenda.notify.bothBtn")
                : notifications.pendingDate
                  ? t("agenda.notify.dateBtn")
                  : t("agenda.notify.locationBtn")}
            </Button>
          )}
        </div>
      </div>
    </Surface>
  );
};
