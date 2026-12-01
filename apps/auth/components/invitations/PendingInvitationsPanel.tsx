// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import type { PendingInvitationsState } from "@/hooks/usePendingInvitations";
import { invitationOrganizationName, type UserInvitation } from "@/lib/invitations";
import { orgInitials, roleLabel } from "@/lib/organization/ui";
import { useI18n } from "@/lib/ui/i18n";
import { Badge, Button, EmptyState, Surface } from "@hosanna/ui";
import { AlertCircle, Check, CheckCircle2, MailCheck } from "lucide-react";
import { useEffect, useState } from "react";

type Status = { message: string; type: "success" | "error" };

function InvitationRows({
  state,
  onAccept,
  onDecline,
}: {
  state: PendingInvitationsState;
  onAccept: (invitation: UserInvitation) => void;
  onDecline: (invitation: UserInvitation) => void;
}) {
  const { t } = useI18n();
  const busy = state.processing !== null;

  return (
    <ul className="divide-y divide-m3-border/60">
      {state.invitations.map((invitation) => {
        const processing = state.processing?.id === invitation.id;
        return (
          <li
            key={invitation.id}
            className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-m3-border/60 bg-m3-card text-xs font-semibold text-m3-primary"
              >
                {orgInitials(invitationOrganizationName(invitation))}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-m3-text">
                  {invitationOrganizationName(invitation)}
                </p>
                <p className="mt-0.5 truncate text-caption">
                  {t("account.invitations.role", {
                    role: roleLabel(invitation.role, t),
                  })}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                isLoading={processing && state.processing?.action === "decline"}
                onClick={() => onDecline(invitation)}
              >
                {t("auth.acceptInvitation.rejectBtn")}
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={busy}
                isLoading={processing && state.processing?.action === "accept"}
                icon={<Check className="h-3.5 w-3.5" aria-hidden />}
                onClick={() => onAccept(invitation)}
              >
                {t("auth.acceptInvitation.acceptBtn")}
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function PendingInvitationsPanel({
  state,
  variant,
  onToast,
}: {
  state: PendingInvitationsState;
  variant: "home" | "account";
  onToast?: (message: string, type: "success" | "error") => void;
}) {
  const { t } = useI18n();
  const { refresh: refreshOrganizations } = useActiveOrganization();
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(null), 4000);
    return () => window.clearTimeout(timer);
  }, [status]);

  const showStatus = (message: string, type: Status["type"]) => {
    setStatus({ message, type });
    onToast?.(message, type);
  };

  const handleAccept = async (invitation: UserInvitation) => {
    setStatus(null);
    const result = await state.accept(invitation.id);
    if (!result.ok) {
      showStatus(t("account.invitations.acceptError"), "error");
      return;
    }
    await refreshOrganizations();
    showStatus(
      t("account.invitations.accepted", {
        organization: invitationOrganizationName(invitation),
      }),
      "success",
    );
  };

  const handleDecline = async (invitation: UserInvitation) => {
    setStatus(null);
    const result = await state.decline(invitation.id);
    if (!result.ok) {
      showStatus(t("account.invitations.declineError"), "error");
      return;
    }
    showStatus(
      t("account.invitations.declined", {
        organization: invitationOrganizationName(invitation),
      }),
      "success",
    );
  };

  const empty = !state.isLoading && !state.error && state.invitations.length === 0;
  if (variant === "home" && empty && !status) return null;

  return (
    <Surface
      as="section"
      aria-labelledby="pending-invitations-title"
      className={
        variant === "home" ? "border-m3-primary/25 bg-m3-primary/5" : undefined
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-m3-primary/10 text-m3-primary"
          >
            <MailCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 id="pending-invitations-title" className="text-title">
              {t("account.invitations.title")}
            </h2>
            <p className="mt-0.5 text-muted">{t("account.invitations.description")}</p>
          </div>
        </div>
        {state.invitations.length > 0 ? (
          <Badge variant="accent" className="tabular-nums">
            {t("account.invitations.count", { count: state.invitations.length })}
          </Badge>
        ) : null}
      </div>

      {status ? (
        <p
          role={status.type === "error" ? "alert" : "status"}
          className={`mt-4 flex items-center gap-2 rounded-md border px-3 py-2 text-sm ${
            status.type === "error"
              ? "border-m3-danger/25 bg-m3-danger/5 text-m3-danger"
              : "border-m3-success/25 bg-m3-success/5 text-m3-success"
          }`}
        >
          {status.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
          )}
          {status.message}
        </p>
      ) : null}

      <div className="mt-4">
        {state.isLoading ? (
          <div role="status" className="space-y-2">
            <span className="sr-only">{t("account.invitations.loading")}</span>
            <div className="h-12 animate-pulse rounded-lg bg-m3-border/45" aria-hidden />
            <div className="h-12 animate-pulse rounded-lg bg-m3-border/45" aria-hidden />
          </div>
        ) : state.error ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-lg border border-m3-danger/25 bg-m3-danger/5 px-3 py-2.5 text-sm text-m3-danger sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
              {t("account.invitations.loadError")}
            </span>
            <Button variant="outline" size="sm" onClick={() => void state.refresh()}>
              {t("account.invitations.retry")}
            </Button>
          </div>
        ) : empty ? (
          <EmptyState
            icon={<MailCheck className="h-5 w-5" />}
            title={t("account.invitations.emptyTitle")}
            description={t("account.invitations.emptyDescription")}
            className="my-0 min-h-0"
          />
        ) : (
          <InvitationRows
            state={state}
            onAccept={(invitation) => void handleAccept(invitation)}
            onDecline={(invitation) => void handleDecline(invitation)}
          />
        )}
      </div>
    </Surface>
  );
}
