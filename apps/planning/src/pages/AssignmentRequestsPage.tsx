// SPDX-License-Identifier: AGPL-3.0-only
import { useAuth } from "@/src/contexts/AuthContext";
import { useSync } from "@/src/contexts/SyncContext";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { useI18n } from "@/src/lib/i18n";
import { planningEventPath, planningPagePath } from "@/src/routes/routePaths";
import { assignmentRequestsApi } from "@hosanna/workspace-data/api";
import type { AssignmentRequest, AssignmentRequestStatus } from "@hosanna/workspace-data/api";
import { isDemoMode } from "@hosanna/demo";
import { Badge, Button, EmptyState, PageHeader, Spinner, Surface } from "@hosanna/ui";
import {
  CalendarDays,
  Check,
  Church,
  ClipboardCheck,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  UserRound,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";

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

export const AssignmentRequestsPage: React.FC = () => {
  const { t, locale } = useI18n();
  const { organization } = useAuth();
  const { showToast, triggerSyncCheck } = useSync();
  const { navigate } = useAppNavigate();
  const organizationSlug = organization?.slug ?? null;
  const demoMode = isDemoMode();

  type FetchState = {
    orgId: string | null;
    status: "loading" | "loaded" | "error";
    requests: AssignmentRequest[];
  };

  const [fetchState, setFetchState] = useState<FetchState>({
    orgId: null,
    status: "loading",
    requests: [],
  });
  const [isFetching, setIsFetching] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [respondingKey, setRespondingKey] = useState<string | null>(null);

  useEffect(() => {
    const orgId = organization?.id;
    if (demoMode || !orgId) return;

    let cancelled = false;

    assignmentRequestsApi
      .list()
      .then((rows) => {
        if (!cancelled) setFetchState({ orgId, status: "loaded", requests: rows });
      })
      .catch(() => {
        if (!cancelled) {
          setFetchState((current) => ({
            orgId,
            status: "error",
            requests: current.orgId === orgId ? current.requests : [],
          }));
        }
      })
      .finally(() => {
        if (!cancelled) setIsFetching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [demoMode, organization?.id, reloadToken]);

  const currentOrgId = organization?.id ?? null;
  const isCurrentOrg = currentOrgId !== null && fetchState.orgId === currentOrgId;
  const visibleStatus: FetchState["status"] = demoMode
    ? "loaded"
    : isCurrentOrg
      ? fetchState.status
      : "loading";
  const visibleRequests = useMemo(
    () => (demoMode || !isCurrentOrg ? [] : fetchState.requests),
    [demoMode, isCurrentOrg, fetchState.requests],
  );

  const pending = useMemo(
    () =>
      visibleRequests
        .filter((request) => request.responseStatus === "pending")
        .sort((a, b) =>
          `${a.eventDate} ${a.eventTime}`.localeCompare(`${b.eventDate} ${b.eventTime}`),
        ),
    [visibleRequests],
  );

  const history = useMemo(
    () =>
      visibleRequests
        .filter((request) => request.responseStatus !== "pending")
        .sort((a, b) => (b.responseAt ?? b.createdAt).localeCompare(a.responseAt ?? a.createdAt)),
    [visibleRequests],
  );

  const respond = useCallback(
    async (request: AssignmentRequest, status: "accepted" | "declined") => {
      if (respondingKey) return;
      const key = requestKey(request);
      setRespondingKey(key);
      setFetchState((current) => ({
        ...current,
        requests: current.requests.map((entry) =>
          requestKey(entry) === key
            ? { ...entry, responseStatus: status, responseAt: new Date().toISOString() }
            : entry,
        ),
      }));
      try {
        await assignmentRequestsApi.respond(request.eventId, request.responsibilityId, status);
        showToast(
          status === "accepted"
            ? t("assignmentRequests.acceptedToast")
            : t("assignmentRequests.declinedToast"),
          "success",
        );
        void triggerSyncCheck();
      } catch {
        setFetchState((current) => ({
          ...current,
          requests: current.requests.map((entry) => (requestKey(entry) === key ? request : entry)),
        }));
        showToast(t("assignmentRequests.respondError"), "error");
      } finally {
        setRespondingKey(null);
      }
    },
    [respondingKey, showToast, t, triggerSyncCheck],
  );

  const refresh = () => {
    setIsFetching(true);
    setReloadToken((value) => value + 1);
  };

  const openRequest = (request: AssignmentRequest) => {
    if (!organizationSlug) return;
    if (request.serviceId) {
      navigate(
        `${planningPagePath(organizationSlug, "services")}/${request.serviceId}?tab=responsibilities`,
      );
      return;
    }
    navigate(planningEventPath(organizationSlug, request.eventId));
  };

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

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isPending ? (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={isResponding}
                  onClick={() => void respond(request, "accepted")}
                  icon={<Check className="h-4 w-4" />}
                >
                  {isResponding
                    ? t("assignmentRequests.accepting")
                    : t("assignmentRequests.accept")}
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
              </>
            ) : request.responseAt ? (
              <span className="text-caption">
                {formatRequestDate(request.responseAt.slice(0, 10), locale)}
              </span>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openRequest(request)}
              icon={<ExternalLink className="h-4 w-4" />}
            >
              {request.serviceId
                ? t("assignmentRequests.openService")
                : t("assignmentRequests.openEvent")}
            </Button>
          </div>
        </div>
      </Surface>
    );
  };

  return (
    <div className="flex w-full flex-1 flex-col gap-6 overflow-y-auto p-4 sm:p-8">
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

      {!organization?.id ? (
        <Surface className="flex flex-col items-center gap-2 py-12 text-center">
          <ShieldAlert className="h-8 w-8 text-m3-secondary" aria-hidden />
          <p className="text-sm font-semibold text-m3-text">{t("assignmentRequests.loadError")}</p>
        </Surface>
      ) : visibleStatus === "loading" ? (
        <div className="flex justify-center py-16">
          <Spinner size="md" label={t("assignmentRequests.loading")} />
        </div>
      ) : visibleStatus === "error" && visibleRequests.length === 0 ? (
        <Surface className="flex flex-col items-center gap-3 py-12 text-center">
          <ShieldAlert className="h-8 w-8 text-m3-secondary" aria-hidden />
          <p className="text-sm font-semibold text-m3-text">{t("assignmentRequests.loadError")}</p>
          <Button variant="outline" size="sm" onClick={refresh}>
            {t("assignmentRequests.retry")}
          </Button>
        </Surface>
      ) : visibleRequests.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title={t("assignmentRequests.emptyTitle")}
          description={t("assignmentRequests.emptyDescription")}
        />
      ) : (
        <>
          {visibleStatus === "error" ? (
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
  );
};
