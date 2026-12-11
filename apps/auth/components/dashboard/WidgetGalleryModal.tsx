"use client";

import { authDashboardRenderers } from "@/components/dashboard/registry";
import { WidgetPreviewProvider } from "@/components/dashboard/previewMock";
import { useI18n } from "@/lib/ui/i18n";
import { WidgetGallery } from "@hosanna/dashboard/react";
import type { DashboardLayout, WidgetDefinition } from "@hosanna/dashboard/core";
import type { SuiteCatalogApp } from "@hosanna/ui";
import type { ReactNode } from "react";

type WidgetGalleryModalProps = {
  isOpen: boolean;
  onClose: () => void;
  widgets: readonly WidgetDefinition[];
  draft: DashboardLayout | null;
  apps: readonly SuiteCatalogApp[];
  onAddWidget: (widgetId: string) => void;
};

export function WidgetGalleryModal(props: WidgetGalleryModalProps) {
  const { t } = useI18n();
  return (
    <WidgetGallery
      {...props}
      title={t("home.dashboard.gallery")}
      labels={{
        all: t("home.dashboard.allSections"),
        search: t("home.dashboard.searchWidgets"),
        noResults: t("home.dashboard.noMatchingWidgets"),
        description: t("home.dashboard.galleryDescription"),
        previewHint: t("home.dashboard.previewHint"),
        preview: t("home.dashboard.previewLabel"),
        close: t("home.dashboard.close"),
        add: t("home.dashboard.addWidget"),
        added: t("home.dashboard.added"),
      }}
      renderers={authDashboardRenderers}
      translate={(key) => t(key as Parameters<typeof t>[0])}
      renderPreview={(content: ReactNode, apps) => (
        <WidgetPreviewProvider apps={apps}>{content}</WidgetPreviewProvider>
      )}
    />
  );
}
