// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { AccountCenter } from "@/components/account/AccountCenter";
import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import { authClient } from "@/lib/auth/client";
import { useI18n, type TranslateFn } from "@/lib/ui/i18n";
import { parseUserAgent, type DeviceType } from "@/lib/account/parse-user-agent";
import {
  diffActivityRoles,
  organizationActivityKind,
  splitActivityRoles,
  type OrganizationActivityEventKind,
} from "@/lib/organization/activity";
import { roleLabel } from "@/lib/organization/ui";
import { Button, PageHeader, Spinner, Surface, useAnyRole } from "@hosanna/ui";
import {
  Activity,
  Building2,
  Globe,
  History,
  LogIn,
  LogOut,
  Mail,
  MailCheck,
  MailX,
  Monitor,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Tablet,
  UserMinus,
  UserPlus,
  UserRoundCog,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

const DEVICE_ICONS: Record<DeviceType, typeof Globe> = {
  mobile: Smartphone,
  tablet: Tablet,
  desktop: Monitor,
  unknown: Globe,
};

const ACTIVITY_ICONS: Record<OrganizationActivityEventKind, typeof Activity> = {
  memberRoleUpdated: UserRoundCog,
  memberAdded: UserPlus,
  memberRemoved: UserMinus,
  memberInvited: Mail,
  inviteAccepted: MailCheck,
  inviteCanceled: MailX,
  inviteRejected: MailX,
  organizationCreated: Building2,
  organizationUpdated: Building2,
  organizationDeleted: Building2,
  teamCreated: Users,
  teamUpdated: Users,
  teamDeleted: Users,
  teamMemberAdded: UserPlus,
  teamMemberRemoved: UserMinus,
};

type AuditEvent = {
  eventKey: string;
  eventType: string;
  createdAt: string;
  eventData?: Record<string, unknown>;
  location?: { ipAddress?: string; city?: string; country?: string; countryCode?: string };
};

function readString(data: Record<string, unknown> | undefined, ...keys: string[]): string | null {
  if (!data) return null;
  for (const key of keys) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function humanizeValue(value: string): string {
  return value.replace(/[._-]/g, " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function getEventLabel(
  eventType: string,
  kind: OrganizationActivityEventKind | null,
  t: TranslateFn,
): string {
  switch (kind) {
    case "memberRoleUpdated":
      return t("organization.loginActivity.events.memberRoleUpdated");
    case "memberAdded":
      return t("organization.loginActivity.events.memberAdded");
    case "memberRemoved":
      return t("organization.loginActivity.events.memberRemoved");
    case "memberInvited":
      return t("organization.loginActivity.events.memberInvited");
    case "inviteAccepted":
      return t("organization.loginActivity.events.inviteAccepted");
    case "inviteCanceled":
      return t("organization.loginActivity.events.inviteCanceled");
    case "inviteRejected":
      return t("organization.loginActivity.events.inviteRejected");
    case "organizationCreated":
      return t("organization.loginActivity.events.organizationCreated");
    case "organizationUpdated":
      return t("organization.loginActivity.events.organizationUpdated");
    case "organizationDeleted":
      return t("organization.loginActivity.events.organizationDeleted");
    case "teamCreated":
      return t("organization.loginActivity.events.teamCreated");
    case "teamUpdated":
      return t("organization.loginActivity.events.teamUpdated");
    case "teamDeleted":
      return t("organization.loginActivity.events.teamDeleted");
    case "teamMemberAdded":
      return t("organization.loginActivity.events.teamMemberAdded");
    case "teamMemberRemoved":
      return t("organization.loginActivity.events.teamMemberRemoved");
    default:
      if (eventType === "user_signed_in") return t("loginHistory.events.signedIn");
      if (eventType === "user_signed_out") return t("loginHistory.events.signedOut");
      if (eventType === "session_created") return t("loginHistory.events.sessionCreated");
      if (eventType === "session_revoked") return t("loginHistory.events.sessionRevoked");
      if (eventType === "sessions_revoked_all" || eventType === "all_sessions_revoked") {
        return t("loginHistory.events.sessionsRevokedAll");
      }
      if (eventType === "user_sign_in_failed") return t("loginHistory.events.signInFailed");
      if (eventType === "user_impersonated") return t("loginHistory.events.impersonationStarted");
      if (eventType === "user_impersonated_stopped") {
        return t("loginHistory.events.impersonationStopped");
      }
      return humanizeValue(eventType);
  }
}

function getActivitySummary({
  eventType,
  kind,
  actor,
  action,
  target,
  organization,
  team,
  t,
}: {
  eventType: string;
  kind: OrganizationActivityEventKind | null;
  actor: string;
  action: string;
  target: string;
  organization: string;
  team: string;
  t: TranslateFn;
}): string {
  const person = target || t("organization.loginActivity.unknownActor");
  switch (kind) {
    case "memberRoleUpdated":
      return t("organization.loginActivity.summaries.memberRoleUpdated", { actor, target: person });
    case "memberAdded":
      return t("organization.loginActivity.summaries.memberAdded", { actor, target: person });
    case "memberRemoved":
      return t("organization.loginActivity.summaries.memberRemoved", { actor, target: person });
    case "memberInvited":
      return t("organization.loginActivity.summaries.memberInvited", { actor, target: person });
    case "inviteAccepted":
      return t("organization.loginActivity.summaries.inviteAccepted", { actor, target: person });
    case "inviteCanceled":
      return t("organization.loginActivity.summaries.inviteCanceled", { actor, target: person });
    case "inviteRejected":
      return t("organization.loginActivity.summaries.inviteRejected", { actor, target: person });
    case "organizationCreated":
      return t("organization.loginActivity.summaries.organizationCreated", { actor, organization });
    case "organizationUpdated":
      return t("organization.loginActivity.summaries.organizationUpdated", { actor, organization });
    case "organizationDeleted":
      return t("organization.loginActivity.summaries.organizationDeleted", { actor, organization });
    case "teamCreated":
      return t("organization.loginActivity.summaries.teamCreated", { actor, team });
    case "teamUpdated":
      return t("organization.loginActivity.summaries.teamUpdated", { actor, team });
    case "teamDeleted":
      return t("organization.loginActivity.summaries.teamDeleted", { actor, team });
    case "teamMemberAdded":
      return t("organization.loginActivity.summaries.teamMemberAdded", {
        actor,
        target: person,
        team,
      });
    case "teamMemberRemoved":
      return t("organization.loginActivity.summaries.teamMemberRemoved", {
        actor,
        target: person,
        team,
      });
    default:
      if (eventType === "user_signed_in") {
        return t("loginHistory.summaries.signedIn", { actor });
      }
      if (eventType === "user_signed_out") {
        return t("loginHistory.summaries.signedOut", { actor });
      }
      if (eventType === "session_created") {
        return t("loginHistory.summaries.sessionCreated", { actor });
      }
      if (eventType === "session_revoked") {
        return t("loginHistory.summaries.sessionRevoked", { actor });
      }
      if (eventType === "sessions_revoked_all" || eventType === "all_sessions_revoked") {
        return t("loginHistory.summaries.sessionsRevoked", { actor });
      }
      if (eventType === "user_sign_in_failed") {
        return t("loginHistory.summaries.signInFailed", { target: target || actor });
      }
      if (eventType === "user_impersonated") {
        return t("loginHistory.summaries.impersonationStarted", { actor, target: person });
      }
      if (eventType === "user_impersonated_stopped") {
        return t("loginHistory.summaries.impersonationStopped", { actor, target: person });
      }
      return t("organization.loginActivity.summaries.generic", { actor, action });
  }
}

async function fetchOrganizationAuditEvents(
  organizationId: string,
): Promise<{ events: AuditEvent[]; error: string | null }> {
  const session = await authClient.getSession({ query: {} });
  if (session.error || !session.data) {
    return { events: [], error: session.error?.message || "Session unavailable" };
  }

  const result = await authClient.dash.getAllAuditLogs({
    session: session.data,
    organizationId,
    limit: 50,
    offset: 0,
  });
  if (result.error) {
    return { events: [], error: result.error.message || null };
  }

  const events = ((result.data?.events ?? []) as AuditEvent[]).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  return { events, error: null };
}

export function OrgActivityPage() {
  const { t, locale } = useI18n();
  const { organization, isLoading: orgLoading } = useActiveOrganization();
  const { matched: canViewLoginActivity } = useAnyRole("owner", "admin", "org.admin");
  const [events, setEvents] = useState<AuditEvent[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    if (!organization?.id) return;
    setIsLoading(true);
    setError(null);
    try {
      const { events: orgEvents, error: orgError } = await fetchOrganizationAuditEvents(
        organization.id,
      );
      if (orgError) throw new Error(orgError || t("organization.loginActivity.loadError"));
      setEvents(orgEvents);
    } catch (err) {
      setError((err as Error)?.message || t("organization.loginActivity.loadError"));
      setEvents([]);
    } finally {
      setIsLoading(false);
    }
  }, [organization?.id, t]);

  useEffect(() => {
    if (orgLoading || !organization?.id) return;
    if (!canViewLoginActivity) return;
    void fetchLogs();
  }, [orgLoading, organization?.id, canViewLoginActivity, fetchLogs]);

  const formatWhen = (iso: string) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (orgLoading) {
    return (
      <AccountCenter>
        <div className="flex justify-center py-16">
          <Spinner size="md" label={t("common.loading")} />
        </div>
      </AccountCenter>
    );
  }

  if (!organization) {
    return (
      <AccountCenter>
        <Surface>
          <p className="text-sm text-m3-secondary">{t("org.noOrganization")}</p>
        </Surface>
      </AccountCenter>
    );
  }

  if (!canViewLoginActivity) {
    return (
      <AccountCenter>
        <div className="space-y-6">
          <PageHeader
            title={t("organization.loginActivity.title")}
            description={t("organization.loginActivity.desc")}
          />
          <Surface className="text-center py-8">
            <h3 className="text-base font-semibold text-m3-text">
              {t("organization.loginActivity.noAccessTitle")}
            </h3>
            <p className="text-sm text-m3-secondary mt-1">
              {t("organization.loginActivity.noAccessDesc")}
            </p>
          </Surface>
        </div>
      </AccountCenter>
    );
  }

  return (
    <AccountCenter>
      <div className="space-y-6">
        <PageHeader
          title={t("organization.loginActivity.title")}
          description={t("organization.loginActivity.desc")}
        />

        <Surface>
          <div className="flex items-center justify-between mb-4 gap-3">
            <div className="min-w-0">
              <h3 className="text-title text-m3-text flex items-center gap-2">
                <History className="w-4 h-4 text-m3-primary" />
                {t("organization.loginActivity.listTitle")}
              </h3>
              <p className="text-muted mt-0.5">{t("organization.loginActivity.listDesc")}</p>
            </div>
            <button
              type="button"
              onClick={() => void fetchLogs()}
              disabled={isLoading}
              aria-label={t("common.refresh")}
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-m3-secondary hover:bg-m3-hover hover:text-m3-text cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {isLoading && events === null ? (
            <div className="py-8 flex justify-center">
              <Spinner size="md" label={t("loginHistory.loading")} />
            </div>
          ) : error ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center justify-center gap-2">
                <ShieldAlert className="w-4 h-4" />
                {error}
              </p>
              <Button type="button" variant="outline" size="sm" onClick={() => void fetchLogs()}>
                {t("common.retry")}
              </Button>
            </div>
          ) : events && events.length > 0 ? (
            <div className="divide-y divide-m3-border">
              {events.map((log, idx) => {
                const data = log.eventData;
                const kind = organizationActivityKind(log.eventType);
                const actorName = readString(
                  data,
                  "triggeredByName",
                  "inviterName",
                  "acceptedByName",
                  "cancelledByName",
                  "rejectedByName",
                  "createdByName",
                  "updatedByName",
                  "deletedByName",
                  "actorName",
                  "name",
                  "userName",
                );
                const actorEmail = readString(
                  data,
                  "triggeredByEmail",
                  "inviterEmail",
                  "acceptedByEmail",
                  "cancelledByEmail",
                  "rejectedByEmail",
                  "createdByEmail",
                  "updatedByEmail",
                  "deletedByEmail",
                  "actorEmail",
                  "email",
                  "identifier",
                );
                const actor =
                  actorName || actorEmail || t("organization.loginActivity.unknownActor");
                const teamValue = readString(data, "teamName", "team");
                const teamName =
                  teamValue ||
                  (kind?.startsWith("team") ? t("organization.loginActivity.unknownTeam") : null);
                const targetName = readString(
                  data,
                  "memberName",
                  "inviteeName",
                  "targetName",
                  "targetUserName",
                  "impersonatedUserName",
                );
                const targetEmail = readString(
                  data,
                  "memberEmail",
                  "inviteeEmail",
                  "targetEmail",
                  "targetUserEmail",
                  "impersonatedUserEmail",
                );
                const target = targetName || targetEmail || "";
                const organizationName = readString(data, "organizationName") || organization.name;
                const targetIdentity = [targetName, targetEmail]
                  .filter((value, position, values) => value && values.indexOf(value) === position)
                  .join(" · ");
                const oldRole = readString(data, "oldRole");
                const newRole = readString(data, "newRole");
                const role = readString(data, "role", "inviteeRole", "memberRole");
                const roleChanges = diffActivityRoles(oldRole, newRole);
                const currentRoles = splitActivityRoles(newRole);
                const triggerContext = readString(data, "triggerContext");
                const outcome = readString(data, "outcome");
                const reason = readString(data, "reason");
                const evaluatedChecks = Array.isArray(data?.evaluatedChecks)
                  ? data.evaluatedChecks
                      .filter((item): item is string => typeof item === "string")
                      .join(", ")
                  : null;
                const ua = readString(data, "userAgent", "user_agent", "ua");
                const info = parseUserAgent(ua);
                const DeviceIcon = DEVICE_ICONS[info.deviceType];
                const ip =
                  log.location?.ipAddress || readString(data, "ipAddress", "ip_address", "ip");
                const locationParts = [
                  log.location?.city,
                  log.location?.country || log.location?.countryCode,
                ].filter(Boolean);
                const eventLabel = getEventLabel(log.eventType, kind, t);
                const summary = getActivitySummary({
                  eventType: log.eventType,
                  kind,
                  actor,
                  action: eventLabel,
                  target,
                  organization: organizationName,
                  team: teamName || t("organization.loginActivity.unknownTeam"),
                  t,
                });
                const EventIcon = kind
                  ? ACTIVITY_ICONS[kind]
                  : log.eventType === "user_signed_in" || log.eventType === "user_sign_in_failed"
                    ? LogIn
                    : log.eventType === "user_signed_out" ||
                        log.eventType === "session_revoked" ||
                        log.eventType === "sessions_revoked_all" ||
                        log.eventType === "all_sessions_revoked"
                      ? LogOut
                      : Activity;

                return (
                  <article
                    key={`${log.eventKey}-${log.createdAt}-${idx}`}
                    className="flex items-start gap-3 py-4 first:pt-1 last:pb-1"
                  >
                    <div className="shrink-0 rounded-lg border border-m3-border bg-m3-card p-2">
                      <EventIcon className="h-4 w-4 text-m3-primary" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-xs font-semibold text-m3-secondary">
                          {eventLabel}
                        </span>
                        <time
                          dateTime={log.createdAt}
                          className="text-[11px] text-m3-secondary tabular-nums"
                        >
                          {formatWhen(log.createdAt)}
                        </time>
                      </div>
                      <p className="mt-1 text-sm font-medium leading-5 text-m3-text">{summary}</p>

                      {(actorName || actorEmail || targetIdentity) && (
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-m3-secondary">
                          <span>
                            <span className="font-semibold text-m3-text">
                              {t("organization.loginActivity.details.actor")}:
                            </span>{" "}
                            {actorName && actorEmail ? `${actorName} · ${actorEmail}` : actor}
                          </span>
                          {targetIdentity && (
                            <span>
                              <span className="font-semibold text-m3-text">
                                {t("organization.loginActivity.details.target")}:
                              </span>{" "}
                              {targetIdentity}
                            </span>
                          )}
                        </div>
                      )}

                      {kind === "memberRoleUpdated" && (oldRole || newRole) && (
                        <div className="mt-3 space-y-2 rounded-lg border border-m3-border bg-m3-card px-3 py-2.5">
                          {(roleChanges.removed.length > 0 || roleChanges.added.length > 0) && (
                            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
                              {roleChanges.removed.length > 0 && (
                                <span>
                                  <span className="font-semibold text-m3-secondary">
                                    {t("organization.loginActivity.details.removed")}:
                                  </span>{" "}
                                  <span className="text-m3-danger">
                                    {roleChanges.removed
                                      .map((item) => roleLabel(item, t))
                                      .join(", ")}
                                  </span>
                                </span>
                              )}
                              {roleChanges.added.length > 0 && (
                                <span>
                                  <span className="font-semibold text-m3-secondary">
                                    {t("organization.loginActivity.details.added")}:
                                  </span>{" "}
                                  <span className="text-m3-success">
                                    {roleChanges.added.map((item) => roleLabel(item, t)).join(", ")}
                                  </span>
                                </span>
                              )}
                            </div>
                          )}
                          {currentRoles.length > 0 && (
                            <p className="text-xs leading-5 text-m3-text">
                              <span className="font-semibold text-m3-secondary">
                                {t("organization.loginActivity.details.currentRoles")}:
                              </span>{" "}
                              {currentRoles.map((item) => roleLabel(item, t)).join(" · ")}
                            </p>
                          )}
                        </div>
                      )}

                      {kind !== "memberRoleUpdated" && role && (
                        <p className="mt-2 text-xs text-m3-secondary">
                          <span className="font-semibold text-m3-text">
                            {t("organization.loginActivity.details.role")}:
                          </span>{" "}
                          {roleLabel(role, t)}
                        </p>
                      )}

                      {kind === "organizationUpdated" && (
                        <p className="mt-2 text-xs text-m3-secondary">
                          {t("organization.loginActivity.details.noChanges")}
                        </p>
                      )}

                      {(teamName ||
                        triggerContext ||
                        outcome ||
                        reason ||
                        evaluatedChecks ||
                        ua ||
                        ip ||
                        locationParts.length > 0) && (
                        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-m3-secondary">
                          {teamName && (
                            <span>
                              {t("organization.loginActivity.details.team")}: {teamName}
                            </span>
                          )}
                          {triggerContext && (
                            <span>
                              {t("organization.loginActivity.details.context")}:{" "}
                              {humanizeValue(triggerContext)}
                            </span>
                          )}
                          {outcome && (
                            <span>
                              {t("organization.loginActivity.details.outcome")}:{" "}
                              {humanizeValue(outcome)}
                            </span>
                          )}
                          {reason && (
                            <span>
                              {t("organization.loginActivity.details.reason")}: {reason}
                            </span>
                          )}
                          {evaluatedChecks && (
                            <span>
                              {t("organization.loginActivity.details.checks")}: {evaluatedChecks}
                            </span>
                          )}
                          {locationParts.length > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Globe className="h-3 w-3" aria-hidden="true" />
                              {t("organization.loginActivity.details.location")}:{" "}
                              {locationParts.join(", ")}
                            </span>
                          )}
                          {ip && (
                            <span>
                              {t("organization.loginActivity.details.ip")}: {ip}
                            </span>
                          )}
                          {ua && (
                            <span className="inline-flex items-center gap-1" title={ua}>
                              <DeviceIcon className="h-3 w-3" aria-hidden="true" />
                              {t("organization.loginActivity.details.device")}:{" "}
                              {[info.client, info.os, info.device].filter(Boolean).join(" · ") ||
                                ua}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-m3-secondary py-6 text-center">
              {t("organization.loginActivity.empty")}
            </p>
          )}
        </Surface>
      </div>
    </AccountCenter>
  );
}
