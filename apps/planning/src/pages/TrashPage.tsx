/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Badge, Button, EmptyState, PageHeader, Spinner, useCan, useCanAny } from "@hosanna/ui";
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
          onAction={() => navigate(`${slugPrefix}/calendar`)}
        />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex w-full flex-1 flex-col p-4 sm:p-8">
        <PageHeader title={t("common.trash")} />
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
      <div className="flex w-full flex-1 flex-col p-4 sm:p-8">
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
    <div className="flex-1 overflow-y-auto p-6">
      <PageHeader title={t("common.trash")} description={t("trashPage.emptyDesc")} />
      <div className="overflow-x-auto rounded-xl border border-m3-border/40 bg-m3-card shadow-sm">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-m3-border bg-m3-sidebar/40">
              <th scope="col" className="text-label px-6 py-4">
                {t("common.name")}
              </th>
              <th scope="col" className="text-label px-6 py-4">
                {t("common.type")}
              </th>
              <th scope="col" className="text-label px-6 py-4">
                {t("trashPage.deletedAt")}
              </th>
              <th scope="col" className="text-label px-6 py-4">
                {t("trashPage.permanentDeletion")}
              </th>
              <th scope="col" className="text-label px-6 py-4 text-right">
                {t("common.action")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-m3-border/30 text-sm font-semibold">
            {items.map((item) => {
              const canRestore = item.type === "service" ? canRestoreService : canRestoreEvent;
              return (
                <tr
                  key={`${item.type}-${item.id}`}
                  className="transition-colors hover:bg-m3-hover/50"
                >
                  <td className="flex items-center gap-2.5 px-6 py-3">
                    {item.type === "service" ? (
                      <Calendar className="h-4 w-4 text-m3-primary" aria-hidden />
                    ) : (
                      <CalendarClock className="h-4 w-4 text-m3-primary" aria-hidden />
                    )}
                    <span className="truncate">{item.name}</span>
                  </td>
                  <td className="px-6 py-3">
                    <Badge variant="slate">{typeLabel(item.type)}</Badge>
                  </td>
                  <td className="px-6 py-3 font-medium text-m3-secondary">
                    {formatDate(item.updatedAt, locale)}
                  </td>
                  <td className="px-6 py-3 font-medium text-m3-danger">
                    {formatDate(item.purgeAt, locale)}
                  </td>
                  <td className="px-6 py-3 text-right">
                    {canRestore ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isRestoring}
                        icon={<RotateCcw className="h-3.5 w-3.5" />}
                        onClick={() => void restoreItem(item).catch(() => undefined)}
                      >
                        {t("trashPage.restore")}
                      </Button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
