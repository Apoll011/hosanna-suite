/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  Spinner,
  Surface,
  useCan,
  useCanAny,
} from "@hosanna/ui";
import { Calendar, CalendarClock, RotateCcw, ShieldAlert, Trash2 } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useAppNavigate } from "../hooks/useAppNavigate";
import { usePlanningTrash, type PlanningTrashItem } from "../hooks/usePlanningTrash";
import { useI18n } from "../lib/i18n";

function formatDate(value: string | null, locale: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function TrashPage() {
  const { items, isLoading, isError, retry, restoreItem, isRestoring } = usePlanningTrash();
  const { t, locale } = useI18n();
  const { organization } = useAuth();
  const { navigate } = useAppNavigate();
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const { granted: canViewTrash, loading: isPermissionLoading } = useCanAny([
    "service.create",
    "agenda.create",
  ]);
  const { granted: canRestoreService } = useCan("service.create");
  const { granted: canRestoreEvent } = useCan("agenda.create");

  const typeLabel = (type: PlanningTrashItem["type"]) =>
    type === "service" ? t("common.service") : t("common.agenda");

  if (isPermissionLoading || isLoading) {
    return (
      <div className="flex h-full items-center justify-center p-12">
        <Spinner label={t("trashPage.loading")} />
      </div>
    );
  }

  if (!canViewTrash) {
    return (
      <div className="flex w-full flex-1 flex-col p-4 sm:p-8">
        <EmptyState
          icon={<ShieldAlert className="h-12 w-12 text-m3-primary opacity-40" />}
          title={t("routes.unauthorized.title")}
          description={t("routes.unauthorized.desc")}
          actionLabel={t("routes.unauthorized.goHomeBtn")}
          onAction={() => navigate(`${slugPrefix}/home`)}
        />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex w-full flex-1 flex-col p-4 sm:p-8">
        <EmptyState
          icon={<ShieldAlert className="h-12 w-12 text-m3-primary opacity-40" />}
          title={t("trashPage.errorTitle")}
          description={t("trashPage.loadError")}
          actionLabel={t("common.retry")}
          onAction={retry}
        />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex w-full flex-1 flex-col p-4 sm:p-6 space-y-6">
        <PageHeader title={t("common.trash")} />
        <EmptyState
          icon={<Trash2 className="h-12 w-12 text-m3-primary opacity-40" />}
          title={t("trashPage.emptyTitle")}
          description={t("trashPage.emptyDesc")}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader title={t("common.trash")} />
        <Surface padding="none" className="overflow-hidden">
          <ul className="divide-y divide-m3-border/70">
            {items.map((item) => {
              const canRestore = item.type === "service" ? canRestoreService : canRestoreEvent;
              return (
                <li
                  key={`${item.type}-${item.id}`}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-m3-hover/50 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.type === "service" ? (
                        <Calendar className="h-4 w-4 shrink-0 text-m3-primary" aria-hidden="true" />
                      ) : (
                        <CalendarClock
                          className="h-4 w-4 shrink-0 text-m3-primary"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate text-sm font-medium text-m3-text">{item.name}</span>
                      <Badge variant="neutral">{typeLabel(item.type)}</Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption tabular-nums">
                      <span className="text-m3-secondary">
                        {t("trashPage.deletedAt")}: {formatDate(item.updatedAt, locale)}
                      </span>
                      <span className="text-m3-danger">
                        {t("trashPage.permanentDeletion")}: {formatDate(item.purgeAt, locale)}
                      </span>
                    </div>
                  </div>
                  {canRestore ? (
                    <div className="shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isRestoring}
                        icon={<RotateCcw className="h-3.5 w-3.5" />}
                        onClick={() => void restoreItem(item).catch(() => undefined)}
                      >
                        {t("trashPage.restore")}
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Surface>
      </div>
    </div>
  );
}
