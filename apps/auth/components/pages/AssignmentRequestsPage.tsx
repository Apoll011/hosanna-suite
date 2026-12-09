// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { AccountCenter } from "@/components/account/AccountCenter";
import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import {
  readCachedAssignmentRequests,
  writeCachedAssignmentRequests,
} from "@/lib/account/calendar-cache";
import {
  assignmentRequestsApi,
  type AssignmentRequest,
  type AssignmentRequestStatus,
} from "@/lib/services/assignment-requests-api";
import { useI18n } from "@/lib/ui/i18n";
import { Badge, Button, EmptyState, PageHeader, Spinner, Surface } from "@hosanna/ui";
import {
  CalendarDays,
  Check,
  Church,
  ClipboardCheck,
  Pencil,
  RefreshCw,
  ShieldAlert,
  UserRound,
  X,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

type Toast = { msg: string; type: "success" | "error" };

function requestKey(request: Pick<AssignmentRequest, "eventId" | "responsibilityId">): string {
  return `${request.eventId}:${request.responsibilityId}`;
}

function formatRequestDate(date: string, locale: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year || 1970, (month || 1) - 1, day || 1)));
}

function statusVariant(status: AssignmentRequestStatus): "warning" | "success" | "danger" {
  if (status === "accepted") return "success";
  if (status === "declined") return "danger";
  return "warning";
}

