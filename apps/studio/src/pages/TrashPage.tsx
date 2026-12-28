/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Button, Spinner, Badge, EmptyState, PageHeader, Surface, useAnyRole } from "@hosanna/ui";
import { useAuth } from "@/src/contexts/AuthContext";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { useI18n } from "@/src/lib/i18n";

import {
  FileMusic,
  Folder as FolderIcon,
  LibraryBig,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import React from "react";
import { useTrash } from "../hooks/useTrash";

const TYPE_ICONS: Record<string, React.ReactNode> = {
  folder: <FolderIcon className="w-4 h-4 text-amber-500" />,
  song: <FileMusic className="w-4 h-4 text-m3-primary" />,
  collection: <LibraryBig className="w-4 h-4 text-emerald-500" />,
};

function formatDate(iso: string | null, locale: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export const TrashPage: React.FC = () => {
  const { items, isLoading, restoreItem, isRestoring } = useTrash();
  const { t, locale } = useI18n();
  const { organization } = useAuth();
  const { navigate } = useAppNavigate();
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const { matched: canManageTrash, loading: roleLoading } = useAnyRole(
    "owner",
    "admin",
    "org.admin",
  );

  const typeLabel = (type: string): string =>
    type === "folder"
      ? t("common.folder")
      : type === "song"
        ? t("common.song")
        : t("common.collection");

  if (roleLoading || isLoading) {
    return (
      <div className="h-full flex items-center justify-center p-12">
        <Spinner label={t("trashPage.loading")} />
      </div>
    );
  }

  if (!canManageTrash) {
    return (
      <div className="flex-1 flex flex-col w-full mx-auto p-4 sm:p-8 max-w-7xl">
        <EmptyState
          icon={<ShieldAlert className="w-12 h-12 text-m3-primary opacity-40" />}
          title={t("routes.unauthorized.title")}
          description={t("routes.unauthorized.desc")}
          actionLabel={t("routes.unauthorized.goHomeBtn")}
          onAction={() => navigate(`${slugPrefix}/folders`)}
        />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex-1 flex flex-col w-full mx-auto p-4 sm:p-6 max-w-7xl space-y-6">
        <PageHeader title={t("sidebar.trash")} />
        <EmptyState
          icon={<Trash2 className="w-12 h-12 text-m3-primary opacity-40" />}
          title={t("trashPage.emptyTitle")}
          description={t("trashPage.emptyDesc")}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 p-4 sm:p-6 overflow-y-auto">
      <div className="space-y-6 max-w-7xl mx-auto">
        <PageHeader title={t("sidebar.trash")} />
        <Surface padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-m3-sidebar/40 border-b border-m3-border">
                  <th className="text-label py-3.5 px-4 sm:px-6">{t("common.name")}</th>
                  <th className="text-label py-3.5 px-4 sm:px-6 hidden sm:table-cell">
                    {t("common.type")}
                  </th>
                  <th className="text-label py-3.5 px-4 sm:px-6 hidden md:table-cell">
                    {t("trashPage.deletedAt")}
                  </th>
                  <th className="text-label py-3.5 px-4 sm:px-6 hidden md:table-cell">
                    {t("trashPage.permanentDeletion")}
                  </th>
                  <th className="text-label py-3.5 px-4 sm:px-6 text-right">
                    {t("common.action")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-m3-border/40 text-sm font-medium">
                {items.map((item) => (
                  <tr
                    key={`${item.type}-${item.id}`}
                    className="hover:bg-m3-hover/50 transition-colors"
                  >
                    <td className="py-3 px-4 sm:px-6">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {TYPE_ICONS[item.type]}
                        <span className="truncate font-medium text-m3-text">{item.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 sm:px-6 hidden sm:table-cell">
                      <Badge variant="neutral">{typeLabel(item.type)}</Badge>
                    </td>
                    <td className="py-3 px-4 sm:px-6 text-m3-secondary tabular-nums hidden md:table-cell">
                      {formatDate(item.updatedAt, locale)}
                    </td>
                    <td className="py-3 px-4 sm:px-6 text-m3-danger tabular-nums hidden md:table-cell">
                      {formatDate(item.purgeAt, locale)}
                    </td>
                    <td className="py-3 px-4 sm:px-6 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isRestoring}
                        icon={<RotateCcw className="w-3.5 h-3.5" />}
                        onClick={() => {
                          void restoreItem(item).catch(() => undefined);
                        }}
                      >
                        {t("trashPage.restore")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Surface>
      </div>
    </div>
  );
};
