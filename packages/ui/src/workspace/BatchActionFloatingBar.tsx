// SPDX-License-Identifier: AGPL-3.0-only
import { Archive, Download, FolderInput, Printer, Trash2, X } from "lucide-react";
import React from "react";
import { Button } from "../primitives/Button";
import { sharedUiT, type Language } from "../utils/i18n";

export interface BatchActionFloatingBarProps {
  selectedCount: number;
  itemLabel?: string;
  selectedLabel?: string;
  onArchive?: () => void;
  onPrint?: () => void;
  onExport?: () => void;
  onMove?: () => void;
  onDelete?: () => void;
  onCancel: () => void;
  deleteLabel?: string;
  language?: Language;
}

export const BatchActionFloatingBar: React.FC<BatchActionFloatingBarProps> = ({
  selectedCount,
  itemLabel,
  selectedLabel,
  onArchive,
  onPrint,
  onExport,
  onMove,
  onDelete,
  onCancel,
  deleteLabel,
  language,
}) => {
  const t = sharedUiT(language);
  if (selectedCount <= 1) return null;
  const resolvedLabel =
    selectedLabel ??
    (itemLabel
      ? t("common.selectedItems", { count: selectedCount, item: itemLabel })
      : t("common.selectedCount", { count: selectedCount }));
  return (
    <div
      role="region"
      aria-label={resolvedLabel}
      className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 sm:gap-2 max-w-[calc(100vw-2rem)] overflow-x-auto bg-m3-card text-m3-text border border-m3-border rounded-[var(--radius-lg)] shadow-[var(--shadow-lg)] px-3 sm:px-4 py-2 sm:py-2.5 animate-in fade-in slide-in-from-bottom-4 duration-200"
    >
      <span className="text-label px-2 whitespace-nowrap tabular-nums">{resolvedLabel}</span>
      <div className="h-5 w-px shrink-0 bg-m3-border" aria-hidden="true" />
      {onMove && (
        <Button
          size="sm"
          variant="ghost"
          icon={<FolderInput className="w-4 h-4" />}
          onClick={onMove}
          className="text-m3-text hover:bg-m3-hover"
        >
          {t("songsPage.move")}
        </Button>
      )}
      {onPrint && (
        <Button
          size="sm"
          variant="ghost"
          icon={<Printer className="w-4 h-4" />}
          onClick={onPrint}
          className="text-m3-text hover:bg-m3-hover"
        >
          {t("common.print")}
        </Button>
      )}
      {onExport && (
        <Button
          size="sm"
          variant="ghost"
          icon={<Download className="w-4 h-4" />}
          onClick={onExport}
          className="text-m3-text hover:bg-m3-hover"
        >
          {t("common.export")}
        </Button>
      )}
      {onArchive && (
        <Button
          size="sm"
          variant="ghost"
          icon={<Archive className="w-4 h-4" />}
          onClick={onArchive}
          className="text-m3-text hover:bg-m3-hover"
        >
          {t("common.archive")}
        </Button>
      )}
      {onDelete && (
        <Button
          size="sm"
          variant="ghost"
          icon={<Trash2 className="w-4 h-4" />}
          onClick={onDelete}
          className="text-m3-danger hover:bg-m3-danger/10"
        >
          {deleteLabel ?? t("common.delete")}
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        icon={<X className="w-4 h-4" />}
        onClick={onCancel}
        className="text-m3-text hover:bg-m3-hover"
      >
        {t("common.cancel")}
      </Button>
    </div>
  );
};
