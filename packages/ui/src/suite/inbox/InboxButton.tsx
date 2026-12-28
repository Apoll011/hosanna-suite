// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { Bell } from "lucide-react";
import React, { useEffect, useId, useRef, useState } from "react";
import { useFocusTrap } from "../../hooks/useFocusTrap";
import { usePresence } from "../../hooks/usePresence";
import { sharedUiT, type Language } from "../../utils/i18n";
import { InboxPanel, inboxBadgeLabel } from "./InboxPanel";
import type { InboxFetchClient, InboxNotification } from "./types";
import { useInbox } from "./useInbox";

export interface InboxButtonProps {
  client: InboxFetchClient;
  language?: Language;
  onNavigate?: (notif: InboxNotification) => void;
  renderItem?: (notif: InboxNotification) => React.ReactNode;
  pollInterval?: number;
  pageSize?: number;
  organizationId?: string;
  className?: string;
}

export const InboxButton: React.FC<InboxButtonProps> = ({
  client,
  language,
  onNavigate,
  renderItem,
  pollInterval = 30000,
  pageSize = 20,
  organizationId,
  className = "",
}) => {
  const t = sharedUiT(language);
  const [isOpen, setIsOpen] = useState(false);
  const panelMounted = usePresence(isOpen);
  const panelId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(isOpen, panelRef);

  const inbox = useInbox(client, { pollInterval, pageSize, organizationId });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !isOpen) return;
      setIsOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div className={`relative inline-block ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative p-2 text-m3-secondary hover:text-m3-text hover:bg-m3-hover rounded-xl transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
        title={t("suite.inbox.buttonTitle")}
        aria-label={t("suite.inbox.buttonTitle")}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={panelId}
      >
        <Bell className="w-5 h-5" />
        {inbox.unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-4.5 h-4.5 px-1 bg-m3-danger text-m3-on-danger text-[10px] font-semibold rounded-full flex items-center justify-center shadow-sm tabular-nums">
            {inboxBadgeLabel(inbox.unreadCount)}
          </span>
        )}
      </button>

      {panelMounted && (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label={t("suite.inbox.title")}
          tabIndex={-1}
          className={`absolute right-0 top-12 z-50 [--hosanna-origin:top_right] ${isOpen ? "hosanna-surface-enter" : "hosanna-surface-exit"}`}
          aria-hidden={!isOpen}
          inert={!isOpen}
        >
          <InboxPanel
            inbox={inbox}
            language={language}
            onNavigate={onNavigate}
            renderItem={renderItem}
            onClose={() => setIsOpen(false)}
          />
        </div>
      )}
    </div>
  );
};
