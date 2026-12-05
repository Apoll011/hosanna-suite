// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { Bell, Building2, CheckCheck, CreditCard, Info, Shield, Users, X } from "lucide-react";
import React, { useState } from "react";
import { sharedUiT, type Language } from "../../utils/i18n";
import type { InboxNotification } from "./types";
import type { UseInboxReturn } from "./useInbox";

export function inboxBadgeLabel(unreadCount: number): string {
  return unreadCount > 9 ? "9+" : String(unreadCount);
}

export interface InboxPanelProps {
  inbox: UseInboxReturn;
  language?: Language;
  onNavigate?: (notif: InboxNotification) => void;
  renderItem?: (notif: InboxNotification) => React.ReactNode;
  onClose?: () => void;
}

function NotificationTypeIcon({ type }: { type: string }) {
  switch (type) {
    case "assignment_created":
    case "assignment_removed":
    case "team":
      return <Users className="w-4 h-4 text-m3-success" aria-hidden />;
    case "service_date_changed":
    case "service_location_changed":
    case "service_updated":
    case "organization":
      return <Building2 className="w-4 h-4 text-m3-primary" aria-hidden />;
    case "security":
      return <Shield className="w-4 h-4 text-m3-warning" aria-hidden />;
    case "billing":
      return <CreditCard className="w-4 h-4 text-m3-secondary" aria-hidden />;
    default:
      return <Info className="w-4 h-4 text-m3-secondary" />;
  }
}

function formatNotificationTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const InboxPanel: React.FC<InboxPanelProps> = ({
  inbox,
  language,
  onNavigate,
  renderItem,
  onClose,
}) => {
  const t = sharedUiT(language);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [selectedNotif, setSelectedNotif] = useState<InboxNotification | null>(null);

  const filteredNotifications = inbox.notifications.filter((n) => {
    if (filter === "unread") return !n.read;
    return true;
  });

  return (
    <div className="w-80 sm:w-96 bg-m3-card border border-m3-border rounded-xl shadow-lg overflow-hidden flex flex-col max-h-130">
      <div className="p-4 border-b border-m3-border/60 flex items-center justify-between bg-m3-sidebar/50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-m3-primary/10 text-m3-primary flex items-center justify-center font-bold">
            <Bell className="w-4 h-4" aria-hidden />
          </div>
          <div>
            <h3 className="text-sm font-bold text-m3-text">{t("suite.inbox.title")}</h3>
            <p className="text-[11px] text-m3-secondary">
              {t("suite.inbox.unreadCount", { count: inbox.unreadCount })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {inbox.unreadCount > 0 && (
            <button
              type="button"
              onClick={inbox.markAllRead}
              title={t("suite.inbox.markAllRead")}
              aria-label={t("suite.inbox.markAllRead")}
              className="p-1.5 text-xs text-m3-primary hover:bg-m3-primary/10 rounded-lg transition-colors flex items-center gap-1 font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
            >
              <CheckCheck className="w-3.5 h-3.5" aria-hidden />
              <span className="hidden sm:inline">{t("suite.inbox.readAll")}</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t("suite.inbox.close")}
              className="p-1.5 text-m3-secondary hover:text-m3-text rounded-lg hover:bg-m3-hover transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
          )}
        </div>
      </div>

      <div className="flex border-b border-m3-border/60 text-xs px-2 pt-2 bg-m3-sidebar/30">
        <button
          type="button"
          aria-pressed={filter === "all"}
          onClick={() => setFilter("all")}
          className={`relative px-3 py-1.5 font-bold rounded-t-lg transition-colors cursor-pointer ${
            filter === "all"
              ? "text-m3-primary bg-m3-card after:absolute after:bottom-0 after:left-3 after:right-3 after:h-0.5 after:rounded-full after:bg-m3-primary"
              : "text-m3-secondary hover:text-m3-text"
          }`}
        >
          {t("suite.inbox.all", { count: inbox.notifications.length })}
        </button>
        <button
          type="button"
          aria-pressed={filter === "unread"}
          onClick={() => setFilter("unread")}
          className={`relative px-3 py-1.5 font-bold rounded-t-lg transition-colors cursor-pointer ${
            filter === "unread"
              ? "text-m3-primary bg-m3-card after:absolute after:bottom-0 after:left-3 after:right-3 after:h-0.5 after:rounded-full after:bg-m3-primary"
              : "text-m3-secondary hover:text-m3-text"
          }`}
        >
          {t("suite.inbox.unread", { count: inbox.unreadCount })}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-m3-border/60 custom-scrollbar">
        {inbox.isLoading && inbox.notifications.length === 0 ? (
          <div className="p-8 text-center text-m3-secondary">
            <p className="text-xs font-semibold animate-pulse">{t("suite.inbox.loading")}</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="p-8 text-center text-m3-secondary">
            <p className="text-xs font-semibold">{t("suite.inbox.empty")}</p>
          </div>
        ) : (
          <>
            {filteredNotifications.map((notif) => {
              if (renderItem) return renderItem(notif);

              const bodyContent = notif.body || notif.message;

              return (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => {
                    inbox.markRead(notif.id);
                    if (onNavigate) onNavigate(notif);
                    setSelectedNotif(notif);
                  }}
                  className={`p-3 text-left w-full transition-colors cursor-pointer flex gap-3 items-start group focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-m3-primary ${
                    !notif.read ? "bg-m3-primary/5 hover:bg-m3-hover" : "hover:bg-m3-hover"
                  }`}
                >
                  <div className="p-2 rounded-xl bg-m3-card border border-m3-border/60 dark:border-m3-border/60 shadow-sm shrink-0 mt-0.5">
                    <NotificationTypeIcon type={notif.type} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="text-xs font-bold text-m3-text truncate">{notif.title}</span>
                      {!notif.read && (
                        <>
                          <span className="w-2 h-2 rounded-full bg-m3-primary shrink-0" />
                          <span className="sr-only">{t("suite.inbox.unreadItem")}</span>
                        </>
                      )}
                    </div>
                    {bodyContent && (
                      <p className="text-[11px] text-m3-secondary line-clamp-2 leading-relaxed">
                        {bodyContent}
                      </p>
                    )}
                    <span className="text-[10px] text-m3-secondary mt-1.5 block">
                      {formatNotificationTime(notif.createdAt)}
                    </span>
                  </div>
                </button>
              );
            })}
            {inbox.hasMore && (
              <div className="p-2 text-center">
                <button
                  onClick={inbox.loadMore}
                  className="text-xs font-semibold text-m3-primary hover:underline cursor-pointer"
                >
                  {t("suite.inbox.loadMore")}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {selectedNotif && (
        <div className="p-4 border-t border-m3-border bg-m3-sidebar">
          <div className="flex items-center justify-between mb-2">
            <span className="text-label text-m3-primary flex items-center gap-1">
              <NotificationTypeIcon type={selectedNotif.type} />
              {selectedNotif.type}
            </span>
            <button
              onClick={() => setSelectedNotif(null)}
              className="text-xs text-m3-secondary hover:text-m3-secondary cursor-pointer"
            >
              {t("suite.inbox.close")}
            </button>
          </div>
          <h4 className="text-xs font-bold text-m3-text mb-1">{selectedNotif.title}</h4>
          {(selectedNotif.body || selectedNotif.message) && (
            <p className="text-xs text-m3-secondary leading-relaxed">
              {selectedNotif.body || selectedNotif.message}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