export function AssignmentRequestsPage() {
  const { t, locale } = useI18n();
  const { organization, user } = useActiveOrganization();
  const organizationId = organization?.id ?? null;
  const userId = user?.id ?? null;
  const cacheScope = userId && organizationId ? `${userId}:${organizationId}` : null;

  const [requests, setRequests] = useState<AssignmentRequest[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [respondingKey, setRespondingKey] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | null>(null);
  const hydratedScopeRef = useRef<string | null>(null);

  const showToast = useCallback((message: string, type: Toast["type"]) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast({ msg: message, type });
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  useLayoutEffect(() => {
    if (!cacheScope || !userId || !organizationId) return;
    if (hydratedScopeRef.current === cacheScope) return;
    hydratedScopeRef.current = cacheScope;
    const cached = readCachedAssignmentRequests(userId, organizationId);
    setRequests(cached?.requests ?? []);
    setHasLoaded(Boolean(cached));
    setLoadError(false);
  }, [cacheScope, organizationId, userId]);

  useEffect(() => {
    if (!cacheScope) {
      hydratedScopeRef.current = null;
      setRequests([]);
      setHasLoaded(false);
    }
  }, [cacheScope]);

  useEffect(() => {
    if (!organizationId) {
      setRequests([]);
      setHasLoaded(false);
      setIsFetching(false);
      setLoadError(false);
      return;
    }

    let cancelled = false;
    setIsFetching(true);
    setLoadError(false);

    assignmentRequestsApi
      .list(organizationId)
      .then((rows) => {
        if (cancelled) return;
        setRequests(rows);
        setHasLoaded(true);
        if (userId) writeCachedAssignmentRequests(userId, organizationId, { requests: rows });
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setIsFetching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [organizationId, reloadToken, userId]);

  const pending = useMemo(
    () =>
      requests
        .filter((request) => request.responseStatus === "pending")
        .sort((a, b) =>
          `${a.eventDate} ${a.eventTime}`.localeCompare(`${b.eventDate} ${b.eventTime}`),
        ),
    [requests],
  );

  const history = useMemo(
    () =>
      requests
        .filter((request) => request.responseStatus !== "pending")
        .sort((a, b) => (b.responseAt ?? b.createdAt).localeCompare(a.responseAt ?? a.createdAt)),
    [requests],
  );

  const respond = async (request: AssignmentRequest, status: "accepted" | "declined") => {
    if (!organizationId || respondingKey) return;
    const key = requestKey(request);
    setRespondingKey(key);
    const patch = (entry: AssignmentRequest) =>
      requestKey(entry) === key
        ? { ...entry, responseStatus: status, responseAt: new Date().toISOString() }
        : entry;
    setRequests((current) => {
      const next = current.map(patch);
      if (userId) writeCachedAssignmentRequests(userId, organizationId, { requests: next });
      return next;
    });
    try {
      await assignmentRequestsApi.respond(
        organizationId,
        request.eventId,
        request.responsibilityId,
        status,
      );
      setEditingKey(null);
      showToast(
        status === "accepted"
          ? t("assignmentRequests.acceptedToast")
          : t("assignmentRequests.declinedToast"),
        "success",
      );
    } catch {
      setRequests((current) => {
        const next = current.map((entry) => (requestKey(entry) === key ? request : entry));
        if (userId) writeCachedAssignmentRequests(userId, organizationId, { requests: next });
        return next;
      });
      showToast(t("assignmentRequests.respondError"), "error");
    } finally {
      setRespondingKey(null);
    }
  };

  const refresh = () => setReloadToken((value) => value + 1);

  const renderRequest = (request: AssignmentRequest) => {
    const key = requestKey(request);
    const isPending = request.responseStatus === "pending";
    const isResponding = respondingKey === key;
    return (
      <Surface key={key} className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-m3-text">{request.responsibilityName}</h3>
              <Badge variant={statusVariant(request.responseStatus)}>
                {isPending
                  ? t("assignmentRequests.awaitingResponse")
                  : t(`agenda.status.${request.responseStatus}`)}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-m3-text">{request.eventTitle}</p>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-caption">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                {formatRequestDate(request.eventDate, locale)} · {request.eventTime}
              </span>
              {request.serviceName ? (
                <span className="inline-flex items-center gap-1.5">
                  <Church className="h-3.5 w-3.5" aria-hidden />
                  {t("assignmentRequests.service", { name: request.serviceName })}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5" aria-hidden />
                {request.assignedByName
                  ? t("assignmentRequests.assignedBy", { name: request.assignedByName })
                  : t("assignmentRequests.assignedByPlanner")}
              </span>
            </div>
          </div>

          {isPending || editingKey === key ? (
            <div className="flex shrink-0 gap-2">
              <Button
                variant="primary"
                size="sm"
                isLoading={isResponding}
                onClick={() => void respond(request, "accepted")}
                icon={<Check className="h-4 w-4" />}
              >
                {isResponding ? t("assignmentRequests.accepting") : t("assignmentRequests.accept")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-m3-danger"
                disabled={isResponding}
                onClick={() => void respond(request, "declined")}
                icon={<X className="h-4 w-4" />}
              >
                {t("assignmentRequests.decline")}
              </Button>
            </div>
          ) : (
            <div className="flex shrink-0 flex-col items-end gap-2">
              <p className="text-caption">
                {request.responseAt
                  ? formatRequestDate(request.responseAt.slice(0, 10), locale)
                  : null}
              </p>
              <Button
                variant="ghost"
                size="sm"
                icon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => setEditingKey(key)}
              >
                {t("assignmentRequests.editResponse")}
              </Button>
            </div>
          )}
        </div>
      </Surface>
    );
  };

  return (
    <AccountCenter toast={toast}>
      <PageHeader
        title={t("assignmentRequests.title")}
        description={t("assignmentRequests.subtitle")}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            isLoading={isFetching}
            icon={<RefreshCw className="h-4 w-4" />}
          >
            {t("assignmentRequests.refresh")}
          </Button>
        }
      />

      <div className="space-y-6 pb-8">
        {!organizationId ? (
          <Surface className="flex flex-col items-center gap-2 py-12 text-center">
            <ShieldAlert className="h-8 w-8 text-m3-secondary" aria-hidden />
            <p className="text-sm font-semibold text-m3-text">
              {t("assignmentRequests.loadError")}
            </p>
          </Surface>
        ) : !hasLoaded && isFetching ? (
          <div className="flex justify-center py-16">
            <Spinner size="md" label={t("assignmentRequests.loading")} />
          </div>
        ) : !hasLoaded && loadError ? (
          <Surface className="flex flex-col items-center gap-3 py-12 text-center">
            <ShieldAlert className="h-8 w-8 text-m3-secondary" aria-hidden />
            <p className="text-sm font-semibold text-m3-text">
              {t("assignmentRequests.loadError")}
            </p>
            <Button variant="outline" size="sm" onClick={refresh}>
              {t("assignmentRequests.retry")}
            </Button>
          </Surface>
        ) : requests.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="h-6 w-6" />}
            title={t("assignmentRequests.emptyTitle")}
            description={t("assignmentRequests.emptyDescription")}
          />
        ) : (
          <>
            {loadError ? (
              <Surface className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <p className="text-sm text-m3-text">{t("assignmentRequests.loadError")}</p>
                <Button variant="outline" size="sm" onClick={refresh}>
                  {t("assignmentRequests.retry")}
                </Button>
              </Surface>
            ) : null}

            <section className="space-y-3" aria-labelledby="pending-assignments-title">
              <h2 id="pending-assignments-title" className="text-title text-m3-text">
                {t("assignmentRequests.awaitingResponse")}
              </h2>
              {pending.length === 0 ? (
                <Surface className="px-4 py-6 text-center">
                  <p className="text-sm text-m3-secondary">
                    {t("assignmentRequests.emptyDescription")}
                  </p>
                </Surface>
              ) : (
                pending.map(renderRequest)
              )}
            </section>

            {history.length > 0 ? (
              <section className="space-y-3" aria-labelledby="assignment-history-title">
                <h2 id="assignment-history-title" className="text-title text-m3-text">
                  {t("assignmentRequests.historyTitle")}
                </h2>
                {history.map(renderRequest)}
              </section>
            ) : null}
          </>
        )}
      </div>
    </AccountCenter>
  );
}
