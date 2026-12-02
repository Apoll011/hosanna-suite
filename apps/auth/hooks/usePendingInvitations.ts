// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { authClient } from "@/lib/auth/client";
import { parsePendingInvitations, type UserInvitation } from "@/lib/invitations";
import { useCallback, useEffect, useState } from "react";

export type InvitationAction = "accept" | "decline";

export type InvitationActionResult = { ok: true; slug: string | null } | { ok: false };

export type PendingInvitationsState = {
  invitations: UserInvitation[];
  isLoading: boolean;
  error: boolean;
  processing: { id: string; action: InvitationAction } | null;
  refresh: () => Promise<void>;
  accept: (invitationId: string) => Promise<InvitationActionResult>;
  decline: (invitationId: string) => Promise<InvitationActionResult>;
};

export function usePendingInvitations(enabled = true): PendingInvitationsState {
  const [invitations, setInvitations] = useState<UserInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState(false);
  const [processing, setProcessing] = useState<{
    id: string;
    action: InvitationAction;
  } | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(false);
    try {
      const result = await authClient.organization.listUserInvitations({ query: {} });
      if (result.error) throw result.error;
      setInvitations(parsePendingInvitations(result.data));
    } catch {
      setError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }
    void refresh();
  }, [enabled, refresh]);

  const accept = useCallback(
    async (invitationId: string): Promise<InvitationActionResult> => {
      const previous = invitations;
      setProcessing({ id: invitationId, action: "accept" });
      setError(false);
      setInvitations((current) => current.filter((invitation) => invitation.id !== invitationId));

      try {
        const result = await authClient.organization.acceptInvitation({ invitationId });
        if (result.error) throw result.error;
        const data = result.data as {
          organization?: { slug?: string | null } | null;
          slug?: string | null;
        } | null;
        return { ok: true, slug: data?.organization?.slug ?? data?.slug ?? null };
      } catch {
        setInvitations(previous);
        return { ok: false };
      } finally {
        setProcessing(null);
      }
    },
    [invitations],
  );

  const decline = useCallback(
    async (invitationId: string): Promise<InvitationActionResult> => {
      const previous = invitations;
      setProcessing({ id: invitationId, action: "decline" });
      setError(false);
      setInvitations((current) => current.filter((invitation) => invitation.id !== invitationId));

      try {
        const result = await authClient.organization.rejectInvitation({ invitationId });
        if (result.error) throw result.error;
        return { ok: true, slug: null };
      } catch {
        setInvitations(previous);
        return { ok: false };
      } finally {
        setProcessing(null);
      }
    },
    [invitations],
  );

  return {
    invitations,
    isLoading,
    error,
    processing,
    refresh,
    accept,
    decline,
  };
}
