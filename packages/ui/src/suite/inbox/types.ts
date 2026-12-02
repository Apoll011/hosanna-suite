// SPDX-License-Identifier: AGPL-3.0-only

export type InboxNotification = {
  id: string;
  userId?: string;
  organizationId?: string | null;
  type: string;
  title: string;
  body?: string | null;
  message?: string | null;
  href?: string | null;
  data?: Record<string, unknown> | null;
  read: boolean;
  createdAt: Date | string;
};

export type InboxListQuery = {
  limit?: number;
  offset?: number;
  filter?: "unread" | "all";
  organizationId?: string;
};

export type InboxFetchClient = {
  inbox?: {
    list: (input: { query: InboxListQuery }) => Promise<{
      data: { notifications: InboxNotification[]; hasMore: boolean } | null;
      error: unknown;
    }>;
    unreadCount: (input?: { query?: { organizationId?: string } }) => Promise<{
      data: { count: number } | null;
      error: unknown;
    }>;
    markRead: (input: { id: string }) => Promise<{ data: unknown; error: unknown }>;
    markAllRead: (input: { organizationId?: string }) => Promise<{ data: unknown; error: unknown }>;
  };
};

export type UseInboxOptions = {
  /** Poll interval for the unread count in ms. 0 disables polling. @default 30000 */
  pollInterval?: number;
  /** Page size for the notification list. @default 20 */
  pageSize?: number;
  /** Scope everything to one organization. */
  organizationId?: string;
};
