// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { InboxFetchClient, InboxListQuery, InboxNotification, UseInboxOptions } from "./types";

export function useInbox(client: InboxFetchClient, options: UseInboxOptions = {}) {
  const { pollInterval = 30_000, pageSize = 20, organizationId } = options;

  const [notifications, setNotifications] = useState<InboxNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const clientRef = useRef(client);
  clientRef.current = client;

  const listQuery = useCallback(
    (offset: number): InboxListQuery => ({
      limit: pageSize,
      offset,
      ...(organizationId ? { organizationId } : {}),
    }),
    [pageSize, organizationId],
  );

  const refreshUnreadCount = useCallback(async () => {
    if (!clientRef.current?.inbox?.unreadCount) return;
    const res = await clientRef.current.inbox.unreadCount(
      organizationId ? { query: { organizationId } } : undefined,
    );
    if (res?.data) setUnreadCount(res.data.count);
  }, [organizationId]);

  const refresh = useCallback(async () => {
    try {
      if (!clientRef.current?.inbox?.list) return;
      const [list] = await Promise.all([
        clientRef.current.inbox.list({ query: listQuery(0) }),
        refreshUnreadCount(),
      ]);
      if (list.error) {
        setError(list.error);
      } else if (list.data) {
        setError(null);
        setNotifications(list.data.notifications);
        setHasMore(list.data.hasMore);
      }
    } finally {
      // End initial load even on transport rejection so offline mounts do not spin forever.
      setIsLoading(false);
    }
  }, [listQuery, refreshUnreadCount]);

  const notificationsRef = useRef(notifications);
  notificationsRef.current = notifications;

  const loadMore = useCallback(async () => {
    if (!clientRef.current?.inbox?.list) return;
    const res = await clientRef.current.inbox.list({
      query: listQuery(notificationsRef.current.length),
    });
    if (res?.data) {
      setNotifications((prev) => [...prev, ...res.data!.notifications]);
      setHasMore(res.data.hasMore);
    }
  }, [listQuery]);

  const markRead = useCallback(async (id: string) => {
    const target = notificationsRef.current.find((n) => n.id === id);
    if (target && !target.read) {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      setUnreadCount((count) => Math.max(0, count - 1));
    }
    if (clientRef.current?.inbox?.markRead) {
      await clientRef.current.inbox.markRead({ id });
    }
  }, []);

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    if (clientRef.current?.inbox?.markAllRead) {
      await clientRef.current.inbox.markAllRead(organizationId ? { organizationId } : {});
    }
  }, [organizationId]);

  // Background triggers are unawaited; capture transport rejections into state.
  const captureBackgroundError = useCallback((reason: unknown) => {
    setError(() => reason);
  }, []);

  useEffect(() => {
    refresh().catch(captureBackgroundError);
  }, [refresh, captureBackgroundError]);

  useEffect(() => {
    if (pollInterval <= 0) return;
    const interval = setInterval(() => {
      refreshUnreadCount().catch(captureBackgroundError);
    }, pollInterval);
    return () => clearInterval(interval);
  }, [pollInterval, refreshUnreadCount, captureBackgroundError]);

  useEffect(() => {
    const onFocus = () => {
      refresh().catch(captureBackgroundError);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh, captureBackgroundError]);

  return {
    notifications,
    unreadCount,
    isLoading,
    hasMore,
    error,
    refresh,
    loadMore,
    markRead,
    markAllRead,
  };
}

export type UseInboxReturn = ReturnType<typeof useInbox>;
