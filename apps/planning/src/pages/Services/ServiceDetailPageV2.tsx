/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { useI18n, type TranslateFn } from "@/src/lib/i18n";
import { parseRoles } from "@hosanna/auth";
import {
  ChordProRenderer,
  instrumentRegistry,
  parseCapoValue,
  parseChordPro,
  parseKeyShiftValue,
  resolveChords,
} from "@hosanna/chordpro";
import {
  AiProposalBanner,
  aiContextBridge,
  aiProposals,
  useServiceProposal,
} from "@hosanna/logos-ai";
import { ChordProPreviewSettings, usePreviewSettings, usePrint } from "@hosanna/print";
import {
  Badge,
  Button,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSurface,
  EmptyState,
  Input,
  Spinner,
  Tabs,
  useCan,
} from "@hosanna/ui";
import {
  attachClosestEdge,
  extractClosestEdge,
  type Edge,
} from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge";
import {
  draggable,
  dropTargetForElements,
  monitorForElements,
} from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { formatLongDate, groupAssignees } from "@hosanna/workspace-data";
import { filterSearchableSongsWithLiqe } from "@hosanna/workspace-data/search";
import type {
  AgendaEvent,
  Assignee,
  ResponsibilityCategory,
  Service,
  ServiceElement,
  TEventColor,
} from "@hosanna/workspace-data/types";
import {
  useAgenda,
  useAgendaNotifications,
  useFolders,
  useOrgSettings,
  useSearchableSongs,
  useService,
  useServices,
  useSong,
  useSongs,
} from "@hosanna/workspace-data/react";
import { AddResponsibilityModal, EditAssigneesModal } from "@/src/components/agenda/EventModals";
import { RemoveAssignmentModal } from "@/src/components/agenda/RemoveAssignmentModal";
import { ResponsibilitiesPanel } from "@/src/components/agenda/ResponsibilitiesPanel";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Clock,
  Edit3,
  ExternalLink,
  FileText,
  GripVertical,
  LayoutTemplate,
  Loader2,
  Megaphone,
  MessageSquare,
  MoreHorizontal,
  Music,
  PanelLeft,
  PanelRight,
  Pencil,
  Plus,
  Users,
  Printer,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings2,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useSync } from "../../contexts/SyncContext";
import { track } from "../../lib/posthog";
import {
  AnnouncementModal,
  CustomModal,
  MessageModal,
  ScriptureModal,
  WelcomeModal,
} from "@hosanna/ui";
import {
  elementsMatch,
  eventDefaultsForService,
  findLinkedEvent,
  formatClockDuration,
  insertServiceElement,
  moveServiceElement,
  parseDurationInput,
  patchServiceElement,
  removeServiceElement,
  reorderServiceElements,
  sortServiceElements,
  summarizeTiming,
  withPositions,
  type PlannerTab,
} from "../../utils/servicePlannerModel";
import { toDateKey } from "../../utils/serviceListModel";

type ModalType = "welcome" | "scripture" | "message" | "announcement" | "custom" | null;
type ElementType = ServiceElement["type"];
type SaveState = "idle" | "saving" | "saved" | "error";

const KNOWN_MODAL_TYPES: ElementType[] = [
  "welcome",
  "scripture",
  "message",
  "announcement",
  "custom",
];

const ELEMENT_TONE: Record<
  ElementType,
  { chip: string; icon: React.ComponentType<{ className?: string }> }
> = {
  song: { chip: "bg-m3-primary/12 text-m3-primary", icon: Music },
  welcome: { chip: "bg-sky-500/12 text-sky-700 dark:text-sky-400", icon: FileText },
  scripture: { chip: "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-400", icon: BookOpen },
  message: { chip: "bg-amber-500/12 text-amber-700 dark:text-amber-400", icon: MessageSquare },
  announcement: {
    chip: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
    icon: Megaphone,
  },
  custom: { chip: "bg-m3-hover text-m3-secondary", icon: FileText },
};

function elementLabel(type: string, t: TranslateFn): string {
  switch (type) {
    case "song":
      return t("serviceDetailPage.badgeSong");
    case "welcome":
      return t("serviceDetailPage.addWelcome");
    case "scripture":
      return t("serviceDetailPage.addScripture");
    case "message":
      return t("serviceDetailPage.addMessage");
    case "announcement":
      return t("serviceDetailPage.addAnnouncement");
    default:
      return t("serviceDetailPage.addCustom");
  }
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window === "undefined" ? false : window.matchMedia(query).matches,
  );

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);

  return matches;
}

function menuPosition(element: HTMLElement | null) {
  const rect = element?.getBoundingClientRect();
  if (!rect) return { x: 16, y: 16 };
  return { x: rect.right - 240, y: rect.bottom + 4 };
}

const SongPreview: React.FC<{ element: ServiceElement; chrome?: boolean }> = ({
  element,
  chrome = true,
}) => {
  const { t } = useI18n();
  const { data: selectedSong, isLoading } = useSong(element.songId ?? null);
  const [showSettings, setShowSettings] = useState(false);
  const deferredContent = useDeferredValue(selectedSong?.content || "");

  const parsed = useMemo(
    () => parseChordPro(deferredContent || selectedSong?.content || ""),
    [deferredContent, selectedSong?.content],
  );

  const directiveDefaults = useMemo(
    () => ({
      transposeVal: parseKeyShiftValue(parsed.metadata.keyShift),
      capoVal: parseCapoValue(parsed.metadata.capo),
    }),
    [parsed.metadata.keyShift, parsed.metadata.capo],
  );

  const { settings, updateSetting, resetSettings } = usePreviewSettings(
    element.songId,
    directiveDefaults,
  );

  const supportsCapo = instrumentRegistry.get(settings.instrument)?.supportsCapo ?? false;

  const { capoLabel } = useMemo(
    () =>
      resolveChords({
        chords: [],
        key: parsed.metadata.key,
        keyShift: settings.transposeVal,
        capo: settings.capoVal,
        instrument: settings.instrument,
      }),
    [parsed.metadata.key, settings.transposeVal, settings.capoVal, settings.instrument],
  );

  const transformedSong = useMemo(() => {
    const delta = settings.transposeVal - (supportsCapo ? settings.capoVal : 0);
    let transformed = parsed.transpose(delta).instrument(settings.instrument);
    if (!settings.showChords) transformed = transformed.removeChords(true);
    return transformed;
  }, [
    parsed,
    settings.instrument,
    settings.showChords,
    settings.transposeVal,
    settings.capoVal,
    supportsCapo,
  ]);

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner size="md" />
      </div>
    );
  }

  if (!selectedSong) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-center text-sm font-medium text-m3-danger">
        {t("serviceDetailPage.songNotFound")}
      </div>
    );
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {chrome && (
        <>
          <div className="flex h-10 shrink-0 items-center justify-between border-b border-m3-border bg-m3-sidebar/50 px-3">
            <span className="text-label flex items-center gap-1.5">
              <LayoutTemplate className="h-3 w-3" aria-hidden="true" />
              {t("serviceDetailPage.previewTitle")}
            </span>
            <button
              type="button"
              aria-pressed={showSettings}
              aria-label={t("serviceDetailPage.readingSettings")}
              onClick={() => setShowSettings((current) => !current)}
              className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                showSettings
                  ? "bg-m3-primary/10 text-m3-primary"
                  : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <ChordProPreviewSettings
            isOpen={showSettings}
            settings={settings}
            updateSetting={updateSetting}
            resetSettings={resetSettings}
            supportsCapo={supportsCapo}
          />
        </>
      )}

      <div
        role="presentation"
        className="hosanna-sheet custom-scrollbar relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-m3-card p-2"
        onClick={() => showSettings && setShowSettings(false)}
      >
        <ChordProRenderer
          song={transformedSong}
          fontSize={settings.fontSize}
          showDiagrams={settings.showDiagrams}
          capoLabel={capoLabel}
        />
      </div>
    </div>
  );
};

interface LibraryRowProps {
  song: { id: string; title: string; artist?: string; song_number?: number | null };
  meta?: { key?: string; tempo?: string };
  countInService: number;
  isPending: boolean;
  canEdit: boolean;
  onAdd: (songId: string) => void;
}

const LibraryRow: React.FC<LibraryRowProps> = ({
  song,
  meta,
  countInService,
  isPending,
  canEdit,
  onAdd,
}) => {
  const { t } = useI18n();
  const rowRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const element = rowRef.current;
    if (!element) return;

    return draggable({
      element,
      getInitialData: () => ({ type: "library-song", songId: song.id }),
      onDragStart: () => setIsDragging(true),
      onDrop: () => setIsDragging(false),
    });
  }, [song.id]);

  return (
    <div
      ref={rowRef}
      className={`flex min-h-14 items-center gap-2 px-3 py-2 transition-colors hover:bg-m3-hover ${
        isDragging ? "opacity-40" : "opacity-100"
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-m3-text">{song.title}</p>
        <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
          <p className="truncate text-xs text-m3-secondary">{song.artist || "—"}</p>
          {meta?.key && (
            <span className="shrink-0 rounded-sm bg-m3-sidebar px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-m3-secondary">
              {meta.key}
            </span>
          )}
          {meta?.tempo && (
            <span className="shrink-0 text-[10px] font-medium tabular-nums text-m3-secondary">
              {t("serviceDetailV2.libraryTempo", { tempo: meta.tempo })}
            </span>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {countInService > 0 && (
          <span className="rounded-sm bg-m3-success/10 px-1.5 py-0.5 text-[10px] font-semibold text-m3-success tabular-nums">
            {t("serviceDetailPage.inService", { count: countInService })}
          </span>
        )}
        <button
          type="button"
          onClick={() => onAdd(song.id)}
          disabled={isPending || !canEdit}
          aria-label={t("serviceDetailV2.addSongNamed", { title: song.title })}
          className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-md bg-m3-primary/10 text-m3-primary transition-colors hover:bg-m3-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
};

interface OrderRowProps {
  element: ServiceElement;
  index: number;
  total: number;
  selected: boolean;
  songMeta?: { artist?: string; key?: string; tempo?: string };
  songMissing: boolean;
  canEdit: boolean;
  onSelect: () => void;
  onMove: (direction: -1 | 1) => void;
  onEdit: () => void;
  onInsertAfter: (position: { x: number; y: number }) => void;
  onRemove: () => void;
  onRestoreSong: (songId: string) => Promise<void>;
  onAnnounceMove: (position: number) => void;
}

const OrderRow: React.FC<OrderRowProps> = ({
  element,
  index,
  total,
  selected,
  songMeta,
  songMissing,
  canEdit,
  onSelect,
  onMove,
  onEdit,
  onInsertAfter,
  onRemove,
  onRestoreSong,
  onAnnounceMove,
}) => {
  const { t } = useI18n();
  const rowRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [closestEdge, setClosestEdge] = useState<Edge | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ x: 16, y: 16 });
  const [isRestoring, setIsRestoring] = useState(false);

  const tone = ELEMENT_TONE[element.type] ?? ELEMENT_TONE.custom;
  const Icon = tone.icon;
  const duration = Math.max(0, Number(element.duration || 0));

  useEffect(() => {
    const row = rowRef.current;
    const handle = handleRef.current;
    if (!row) return;

    const cleanupDraggable = draggable({
      element: row,
      dragHandle: handle ?? undefined,
      getInitialData: () => ({ type: "service-element", elementId: element.id, index }),
      onDragStart: () => setIsDragging(true),
      onDrop: () => {
        setIsDragging(false);
        setClosestEdge(null);
      },
    });

    const cleanupDropTarget = dropTargetForElements({
      element: row,
      getData: ({ input, element: target }) => {
        const data = { type: "service-element", elementId: element.id, index };
        return attachClosestEdge(data, {
          input,
          element: target,
          allowedEdges: ["top", "bottom"],
        });
      },
      canDrop: ({ source }) =>
        source.data.type === "library-song" ||
        (source.data.type === "service-element" && source.data.elementId !== element.id),
      onDragEnter: (args) => setClosestEdge(extractClosestEdge(args.self.data)),
      onDrag: (args) => setClosestEdge(extractClosestEdge(args.self.data)),
      onDragLeave: () => setClosestEdge(null),
      onDrop: () => setClosestEdge(null),
    });

    return () => {
      cleanupDraggable();
      cleanupDropTarget();
    };
  }, [element.id, index]);

  const openMenu = () => {
    setMenuPos(menuPosition(menuButtonRef.current));
    setMenuOpen(true);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!canEdit || !event.altKey) return;
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    const direction = event.key === "ArrowUp" ? -1 : 1;
    const target = index + direction;
    if (target < 0 || target >= total) return;
    event.preventDefault();
    onMove(direction);
    onAnnounceMove(target + 1);
  };

  return (
    <div
      ref={rowRef}
      className={`group relative flex flex-col transition-colors ${
        isDragging ? "opacity-40" : "opacity-100"
      } ${selected ? "bg-m3-primary/5" : "hover:bg-m3-hover/60"} ${
        closestEdge === "top"
          ? "shadow-[inset_0_2px_0_var(--m3-primary)]"
          : closestEdge === "bottom"
            ? "shadow-[inset_0_-2px_0_var(--m3-primary)]"
            : ""
      }`}
    >
      <div className="flex items-center gap-2 px-2 py-2.5 sm:gap-3 sm:px-3">
        <button
          ref={handleRef}
          type="button"
          disabled={!canEdit}
          className="shrink-0 cursor-grab touch-none rounded-md p-1.5 text-m3-secondary hover:bg-m3-hover hover:text-m3-text active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
          title={t("serviceDetailPage.dragToReorder")}
          aria-label={t("serviceDetailV2.dragItem", {
            title: element.title || elementLabel(element.type, t),
          })}
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>

        <span
          aria-hidden="true"
          className="w-5 shrink-0 text-center text-xs font-semibold tabular-nums text-m3-secondary"
        >
          {index + 1}
        </span>

        <span
          aria-hidden="true"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone.chip}`}
        >
          <Icon className="h-4 w-4" />
        </span>

        <button
          type="button"
          onClick={onSelect}
          onKeyDown={handleKeyDown}
          aria-pressed={selected}
          className="min-w-0 flex-1 cursor-pointer rounded-md text-left select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
        >
          <span className="block truncate text-sm font-medium text-m3-text">
            {element.title || t("serviceDetailPage.untitledElement")}
          </span>
          <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`rounded-sm px-1.5 py-0.5 text-[10px] font-semibold ${tone.chip}`}>
              {elementLabel(element.type, t)}
            </span>
            {duration > 0 ? (
              <span className="text-[11px] font-semibold tabular-nums text-m3-secondary">
                {formatClockDuration(duration)}
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-m3-secondary">
                {t("serviceDetailV2.noDuration")}
              </span>
            )}
            {element.type === "song" && songMeta?.artist && (
              <span className="truncate text-[11px] font-medium text-m3-secondary">
                {songMeta.artist}
              </span>
            )}
            {element.type === "song" && songMeta?.key && (
              <span className="text-[11px] font-medium tabular-nums text-m3-secondary">
                {songMeta.key}
              </span>
            )}
            {element.type === "song" && songMeta?.tempo && (
              <span className="text-[11px] font-medium tabular-nums text-m3-secondary">
                {t("serviceDetailV2.libraryTempo", { tempo: songMeta.tempo })}
              </span>
            )}
            {element.passage && (
              <span className="truncate text-[11px] font-medium text-m3-secondary">
                {element.passage}
              </span>
            )}
          </span>
          {element.content && element.type !== "song" && (
            <span className="mt-0.5 block truncate text-xs text-m3-secondary">
              {element.content}
            </span>
          )}
          {element.notes && (
            <span className="mt-1 flex min-w-0 items-center gap-1.5">
              <StickyNote className="h-3 w-3 shrink-0 text-m3-secondary" aria-hidden="true" />
              <span className="truncate text-xs italic text-m3-secondary">{element.notes}</span>
            </span>
          )}
        </button>

        <div className="hidden shrink-0 flex-col items-center sm:flex">
          <button
            type="button"
            onClick={() => {
              onMove(-1);
              onAnnounceMove(index);
            }}
            disabled={!canEdit || index === 0}
            className="cursor-pointer rounded-md p-1 text-m3-secondary transition-colors hover:bg-m3-primary/10 hover:text-m3-primary disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-m3-secondary"
            title={t("serviceDetailPage.moveUp")}
            aria-label={t("serviceDetailPage.moveUp")}
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              onMove(1);
              onAnnounceMove(index + 2);
            }}
            disabled={!canEdit || index === total - 1}
            className="cursor-pointer rounded-md p-1 text-m3-secondary transition-colors hover:bg-m3-primary/10 hover:text-m3-primary disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-m3-secondary"
            title={t("serviceDetailPage.moveDown")}
            aria-label={t("serviceDetailPage.moveDown")}
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onSelect}
            className={`cursor-pointer rounded-md p-2 transition-colors ${
              selected
                ? "bg-m3-primary/10 text-m3-primary"
                : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
            }`}
            title={t("serviceDetailV2.openInspector")}
            aria-label={t("serviceDetailV2.openInspector")}
            aria-pressed={selected}
          >
            <PanelRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={openMenu}
            className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
            aria-label={t("serviceDetailV2.itemActions", {
              title: element.title || elementLabel(element.type, t),
            })}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {songMissing && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-m3-warning/30 bg-m3-warning/10 px-3 py-2">
          <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-m3-warning">
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t("serviceDetailPage.songDeletedHint")}
          </span>
          <div className="flex items-center gap-1.5">
            {element.songId && (
              <button
                type="button"
                disabled={isRestoring || !canEdit}
                onClick={async () => {
                  if (!element.songId) return;
                  setIsRestoring(true);
                  try {
                    await onRestoreSong(element.songId);
                  } finally {
                    setIsRestoring(false);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-m3-warning/15 px-2 py-1 text-[10px] font-semibold text-m3-warning transition-colors hover:bg-m3-warning/25 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isRestoring ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                )}
                {t("serviceDetailPage.restoreSong")}
              </button>
            )}
            <button
              type="button"
              disabled={!canEdit}
              onClick={onRemove}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-m3-danger/10 px-2 py-1 text-[10px] font-semibold text-m3-danger transition-colors hover:bg-m3-danger/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              {t("serviceDetailPage.removeFromPlan")}
            </button>
          </div>
        </div>
      )}

      {menuOpen && (
        <ContextMenuSurface
          x={menuPos.x}
          y={menuPos.y}
          onClose={() => setMenuOpen(false)}
          ariaLabel={t("serviceDetailV2.itemActions", {
            title: element.title || elementLabel(element.type, t),
          })}
        >
          <div className="px-3 py-1.5 text-label truncate">
            {element.title || t("serviceDetailPage.untitledElement")}
          </div>
          <ContextMenuItem
            disabled={!canEdit}
            onClick={() => {
              setMenuOpen(false);
              onSelect();
            }}
          >
            <PanelRight className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            {t("serviceDetailV2.openInspector")}
          </ContextMenuItem>
          {element.type !== "song" && (
            <ContextMenuItem
              disabled={!canEdit}
              onClick={() => {
                setMenuOpen(false);
                onEdit();
              }}
            >
              <Edit3 className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("serviceDetailPage.editElement")}
            </ContextMenuItem>
          )}
          <ContextMenuItem
            disabled={!canEdit}
            onClick={() => {
              setMenuOpen(false);
              onInsertAfter(menuPosition(menuButtonRef.current));
            }}
          >
            <Plus className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            {t("serviceDetailV2.insertAfter")}
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem
            disabled={!canEdit || index === 0}
            onClick={() => {
              onMove(-1);
              onAnnounceMove(index);
            }}
          >
            <ArrowUp className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            {t("serviceDetailPage.moveUp")}
          </ContextMenuItem>
          <ContextMenuItem
            disabled={!canEdit || index === total - 1}
            onClick={() => {
              onMove(1);
              onAnnounceMove(index + 2);
            }}
          >
            <ArrowDown className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            {t("serviceDetailPage.moveDown")}
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem
            disabled={!canEdit}
            className="font-semibold text-m3-danger hover:bg-m3-danger/10 focus-visible:bg-m3-danger/10"
            onClick={() => {
              setMenuOpen(false);
              onRemove();
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {t("serviceDetailPage.removeElement")}
          </ContextMenuItem>
        </ContextMenuSurface>
      )}
    </div>
  );
};

const ReadingStage: React.FC<{
  elements: ServiceElement[];
  activeId: string | null;
  onSelect: (element: ServiceElement) => void;
}> = ({ elements, activeId, onSelect }) => {
  const { t } = useI18n();
  const activeIndex = Math.max(
    0,
    elements.findIndex((element) => element.id === activeId),
  );
  const current = elements[activeIndex];
  const next = elements[activeIndex + 1];

  if (!current) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-center">
        <p className="text-muted">{t("serviceDetailPage.readingEmpty")}</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-m3-card md:flex-row">
      <div className="flex max-h-36 min-h-0 shrink-0 flex-col border-b border-m3-border bg-m3-sidebar/30 md:h-full md:max-h-none md:w-72 md:border-b-0 md:border-r lg:w-80">
        <div className="hidden h-11 shrink-0 items-center justify-between border-b border-m3-border px-4 md:flex">
          <span className="text-label">{t("serviceDetailPage.serviceOrder")}</span>
          <span className="text-caption">{t("serviceDetailPage.readingKeys")}</span>
        </div>
        <div
          className="custom-scrollbar flex min-h-0 flex-1 gap-1 overflow-x-auto p-2 md:flex-col md:overflow-y-auto"
          role="listbox"
          aria-label={t("serviceDetailPage.serviceOrder")}
        >
          {elements.map((element, index) => {
            const selected = element.id === current.id;
            return (
              <button
                key={element.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => onSelect(element)}
                className={`flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-md px-3 text-left transition-colors md:w-full ${
                  selected ? "bg-m3-primary/10 text-m3-primary" : "text-m3-text hover:bg-m3-hover"
                }`}
              >
                <span className="w-4 shrink-0 text-[11px] font-semibold tabular-nums text-m3-secondary">
                  {index + 1}
                </span>
                <span className="truncate text-sm font-medium">
                  {element.title || t("serviceDetailPage.untitledElement")}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 items-end justify-between gap-4 border-b border-m3-border px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="text-caption">
              {t("serviceDetailPage.nowLabel")} · {elementLabel(current.type, t)}
            </p>
            <h2 className="text-title truncate">{current.title}</h2>
          </div>
          {next && (
            <p className="max-w-[46%] shrink-0 truncate text-right text-caption">
              <span className="font-semibold text-m3-text">{t("serviceDetailPage.nextLabel")}</span>
              {" · "}
              {next.title}
            </p>
          )}
        </div>
        {current.notes && (
          <p className="shrink-0 border-b border-m3-warning/20 bg-m3-warning/10 px-4 py-2 text-sm text-m3-text sm:px-6">
            {current.notes}
          </p>
        )}
        <div className="min-h-0 flex-1 overflow-hidden overscroll-contain">
          {current.type === "song" ? (
            <SongPreview element={current} chrome={false} />
          ) : (
            <div className="custom-scrollbar h-full min-h-0 overflow-y-auto overscroll-contain px-5 py-8 sm:px-10">
              {current.passage && (
                <p className="mb-4 text-sm font-semibold text-m3-primary">{current.passage}</p>
              )}
              <div className="font-lyric max-w-2xl whitespace-pre-wrap text-[1.35rem] leading-snug text-m3-text sm:text-[1.6rem]">
                {current.content || t("serviceDetailPage.noContent")}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface EventDraft {
  title: string;
  type: string;
  date: string;
  time: string;
  durationMinutes: string;
  location: string;
  notes: string;
  color: TEventColor;
}

function eventToDraft(event: AgendaEvent): EventDraft {
  return {
    title: event.title,
    type: event.type,
    date: toDateKey(event.date),
    time: event.time,
    durationMinutes: String(event.durationMinutes),
    location: event.location ?? "",
    notes: event.notes ?? "",
    color: event.color ?? "blue",
  };
}

const EVENT_COLOR_CLASSES: Record<TEventColor, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  yellow: "bg-amber-400",
  purple: "bg-purple-500",
  orange: "bg-orange-500",
  gray: "bg-neutral-500",
};

interface EventTabProps {
  service: Service;
  event: AgendaEvent | null;
  canEditEvent: boolean;
  canCreateEvent: boolean;
  isCreating: boolean;
  creatingEventLabel: string;
  onCreate: () => Promise<void>;
  onSave: (draft: EventDraft) => Promise<void>;
  onOpenInEvents: () => void;
}

const EventTab: React.FC<EventTabProps> = ({
  service,
  event,
  canEditEvent,
  canCreateEvent,
  isCreating,
  creatingEventLabel,
  onCreate,
  onSave,
  onOpenInEvents,
}) => {
  const { t } = useI18n();
  const eventKey = event ? `${event.id}:${event.updatedAt ?? ""}` : null;
  const [syncedKey, setSyncedKey] = useState(eventKey);
  const [draft, setDraft] = useState<EventDraft | null>(() => (event ? eventToDraft(event) : null));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (eventKey !== syncedKey) {
    setSyncedKey(eventKey);
    setDraft(event ? eventToDraft(event) : null);
    setError(null);
  }

  if (!event || !draft) {
    return (
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto w-full max-w-3xl">
          <EmptyState
            icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
            title={t("serviceDetailV2.eventMissingTitle")}
            description={t("serviceDetailV2.eventMissingDesc")}
            actionLabel={
              isCreating
                ? creatingEventLabel
                : canCreateEvent
                  ? t("serviceDetailV2.eventCreate")
                  : undefined
            }
            onAction={
              canCreateEvent && !isCreating
                ? () => {
                    void onCreate();
                  }
                : undefined
            }
          >
            <p className="max-w-md text-xs text-m3-secondary">
              {t("serviceDetailV2.eventCreateHint")}
            </p>
            {!canCreateEvent && (
              <p className="mt-3 max-w-md text-xs font-medium text-m3-warning">
                {t("serviceDetailV2.eventCreateBlocked")}
              </p>
            )}
          </EmptyState>
        </div>
      </div>
    );
  }

  const update = (patch: Partial<EventDraft>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));

  const handleSave = async () => {
    if (!draft) return;
    if (!draft.title.trim()) {
      setError(t("serviceDetailV2.eventTitleRequired"));
      return;
    }
    const minutes = Number(draft.durationMinutes);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      setError(t("serviceDetailV2.eventDurationInvalid"));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave({ ...draft, title: draft.title.trim() });
    } catch {
      setError(t("serviceDetailV2.eventSaveError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-title">{t("serviceDetailV2.eventTitle")}</h2>
            <p className="text-muted mt-0.5">{t("serviceDetailV2.eventDesc")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenInEvents}
              icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {t("serviceDetailV2.eventOpenInEvents")}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!canEditEvent || saving}
              onClick={() => void handleSave()}
              icon={
                saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )
              }
            >
              {saving ? t("serviceDetailV2.eventSaving") : t("common.save")}
            </Button>
          </div>
        </div>

        <div className="surface p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-m3-border pb-3">
            <Badge variant="accent">{t("serviceDetailV2.eventLinked")}</Badge>
            <p className="text-caption">{service.name}</p>
          </div>

          {!canEditEvent && (
            <p className="mt-3 text-xs font-medium text-m3-warning">
              {t("serviceDetailV2.eventReadOnly")}
            </p>
          )}

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Input
                label={t("serviceDetailV2.eventTitleLabel")}
                value={draft.title}
                onChange={(changeEvent) => update({ title: changeEvent.target.value })}
                disabled={!canEditEvent}
              />
            </div>
            <Input
              label={t("serviceDetailV2.eventTypeLabel")}
              value={draft.type}
              onChange={(changeEvent) => update({ type: changeEvent.target.value })}
              disabled={!canEditEvent}
            />
            <Input
              label={t("serviceDetailV2.eventDateLabel")}
              type="date"
              value={draft.date}
              onChange={(changeEvent) => update({ date: changeEvent.target.value })}
              disabled={!canEditEvent}
            />
            <Input
              label={t("serviceDetailV2.eventTimeLabel")}
              type="time"
              value={draft.time}
              onChange={(changeEvent) => update({ time: changeEvent.target.value })}
              disabled={!canEditEvent}
            />
            <Input
              label={t("serviceDetailV2.eventDurationLabel")}
              type="number"
              min={5}
              step={5}
              value={draft.durationMinutes}
              onChange={(changeEvent) => update({ durationMinutes: changeEvent.target.value })}
              disabled={!canEditEvent}
            />
            <div className="sm:col-span-2">
              <Input
                label={t("serviceDetailV2.eventLocationLabel")}
                value={draft.location}
                onChange={(changeEvent) => update({ location: changeEvent.target.value })}
                disabled={!canEditEvent}
              />
            </div>
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label className="text-label ml-0.5" htmlFor="service-event-notes">
                {t("serviceDetailV2.eventNotesLabel")}
              </label>
              <textarea
                id="service-event-notes"
                rows={4}
                value={draft.notes}
                onChange={(changeEvent) => update({ notes: changeEvent.target.value })}
                disabled={!canEditEvent}
                className="min-h-24 w-full resize-y rounded-md border border-m3-border bg-m3-card px-3 py-2 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60"
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
              <span className="text-label">{t("serviceDetailV2.eventColorLabel")}</span>
              {(Object.keys(EVENT_COLOR_CLASSES) as TEventColor[]).map((color) => (
                <button
                  key={color}
                  type="button"
                  disabled={!canEditEvent}
                  aria-label={t("serviceDetailV2.eventColorOption", { color })}
                  aria-pressed={draft.color === color}
                  onClick={() => update({ color })}
                  className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    draft.color === color ? "border-m3-text" : "border-transparent"
                  }`}
                >
                  <span className={`h-5 w-5 rounded-full ${EVENT_COLOR_CLASSES[color]}`} />
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-xs font-semibold text-m3-danger">
              {error}
            </p>
          )}
          <p className="mt-4 border-t border-m3-border pt-3 text-caption">
            {t("serviceDetailV2.eventDateSyncHint")}
          </p>
        </div>
      </div>
    </div>
  );
};

export const ServiceDetailPageV2: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { navigate } = useAppNavigate();
  const { t } = useI18n();
  const { user, organization } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: service, isLoading, isError } = useService(id || null);
  const { updateElements, updateService } = useServices();
  const { songsQuery, restoreSong } = useSongs();
  const { foldersQuery } = useFolders();
  const agenda = useAgenda();
  const { showToast, syncStatus } = useSync();
  const { settings: orgSettings } = useOrgSettings();
  const { printService } = usePrint();
  const { granted: canUpdateService } = useCan("service.update");
  const { granted: canCreateEvent } = useCan("agenda.create");
  const { granted: canUpdateEvent } = useCan("agenda.update");

  const rawTab = searchParams.get("tab");
  const tab: PlannerTab = rawTab === "responsibilities" || rawTab === "event" ? rawTab : "service";

  const setTab = (next: PlannerTab) => {
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        if (next === "service") params.delete("tab");
        else params.set("tab", next);
        return params;
      },
      { replace: true },
    );
  };

  const [elements, setElements] = useState<ServiceElement[]>([]);
  const elementsRef = useRef<ServiceElement[]>([]);
  const [generalNotes, setGeneralNotes] = useState("");
  const [notesOpen, setNotesOpen] = useState(false);
  const [isEditingGeneralNotes, setIsEditingGeneralNotes] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [appliedUpdatedAt, setAppliedUpdatedAt] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [editingElement, setEditingElement] = useState<ServiceElement | null>(null);
  const [insertAfterId, setInsertAfterId] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addMenu, setAddMenu] = useState<{ afterId: string | null; x: number; y: number } | null>(
    null,
  );
  const [librarySearch, setLibrarySearch] = useState("");
  const [pendingSongIds, setPendingSongIds] = useState<Record<string, number>>({});
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isWide = useMediaQuery("(min-width: 1280px)");
  const [libraryOpen, setLibraryOpen] = useState(() =>
    typeof window === "undefined" ? true : window.matchMedia("(min-width: 1280px)").matches,
  );
  const [inspectorOpen, setInspectorOpen] = useState(() =>
    typeof window === "undefined" ? true : window.matchMedia("(min-width: 1280px)").matches,
  );
  const [readingMode, setReadingMode] = useState(false);
  const [readingRoleApplied, setReadingRoleApplied] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [isDropTargetActive, setIsDropTargetActive] = useState(false);
  const dropContainerRef = useRef<HTMLDivElement>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);

  const [pendingResponsibilityRemoval, setPendingResponsibilityRemoval] = useState<
    | { kind: "responsibility"; respId: string }
    | { kind: "assignees"; respId: string; next: Assignee[]; removed: Assignee[] }
    | null
  >(null);
  const [isAddingResponsibility, setIsAddingResponsibility] = useState(false);
  const [editingAssigneesFor, setEditingAssigneesFor] = useState<string | null>(null);
  const [isRemovingAssignment, setIsRemovingAssignment] = useState(false);

  const stagedProposal = useServiceProposal(id);

  const allFolders = useMemo(() => foldersQuery.data?.folders || [], [foldersQuery.data?.folders]);
  const allSongs = useMemo(() => songsQuery.data?.songs || [], [songsQuery.data?.songs]);
  const { searchableSongs } = useSearchableSongs(allFolders);

  const songById = useMemo(() => new Map(allSongs.map((song) => [song.id, song])), [allSongs]);
  const songMetaById = useMemo(() => {
    const map = new Map<string, { key?: string; tempo?: string }>();
    for (const song of searchableSongs) {
      map.set(song.id, {
        key: song.key || song.originalKey || undefined,
        tempo: song.tempo ? String(song.tempo) : undefined,
      });
    }
    return map;
  }, [searchableSongs]);

  const linkedEvent = useMemo(
    () => (service ? findLinkedEvent(service.id, agenda.events, service.date) : null),
    [service, agenda.events],
  );

  const categoriesById = useMemo(() => {
    const map: Record<string, ResponsibilityCategory> = {};
    for (const category of agenda.categories) map[category.id] = category;
    return map;
  }, [agenda.categories]);

  const reachableMemberIds = useMemo(() => {
    const ids = new Set<string>();
    for (const member of organization?.members ?? []) {
      if (member.userId) ids.add(member.id);
    }
    return ids;
  }, [organization?.members]);

  const isReachable = useMemo(
    () => (memberId: string) => reachableMemberIds.has(memberId),
    [reachableMemberIds],
  );

  const notifications = useAgendaNotifications({
    event: linkedEvent ?? undefined,
    store: agenda,
    categoriesById,
  });

  const sortedServiceElements = useMemo(
    () => sortServiceElements(service?.elements ?? []),
    [service?.elements],
  );

  const dirty = useMemo(() => {
    const notesDirty = generalNotes !== (service?.notes ?? "");
    return !elementsMatch(elements, sortedServiceElements) || notesDirty;
  }, [elements, sortedServiceElements, generalNotes, service?.notes]);
  if (service && !activeModal && service.updatedAt !== appliedUpdatedAt) {
    setAppliedUpdatedAt(service.updatedAt);
    if (!hydrated || !dirty) {
      setHydrated(true);
      setElements(sortedServiceElements);
      if (!isEditingGeneralNotes) setGeneralNotes(service.notes || "");
    }
  }

  useEffect(() => {
    elementsRef.current = elements;
  }, [elements]);

  useEffect(() => {
    if (!service) {
      aiContextBridge.setService(null);
      return;
    }
    aiContextBridge.setService({
      serviceId: service.id,
      title: service.name,
      elements,
      updatedAt: service.updatedAt,
      notes: generalNotes,
      date:
        typeof service.date === "string"
          ? service.date
          : service.date
            ? new Date(service.date).toISOString()
            : undefined,
    });
    return () => aiContextBridge.setService(null);
  }, [service, elements, generalNotes]);

  if (!readingRoleApplied && user?.role) {
    setReadingRoleApplied(true);
    if (parseRoles(user.roles ?? user.role).includes("music.contributor")) {
      setReadingMode(true);
    }
  }

  useEffect(() => {
    if (!orgSettings.services.autoSave || !service || isEditingGeneralNotes) return;
    if (generalNotes === (service.notes || "")) return;
    const timer = setTimeout(async () => {
      try {
        await updateService({
          id: service.id,
          data: { name: service.name, notes: generalNotes, updatedAt: service.updatedAt },
        });
      } catch {
        setSaveState("error");
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [generalNotes, orgSettings.services.autoSave, service, isEditingGeneralNotes, updateService]);

  useEffect(() => {
    if (orgSettings.services.autoSave || !dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [orgSettings.services.autoSave, dirty]);

  const commitElements = async (
    next: ServiceElement[],
    fallback: ServiceElement[] = elementsRef.current,
  ): Promise<boolean> => {
    if (!service) return false;
    const positioned = withPositions(next);
    setElements(positioned);
    elementsRef.current = positioned;

    if (!orgSettings.services.autoSave) return true;
    setSaveState("saving");
    try {
      await updateElements({
        serviceId: service.id,
        data: { elements: positioned, updatedAt: service.updatedAt },
      });
      setSaveState("saved");
      return true;
    } catch (error) {
      setElements(fallback);
      elementsRef.current = fallback;
      setSaveState("error");
      showToast(
        t("serviceDetailPage.serviceSaveError", {
          error: (error as { message?: string | null })?.message || "Save error",
        }),
        "error",
      );
      return false;
    }
  };

  const acceptStagedProposal = () => {
    if (!stagedProposal?.elements) return;
    const next = stagedProposal.elements.map((element, index) => ({
      ...element,
      title: element.title ?? "",
      position: element.position ?? index,
    })) as ServiceElement[];
    setElements(next);
    elementsRef.current = next;
    if (stagedProposal.notes != null) setGeneralNotes(stagedProposal.notes);
    aiProposals.resolve(stagedProposal.key, "accepted");
    showToast(t("ai.chat.appliedToEditor"), "success");
  };

  const declineStagedProposal = () => {
    if (stagedProposal) aiProposals.resolve(stagedProposal.key);
  };

  const selectedElement = useMemo(
    () => elements.find((element) => element.id === selectedId) ?? null,
    [elements, selectedId],
  );

  const newGenericInitial = useMemo(() => {
    if (editingElement) {
      return {
        title: editingElement.title,
        content: editingElement.content || "",
        passage: editingElement.passage || "",
        notes: editingElement.notes || "",
        duration: Number(editingElement.duration || 0),
      };
    }
    return {
      title: "",
      content: "",
      passage: "",
      notes: "",
      duration: orgSettings.services.songDuration,
    };
  }, [editingElement, orgSettings.services.songDuration]);

  const newMessageInitial = useMemo(() => {
    if (editingElement) return newGenericInitial;
    return { ...newGenericInitial, duration: orgSettings.services.sermonDuration };
  }, [editingElement, newGenericInitial, orgSettings.services.sermonDuration]);

  const timing = useMemo(
    () =>
      summarizeTiming(elements, {
        startTime: linkedEvent?.time ?? null,
        eventMinutes: linkedEvent?.durationMinutes ?? 0,
      }),
    [elements, linkedEvent],
  );

  const songCountById = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const element of elements) {
      if (element.type === "song" && element.songId) {
        counts[element.songId] = (counts[element.songId] || 0) + 1;
      }
    }
    return counts;
  }, [elements]);

  const filteredLibrarySongs = useMemo(() => {
    let matchedIds: Set<string> | null = null;
    if (librarySearch.trim()) {
      const matches = filterSearchableSongsWithLiqe(searchableSongs, librarySearch);
      matchedIds = new Set(matches.map((song) => song.id));
    }
    return allSongs
      .filter((song) => matchedIds === null || matchedIds.has(song.id))
      .sort((a, b) => (a.title || "").localeCompare(b.title || ""));
  }, [allSongs, searchableSongs, librarySearch]);

  const syncStatusMeta = {
    synced: { label: t("misc.syncStatus.synced") },
    syncing: { label: t("misc.syncStatus.syncing") },
    error: { label: t("misc.syncStatus.error") },
    offline: { label: t("misc.syncStatus.offline") },
    org_required: { label: t("misc.syncStatus.orgRequired") },
    local_only: { label: t("misc.syncStatus.local_only") },
  } as const;
  const syncMeta = syncStatusMeta[syncStatus] ?? syncStatusMeta.local_only;

  useEffect(() => {
    const element = dropContainerRef.current;
    if (!element) return;
    return dropTargetForElements({
      element,
      canDrop: ({ source }) => source.data.type === "library-song",
      onDragEnter: () => setIsDropTargetActive(true),
      onDragLeave: () => setIsDropTargetActive(false),
      onDrop: () => setIsDropTargetActive(false),
    });
  }, []);

  const commitElementsRef = useRef(commitElements);
  const addSongRef = useRef<(songId: string, beforeId?: string | null) => Promise<void>>(
    async () => {},
  );
  useEffect(() => {
    commitElementsRef.current = commitElements;
  });

  useEffect(() => {
    return monitorForElements({
      onDrop: async ({ source, location }) => {
        const destination = location.current.dropTargets[0];
        if (!destination) return;
        const current = elementsRef.current;

        if (source.data.type === "service-element") {
          const draggedId = source.data.elementId as string;
          if (destination.data.type === "service-element") {
            const targetId = destination.data.elementId as string;
            const reordered = reorderServiceElements(
              current,
              draggedId,
              targetId,
              extractClosestEdge(destination.data) === "bottom" ? "bottom" : "top",
            );
            if (!reordered) return;
            await commitElementsRef.current(reordered);
            const position = reordered.findIndex((element) => element.id === draggedId) + 1;
            setAnnouncement(
              t("serviceDetailV2.movedAnnouncement", { position, total: reordered.length }),
            );
            track("service_element_reordered");
          }
          return;
        }

        if (source.data.type === "library-song") {
          const songId = source.data.songId as string;
          if (!songId) return;
          let insertBeforeId: string | null = null;
          if (destination.data.type === "service-element") {
            const targetId = destination.data.elementId as string;
            if (extractClosestEdge(destination.data) === "top") {
              insertBeforeId = targetId;
            } else {
              const targetIndex = current.findIndex((element) => element.id === targetId);
              if (targetIndex !== -1 && targetIndex + 1 < current.length) {
                insertBeforeId = current[targetIndex + 1].id;
              }
            }
          }
          await addSongRef.current(songId, insertBeforeId);
        }
      },
    });
  }, [t]);

  useEffect(() => {
    if (!readingMode) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      if (!["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].includes(event.key)) return;
      const list = elementsRef.current;
      if (!list.length) return;
      event.preventDefault();
      const currentIndex = list.findIndex((element) => element.id === selectedId);
      const index = currentIndex < 0 ? 0 : currentIndex;
      const delta = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
      const next = list[Math.min(list.length - 1, Math.max(0, index + delta))];
      if (next) setSelectedId(next.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [readingMode, selectedId]);

  const handleAddSongToService = async (songId: string, beforeId?: string | null) => {
    setPendingSongIds((previous) => ({ ...previous, [songId]: (previous[songId] || 0) + 1 }));
    const previousElements = [...elementsRef.current];
    try {
      const song = songById.get(songId);
      const parsed = parseChordPro(song?.content || "");
      const newElement: ServiceElement = {
        id: crypto.randomUUID(),
        type: "song",
        title: song?.title || t("serviceDetailPage.unknownSong"),
        songId,
        content: song?.artist || t("serviceDetailPage.noComposer"),
        position: previousElements.length,
        duration: Number(parsed.metadata.duration || "0") || orgSettings.services.songDuration,
      };
      const saved = await commitElements(
        insertServiceElement(previousElements, newElement, beforeId),
        previousElements,
      );
      if (saved) track("service_element_added", { element_type: "song" });
    } catch {
      showToast(t("serviceDetailPage.failedToLoadSong"), "error");
    } finally {
      setPendingSongIds((previous) => {
        const next = { ...previous };
        if ((next[songId] || 0) > 1) next[songId] -= 1;
        else delete next[songId];
        return next;
      });
    }
  };

  useEffect(() => {
    addSongRef.current = handleAddSongToService;
  });

  const handleModalSave = async (
    type: ElementType,
    data: { title: string; content?: string; passage?: string; notes?: string; duration?: number },
  ) => {
    const previousElements = [...elementsRef.current];
    let next: ServiceElement[];

    if (editingElement) {
      next = patchServiceElement(previousElements, editingElement.id, {
        title: data.title,
        content: data.content || "",
        passage: data.passage || "",
        notes: data.notes || "",
        duration: data.duration ?? Number(editingElement.duration || 0),
      });
    } else {
      const created: ServiceElement = {
        id: crypto.randomUUID(),
        type,
        title: data.title,
        content: data.content || "",
        passage: data.passage || "",
        notes: data.notes || "",
        position: previousElements.length,
        duration: data.duration || 0,
      };
      const anchorIndex = insertAfterId
        ? previousElements.findIndex((element) => element.id === insertAfterId)
        : -1;
      const beforeId = anchorIndex >= 0 ? (previousElements[anchorIndex + 1]?.id ?? null) : null;
      next = insertServiceElement(previousElements, created, beforeId);
    }

    const saved = await commitElements(next, previousElements);
    if (!saved) return;

    if (!editingElement) {
      track("service_element_added", { element_type: type });
      if (!orgSettings.services.autoSave)
        setAnnouncement(t("serviceDetailV2.addedAnnouncement", { title: data.title }));
    }
    setActiveModal(null);
    setEditingElement(null);
    setInsertAfterId(null);
  };

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-12">
        <Spinner size="lg" label={t("serviceDetailPage.loadingPlan")} />
      </div>
    );
  }

  if (isError || !service) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-12 text-center">
        <h2 className="text-title text-m3-text">{t("serviceDetailPage.serviceNotFound")}</h2>
        <Button
          variant="primary"
          icon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
          onClick={() => navigate(-1)}
        >
          {t("common.back")}
        </Button>
      </div>
    );
  }

  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const eventDate = linkedEvent?.date ?? service.date;
  const dateLabel = formatLongDate(eventDate, t);
  const timeLabel = linkedEvent
    ? t("serviceDetailV2.timeRange", {
        start: linkedEvent.time,
        end: timing.endTime ?? linkedEvent.time,
      })
    : t("serviceDetailV2.notScheduled");

  const handlePublish = async () => {
    setIsPublishing(true);
    try {
      await updateService({ id: service.id, data: { draft: false, updatedAt: service.updatedAt } });
      showToast(t("serviceDetailPage.publishedSuccess"), "success");
      track("service_published");
    } catch {
      showToast(t("serviceDetailPage.publishError"), "error");
    } finally {
      setIsPublishing(false);
    }
  };

  const handleSaveAll = async () => {
    setIsSavingAll(true);
    setSaveState("saving");
    try {
      await updateService({
        id: service.id,
        data: {
          name: service.name,
          elements: withPositions(elementsRef.current),
          notes: generalNotes,
          updatedAt: service.updatedAt,
        },
      });
      setSaveState("saved");
      showToast(t("serviceDetailPage.serviceSavedSuccess"), "success");
      track("service_saved", { element_count: elementsRef.current.length });
    } catch (error) {
      setSaveState("error");
      showToast(
        t("serviceDetailPage.serviceSaveError", {
          error: (error as { message?: string | null })?.message || "Save error",
        }),
        "error",
      );
    } finally {
      setIsSavingAll(false);
    }
  };

  const handleRemoveElement = async (elementId: string) => {
    const current = elementsRef.current;
    const index = current.findIndex((element) => element.id === elementId);
    const next = removeServiceElement(current, elementId);
    if (selectedId === elementId) {
      setSelectedId(next[Math.min(index, next.length - 1)]?.id ?? null);
    }
    await commitElements(next, current);
    track("service_element_removed");
  };

  const handleMoveElement = async (elementId: string, direction: -1 | 1) => {
    const current = elementsRef.current;
    const next = moveServiceElement(current, elementId, direction);
    if (!next) return;
    await commitElements(next, current);
    track("service_element_reordered");
  };

  const handlePatchElement = async (elementId: string, patch: Partial<ServiceElement>) => {
    await commitElements(patchServiceElement(elementsRef.current, elementId, patch));
  };

  const openAddModal = (type: ModalType, afterId: string | null = null) => {
    setEditingElement(null);
    setInsertAfterId(afterId);
    setActiveModal(type);
  };

  const openEditModal = (element: ServiceElement) => {
    if (element.type === "song") {
      setSelectedId(element.id);
      return;
    }
    setEditingElement(element);
    setActiveModal(KNOWN_MODAL_TYPES.includes(element.type) ? element.type : "custom");
  };

  const handleOpenLibrary = () => {
    setReadingMode(false);
    setLibraryOpen(true);
    requestAnimationFrame(() => searchInputRef.current?.focus());
  };

  const handleCreateLinkedEvent = async () => {
    if (!service || isCreatingEvent) return;
    if (findLinkedEvent(service.id, agenda.events, service.date)) {
      showToast(t("serviceDetailV2.eventAlreadyLinked"), "info");
      return;
    }
    setIsCreatingEvent(true);
    try {
      await agenda.addEvent(
        eventDefaultsForService(service, {
          usualStartTime: orgSettings.services.usualStartTime,
          defaultType: t("agenda.eventTypes.sundayService"),
          location: linkedEvent?.location ?? null,
        }),
      );
      showToast(t("serviceDetailV2.eventCreated"), "success");
      setTab("event");
    } catch {
      showToast(t("serviceDetailV2.eventCreateError"), "error");
    } finally {
      setIsCreatingEvent(false);
    }
  };

  const handleSaveEvent = async (draft: EventDraft) => {
    if (!linkedEvent) return;
    const minutes = Number(draft.durationMinutes);
    await agenda.updateEvent(linkedEvent.id, {
      title: draft.title,
      type: draft.type,
      date: draft.date,
      time: draft.time,
      durationMinutes: minutes,
      location: draft.location.trim() || null,
      notes: draft.notes.trim() || null,
      color: draft.color,
    });

    if (draft.date !== toDateKey(linkedEvent.date) && canUpdateService) {
      await updateService({
        id: service.id,
        data: {
          name: service.name,
          date: new Date(`${draft.date}T00:00:00`).toISOString(),
          updatedAt: service.updatedAt,
        },
      });
    }

    const changes: { date?: boolean; location?: boolean } = {};
    if (draft.date !== toDateKey(linkedEvent.date) || draft.time !== linkedEvent.time) {
      changes.date = true;
    }
    if (draft.location.trim() !== (linkedEvent.location ?? "").trim()) changes.location = true;
    if (changes.date || changes.location) {
      notifications.markChanged(linkedEvent.id, changes);
    }
    showToast(t("serviceDetailV2.eventSaved"), "success");
  };

  const editingAssigneesResponsibility = editingAssigneesFor
    ? (linkedEvent?.responsibilities.find((item) => item.id === editingAssigneesFor) ?? null)
    : null;

  const removalInfo = (() => {
    if (!pendingResponsibilityRemoval || !linkedEvent) return null;
    const responsibility = linkedEvent.responsibilities.find(
      (item) => item.id === pendingResponsibilityRemoval.respId,
    );
    const label = responsibility
      ? (categoriesById[responsibility.categoryId]?.label ?? t("agenda.responsibility"))
      : t("agenda.responsibility");
    return pendingResponsibilityRemoval.kind === "responsibility"
      ? {
          title: t("agenda.removeResponsibility"),
          summary: label,
          count: responsibility?.assignees.length ?? 0,
        }
      : {
          title: t("agenda.notify.removeAssigneesTitle"),
          summary: pendingResponsibilityRemoval.removed.map((assignee) => assignee.name).join(", "),
          count: pendingResponsibilityRemoval.removed.length,
        };
  })();

  const handleConfirmRemoval = async (notify: boolean) => {
    if (!pendingResponsibilityRemoval || !linkedEvent || !removalInfo) return;
    const responsibility = linkedEvent.responsibilities.find(
      (item) => item.id === pendingResponsibilityRemoval.respId,
    );
    const label = responsibility
      ? (categoriesById[responsibility.categoryId]?.label ?? t("agenda.responsibility"))
      : t("agenda.responsibility");

    setIsRemovingAssignment(true);
    try {
      if (pendingResponsibilityRemoval.kind === "responsibility") {
        const affected = responsibility
          ? groupAssignees(responsibility.assignees, label, isReachable)
          : [];
        await agenda.removeResponsibility(linkedEvent.id, pendingResponsibilityRemoval.respId);
        setPendingResponsibilityRemoval(null);
        if (notify && affected.length > 0) {
          await notifications.notifyRemoval(affected).catch(() => undefined);
        }
      } else {
        const affected = groupAssignees(pendingResponsibilityRemoval.removed, label, isReachable);
        await agenda.updateResponsibilityAssignees(
          linkedEvent.id,
          pendingResponsibilityRemoval.respId,
          pendingResponsibilityRemoval.next,
        );
        setPendingResponsibilityRemoval(null);
        if (notify && affected.length > 0) {
          await notifications.notifyRemoval(affected).catch(() => undefined);
        }
      }
    } finally {
      setIsRemovingAssignment(false);
    }
  };

  const addMenuItems: Array<{ type: ModalType; label: string; icon: React.ReactNode }> = [
    {
      type: "welcome",
      label: t("serviceDetailPage.addWelcome"),
      icon: <FileText className="h-4 w-4" aria-hidden="true" />,
    },
    {
      type: "scripture",
      label: t("serviceDetailPage.addScripture"),
      icon: <BookOpen className="h-4 w-4" aria-hidden="true" />,
    },
    {
      type: "message",
      label: t("serviceDetailPage.addMessage"),
      icon: <MessageSquare className="h-4 w-4" aria-hidden="true" />,
    },
    {
      type: "announcement",
      label: t("serviceDetailPage.addAnnouncement"),
      icon: <Megaphone className="h-4 w-4" aria-hidden="true" />,
    },
    {
      type: "custom",
      label: t("serviceDetailPage.addCustom"),
      icon: <FileText className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  const libraryPanel = (
    <div className="flex h-full min-h-0 w-full flex-col bg-m3-card">
      <div className="shrink-0 border-b border-m3-border p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-label flex items-center gap-1.5">
            <BookOpen className="h-4 w-4 text-m3-primary" aria-hidden="true" />
            {t("serviceDetailPage.songsLibrary")}
          </h2>
          <button
            type="button"
            onClick={() => setLibraryOpen(false)}
            aria-label={t("serviceDetailPage.hideLibrary")}
            title={t("serviceDetailPage.hideLibrary")}
            className="cursor-pointer rounded-md p-1.5 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <Input
          ref={searchInputRef}
          placeholder={t("serviceDetailPage.searchSongsPlaceholder")}
          value={librarySearch}
          onChange={(changeEvent) => setLibrarySearch(changeEvent.target.value)}
          icon={<Search className="h-4 w-4 text-m3-secondary" />}
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-caption">
            {t("serviceDetailV2.songCount", { count: filteredLibrarySongs.length })}
          </span>
          <span className="text-caption hidden sm:inline">
            {t("serviceDetailV2.libraryDragHint")}
          </span>
        </div>
      </div>
      <div className="min-h-0 flex-1 divide-y divide-m3-border/60 overflow-y-auto overscroll-contain">
        {filteredLibrarySongs.length === 0 ? (
          <p className="p-6 text-center text-xs text-m3-secondary">
            {t("serviceDetailPage.noSongsFound")}
          </p>
        ) : (
          filteredLibrarySongs.map((song) => (
            <LibraryRow
              key={song.id}
              song={song}
              meta={songMetaById.get(song.id)}
              countInService={songCountById[song.id] || 0}
              isPending={Boolean(pendingSongIds[song.id])}
              canEdit={canUpdateService}
              onAdd={(songId) => void handleAddSongToService(songId)}
            />
          ))
        )}
      </div>
      <p className="shrink-0 border-t border-m3-border px-3 py-2 text-caption">
        {t("serviceDetailV2.libraryHint")}
      </p>
    </div>
  );

  const inspectorContent = (() => {
    if (!selectedElement) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
          <PanelRight className="h-8 w-8 text-m3-secondary" aria-hidden="true" />
          <p className="text-sm font-medium text-m3-text">
            {t("serviceDetailV2.selectionEmptyTitle")}
          </p>
          <p className="max-w-56 text-xs text-m3-secondary">
            {t("serviceDetailV2.selectionEmptyDesc")}
          </p>
        </div>
      );
    }

    const tone = ELEMENT_TONE[selectedElement.type] ?? ELEMENT_TONE.custom;
    const Icon = tone.icon;
    const isSong = selectedElement.type === "song";

    return (
      <div className="flex h-full min-h-0 flex-col bg-m3-card">
        <div className="shrink-0 border-b border-m3-border p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-caption">{elementLabel(selectedElement.type, t)}</p>
              <h2 className="flex items-center gap-2 text-title">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${tone.chip}`}
                  aria-hidden="true"
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="truncate">
                  {selectedElement.title || t("serviceDetailPage.untitledElement")}
                </span>
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setInspectorOpen(false)}
              aria-label={t("serviceDetailV2.closeInspector")}
              title={t("serviceDetailV2.closeInspector")}
              className="cursor-pointer rounded-md p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-label">{t("serviceDetailV2.itemDuration")}</span>
              <input
                key={`${selectedElement.id}-duration`}
                type="text"
                inputMode="numeric"
                defaultValue={formatClockDuration(Number(selectedElement.duration || 0))}
                disabled={!canUpdateService}
                onBlur={(event) =>
                  void handlePatchElement(selectedElement.id, {
                    duration: parseDurationInput(event.target.value),
                  })
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
                aria-label={t("serviceDetailV2.itemDurationHint")}
                className="h-10 w-full rounded-md border border-m3-border bg-m3-card px-2.5 font-mono text-sm tabular-nums text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60"
              />
            </label>
            {!isSong && (
              <label className="flex flex-col gap-1">
                <span className="text-label">{t("serviceDetailV2.itemTitle")}</span>
                <input
                  key={`${selectedElement.id}-title`}
                  type="text"
                  defaultValue={selectedElement.title}
                  disabled={!canUpdateService}
                  onBlur={(event) => {
                    const title = event.target.value.trim();
                    if (title && title !== selectedElement.title) {
                      void handlePatchElement(selectedElement.id, { title });
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                  }}
                  className="h-10 w-full rounded-md border border-m3-border bg-m3-card px-2.5 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60"
                />
              </label>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {!isSong && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => openEditModal(selectedElement)}
                disabled={!canUpdateService}
                icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {t("serviceDetailV2.editItemDetails")}
              </Button>
            )}
            {selectedElement.passage && <Badge variant="neutral">{selectedElement.passage}</Badge>}
          </div>

          <label className="mt-3 flex flex-col gap-1">
            <span className="text-label">{t("serviceDetailPage.elementNotes")}</span>
            <textarea
              key={`${selectedElement.id}-notes`}
              rows={2}
              defaultValue={selectedElement.notes || ""}
              disabled={!canUpdateService}
              placeholder={t("serviceDetailPage.elementNotesPlaceholder")}
              onBlur={(event) => {
                if (event.target.value !== (selectedElement.notes || "")) {
                  void handlePatchElement(selectedElement.id, { notes: event.target.value });
                }
              }}
              className="w-full resize-y rounded-md border border-m3-border bg-m3-card px-2.5 py-2 text-xs text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60"
            />
          </label>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          {isSong ? (
            <SongPreview element={selectedElement} />
          ) : (
            <div className="custom-scrollbar h-full min-h-0 overflow-y-auto overscroll-contain px-4 py-4">
              {selectedElement.notes && (
                <p className="mb-3 rounded-md border border-m3-warning/30 bg-m3-warning/10 px-2.5 py-2 text-xs italic text-m3-text">
                  {selectedElement.notes}
                </p>
              )}
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-m3-text">
                {selectedElement.content || t("serviceDetailPage.noContent")}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  })();

  return (
    <div
      data-tour="service-builder"
      className="relative flex h-full flex-1 flex-col overflow-hidden bg-m3-bg"
    >
      {stagedProposal && (
        <AiProposalBanner
          title={stagedProposal.name || service.name}
          onAccept={acceptStagedProposal}
          onDecline={declineStagedProposal}
        />
      )}

      <header className="shrink-0 border-b border-m3-border bg-m3-card">
        <div className="flex flex-wrap items-start gap-x-3 gap-y-2 px-3 py-2.5 sm:px-4">
          <button
            type="button"
            onClick={() => navigate(`${slugPrefix}/services`)}
            aria-label={t("serviceDetailV2.backToServices")}
            title={t("serviceDetailV2.backToServices")}
            className="mt-0.5 shrink-0 cursor-pointer rounded-md p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="min-w-0 truncate text-title text-m3-text">{service.name}</h1>
              <Badge variant={service.archived ? "neutral" : service.draft ? "warning" : "success"}>
                {service.archived
                  ? t("serviceDetailPage.statusArchived")
                  : service.draft
                    ? t("serviceDetailPage.statusDraft")
                    : t("serviceDetailPage.statusPublished")}
              </Badge>
              {linkedEvent ? (
                <Badge variant="accent">{t("serviceDetailV2.eventLinkedShort")}</Badge>
              ) : (
                <Badge variant="neutral">{t("serviceDetailV2.noLinkedEvent")}</Badge>
              )}
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption">
              <span>{dateLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{timeLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {t("serviceDetailV2.planSummary", {
                  count: elements.length,
                  duration: formatClockDuration(timing.totalSeconds),
                })}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div
              className="flex rounded-md border border-m3-border bg-m3-card p-0.5"
              role="group"
              aria-label={t("serviceDetailPage.readingModeHint")}
            >
              <button
                type="button"
                onClick={() => setReadingMode(false)}
                aria-pressed={!readingMode}
                className={`min-h-8 cursor-pointer rounded-sm px-2.5 text-xs font-semibold transition-colors ${
                  readingMode ? "text-m3-secondary hover:text-m3-text" : "bg-m3-primary text-white"
                }`}
              >
                {t("serviceDetailPage.planMode")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setReadingMode(true);
                  setSelectedId((current) => current ?? elementsRef.current[0]?.id ?? null);
                }}
                aria-pressed={readingMode}
                title={t("serviceDetailPage.readingModeHint")}
                className={`min-h-8 cursor-pointer rounded-sm px-2.5 text-xs font-semibold transition-colors ${
                  readingMode ? "bg-m3-primary text-white" : "text-m3-secondary hover:text-m3-text"
                }`}
              >
                {t("serviceDetailPage.readingMode")}
              </button>
            </div>

            {service.draft && !service.archived && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handlePublish()}
                disabled={isPublishing}
                icon={
                  isPublishing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
              >
                {isPublishing ? t("serviceDetailPage.publishing") : t("serviceDetailPage.publish")}
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => printService(service, allSongs)}
              icon={<Printer className="h-3.5 w-3.5 text-m3-primary" aria-hidden="true" />}
              title={t("print.buttons.printService")}
            >
              <span className="hidden sm:inline">{t("common.print")}</span>
            </Button>

            {!orgSettings.services.autoSave && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleSaveAll()}
                disabled={isSavingAll || !canUpdateService}
                icon={
                  isSavingAll ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
              >
                {isSavingAll ? t("serviceDetailPage.savingService") : t("common.save")}
              </Button>
            )}

            <span
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-m3-border/60 bg-m3-sidebar/60 px-2 text-caption"
              title={`${syncMeta.label}${saveState === "saving" ? ` · ${t("serviceDetailV2.saving")}` : ""}`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  saveState === "error" || syncStatus === "error"
                    ? "bg-m3-danger"
                    : saveState === "saving" || syncStatus === "syncing"
                      ? "bg-m3-primary"
                      : syncStatus === "offline" || syncStatus === "org_required"
                        ? "bg-m3-warning"
                        : "bg-m3-success"
                }`}
              />
              <span className="font-semibold text-m3-secondary">
                {saveState === "saving"
                  ? t("serviceDetailV2.saving")
                  : saveState === "error"
                    ? t("serviceDetailV2.saveFailed")
                    : orgSettings.services.autoSave
                      ? syncMeta.label
                      : dirty
                        ? t("serviceDetailV2.unsavedChanges")
                        : t("serviceDetailV2.saved")}
              </span>
            </span>
          </div>
        </div>

        <Tabs
          items={[
            {
              id: "service",
              label: t("serviceDetailV2.tabs.service"),
              icon: <Music className="h-3.5 w-3.5" aria-hidden="true" />,
            },
            {
              id: "responsibilities",
              label: t("serviceDetailV2.tabs.responsibilities"),
              icon: <Users className="h-3.5 w-3.5" aria-hidden="true" />,
            },
            {
              id: "event",
              label: t("serviceDetailV2.tabs.event"),
              icon: <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />,
            },
          ]}
          value={tab}
          onChange={(next) => setTab(next as PlannerTab)}
          aria-label={t("serviceDetailV2.tabsLabel")}
          className="px-2 sm:px-3"
        />
      </header>

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>

      {tab === "service" &&
        (readingMode ? (
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <ReadingStage
              elements={elements}
              activeId={selectedId ?? elements[0]?.id ?? null}
              onSelect={(element) => setSelectedId(element.id)}
            />
          </div>
        ) : (
          <div className="relative flex min-h-0 flex-1 overflow-hidden">
            <aside
              aria-label={t("serviceDetailPage.songsLibrary")}
              className={`${libraryOpen ? "flex" : "hidden"} ${
                isWide
                  ? "relative w-72 shrink-0 flex-col border-r border-m3-border 2xl:w-80"
                  : "absolute inset-0 z-30 flex-col shadow-lg"
              }`}
            >
              {libraryPanel}
            </aside>

            <main className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-m3-border bg-m3-sidebar/30 px-3 py-2">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setLibraryOpen((current) => !current);
                      if (!libraryOpen && !isWide) setInspectorOpen(false);
                    }}
                    aria-pressed={libraryOpen}
                    aria-label={
                      libraryOpen
                        ? t("serviceDetailPage.hideLibrary")
                        : t("serviceDetailPage.viewLibrary")
                    }
                    title={
                      libraryOpen
                        ? t("serviceDetailPage.hideLibrary")
                        : t("serviceDetailPage.viewLibrary")
                    }
                    className="cursor-pointer rounded-md p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text"
                  >
                    <PanelLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <h2 className="text-label">{t("serviceDetailPage.serviceOrder")}</h2>
                  <span className="inline-flex items-center gap-1 rounded-sm bg-m3-sidebar px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-m3-secondary">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {formatClockDuration(timing.totalSeconds)}
                  </span>
                  {linkedEvent && timing.endTime && (
                    <span className="text-caption tabular-nums">
                      {t("serviceDetailV2.clockRange", {
                        start: linkedEvent.time,
                        end: timing.endTime,
                      })}
                    </span>
                  )}
                  {timing.untimedCount > 0 && (
                    <span className="rounded-sm bg-m3-sidebar px-1.5 py-0.5 text-[11px] font-medium text-m3-secondary">
                      {t("serviceDetailV2.untimedItems", { count: timing.untimedCount })}
                    </span>
                  )}
                  {timing.overrunMinutes > 0 && (
                    <Badge variant="warning">
                      {t("serviceDetailV2.overrun", { minutes: timing.overrunMinutes })}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!canUpdateService}
                    aria-haspopup="menu"
                    aria-expanded={Boolean(addMenu)}
                    icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                    onClick={(clickEvent) => {
                      const rect = clickEvent.currentTarget.getBoundingClientRect();
                      setAddMenu((current) =>
                        current
                          ? null
                          : { afterId: selectedId, x: rect.right - 240, y: rect.bottom + 4 },
                      );
                    }}
                  >
                    {t("serviceDetailV2.addItem")}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setInspectorOpen((current) => !current)}
                    aria-pressed={inspectorOpen}
                    aria-label={
                      inspectorOpen
                        ? t("serviceDetailV2.closeInspector")
                        : t("serviceDetailV2.openInspector")
                    }
                    title={
                      inspectorOpen
                        ? t("serviceDetailV2.closeInspector")
                        : t("serviceDetailV2.openInspector")
                    }
                    className={`cursor-pointer rounded-md p-2 transition-colors ${
                      inspectorOpen
                        ? "bg-m3-primary/10 text-m3-primary"
                        : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
                    }`}
                  >
                    <PanelRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {orgSettings.services.showNotes && (
                <div className="shrink-0 border-b border-m3-border bg-m3-card">
                  <button
                    type="button"
                    onClick={() => setNotesOpen((current) => !current)}
                    aria-expanded={notesOpen}
                    className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-m3-hover/60"
                  >
                    <StickyNote
                      className="h-3.5 w-3.5 shrink-0 text-m3-secondary"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-m3-text">
                      {t("serviceDetailV2.serviceNotes")}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs text-m3-secondary">
                      {generalNotes ? generalNotes : t("serviceDetailPage.noGeneralNotes")}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-m3-secondary transition-transform ${notesOpen ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                  {notesOpen && (
                    <div className="border-t border-m3-border/60 px-3 py-2">
                      <textarea
                        rows={3}
                        value={generalNotes}
                        onChange={(changeEvent) => setGeneralNotes(changeEvent.target.value)}
                        onFocus={() => setIsEditingGeneralNotes(true)}
                        onBlur={() => setIsEditingGeneralNotes(false)}
                        placeholder={t("serviceDetailPage.generalNotesPlaceholder")}
                        disabled={!canUpdateService}
                        className="w-full resize-y rounded-md border border-m3-border bg-m3-card px-2.5 py-2 text-xs text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60"
                      />
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <p className="text-caption">{t("serviceDetailV2.serviceNotesHint")}</p>
                        {!orgSettings.services.autoSave && (
                          <Button size="sm" variant="outline" onClick={() => void handleSaveAll()}>
                            {t("common.save")}
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div
                ref={dropContainerRef}
                className={`custom-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-2 transition-colors sm:p-3 ${
                  isDropTargetActive ? "bg-m3-primary/5 ring-2 ring-inset ring-m3-primary/20" : ""
                }`}
              >
                {elements.length === 0 ? (
                  <EmptyState
                    icon={<Music className="h-6 w-6" aria-hidden="true" />}
                    title={t("serviceDetailPage.emptyOutlineTitle")}
                    description={t("serviceDetailPage.emptyOutlineDesc")}
                    actionLabel={canUpdateService ? t("serviceDetailPage.viewLibrary") : undefined}
                    onAction={canUpdateService ? handleOpenLibrary : undefined}
                    className="my-0"
                  />
                ) : (
                  <div className="flex flex-col overflow-hidden rounded-lg border border-m3-border bg-m3-card">
                    {elements.map((element, index) => (
                      <React.Fragment key={element.id}>
                        <OrderRow
                          element={element}
                          index={index}
                          total={elements.length}
                          selected={selectedElement?.id === element.id}
                          songMeta={
                            element.type === "song" && element.songId
                              ? {
                                  artist: element.content,
                                  ...songMetaById.get(element.songId),
                                }
                              : undefined
                          }
                          songMissing={
                            element.type === "song" &&
                            Boolean(element.songId) &&
                            !songById.has(element.songId as string)
                          }
                          canEdit={canUpdateService}
                          onSelect={() => {
                            setSelectedId(element.id);
                            setInspectorOpen(true);
                            if (!isWide) setLibraryOpen(false);
                          }}
                          onMove={(direction) => void handleMoveElement(element.id, direction)}
                          onEdit={() => openEditModal(element)}
                          onInsertAfter={(position) =>
                            setAddMenu({ afterId: element.id, ...position })
                          }
                          onRemove={() => void handleRemoveElement(element.id)}
                          onRestoreSong={restoreSong}
                          onAnnounceMove={(position) =>
                            setAnnouncement(
                              t("serviceDetailV2.movedAnnouncement", {
                                position,
                                total: elements.length,
                              }),
                            )
                          }
                        />
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>
            </main>

            <aside
              aria-label={t("serviceDetailV2.inspector")}
              className={`${inspectorOpen ? "flex" : "hidden"} ${
                isWide
                  ? "relative w-96 shrink-0 flex-col border-l border-m3-border 2xl:w-[27rem]"
                  : "absolute inset-0 z-30 flex-col shadow-lg"
              }`}
            >
              {inspectorContent}
            </aside>
          </div>
        ))}

      {tab === "responsibilities" && (
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto w-full max-w-3xl space-y-4">
            <div>
              <h2 className="text-title">{t("agenda.responsibilities")}</h2>
              <p className="text-muted mt-0.5">{t("serviceDetailV2.responsibilitiesHint")}</p>
            </div>

            {linkedEvent ? (
              <>
                <div className="surface flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
                  <CalendarDays className="h-4 w-4 text-m3-primary" aria-hidden="true" />
                  <p className="min-w-0 flex-1 truncate text-sm font-medium text-m3-text">
                    {linkedEvent.title}
                  </p>
                  <p className="text-caption tabular-nums">
                    {formatLongDate(linkedEvent.date, t)} · {linkedEvent.time}
                  </p>
                  {linkedEvent.location && (
                    <p className="text-caption truncate">{linkedEvent.location}</p>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      navigate(
                        `${slugPrefix}/events?date=${toDateKey(linkedEvent.date)}&event=${linkedEvent.id}`,
                      )
                    }
                    icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    {t("serviceDetailV2.openInEvents")}
                  </Button>
                </div>

                <ResponsibilitiesPanel
                  event={linkedEvent}
                  responsibilities={linkedEvent.responsibilities}
                  categories={categoriesById}
                  canUpdate={canUpdateEvent}
                  onAddResponsibility={() => setIsAddingResponsibility(true)}
                  onEditAssignees={(responsibilityId) => setEditingAssigneesFor(responsibilityId)}
                  onRemoveResponsibility={(responsibilityId) =>
                    setPendingResponsibilityRemoval({
                      kind: "responsibility",
                      respId: responsibilityId,
                    })
                  }
                />
              </>
            ) : (
              <EmptyState
                icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
                title={t("serviceDetailV2.responsibilitiesNeedsEventTitle")}
                description={t("serviceDetailV2.responsibilitiesNeedsEventDesc")}
                actionLabel={
                  canCreateEvent
                    ? isCreatingEvent
                      ? t("serviceDetailV2.eventCreating")
                      : t("serviceDetailV2.eventCreate")
                    : undefined
                }
                onAction={
                  canCreateEvent && !isCreatingEvent
                    ? () => void handleCreateLinkedEvent()
                    : undefined
                }
              />
            )}
          </div>
        </div>
      )}

      {tab === "event" && (
        <EventTab
          service={service}
          event={linkedEvent}
          canEditEvent={canUpdateEvent}
          canCreateEvent={canCreateEvent}
          isCreating={isCreatingEvent}
          creatingEventLabel={t("serviceDetailV2.eventCreating")}
          onCreate={handleCreateLinkedEvent}
          onSave={handleSaveEvent}
          onOpenInEvents={() => {
            if (!linkedEvent) return;
            navigate(
              `${slugPrefix}/events?date=${toDateKey(linkedEvent.date)}&event=${linkedEvent.id}`,
            );
          }}
        />
      )}

      {addMenu && (
        <ContextMenuSurface
          x={addMenu.x}
          y={addMenu.y}
          onClose={() => setAddMenu(null)}
          ariaLabel={t("serviceDetailV2.addItem")}
        >
          <div className="px-3 py-1.5 text-label truncate">
            {addMenu.afterId
              ? t("serviceDetailV2.insertAfterLabel", {
                  title:
                    elements.find((element) => element.id === addMenu.afterId)?.title ??
                    t("serviceDetailPage.untitledElement"),
                })
              : t("serviceDetailV2.insertAtEnd")}
          </div>
          <ContextMenuItem
            onClick={() => {
              setAddMenu(null);
              handleOpenLibrary();
            }}
          >
            <Music className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block">{t("serviceDetailV2.addSongFromLibrary")}</span>
              <span className="block text-[10px] font-normal text-m3-secondary">
                {t("serviceDetailV2.addSongFromLibraryHint")}
              </span>
            </span>
          </ContextMenuItem>
          <ContextMenuSeparator />
          {addMenuItems.map((item) => (
            <ContextMenuItem
              key={item.type}
              onClick={() => {
                const afterId = addMenu.afterId;
                setAddMenu(null);
                if (item.type) openAddModal(item.type, afterId);
              }}
            >
              <span className="text-m3-secondary">{item.icon}</span>
              {item.label}
            </ContextMenuItem>
          ))}
        </ContextMenuSurface>
      )}

      <WelcomeModal
        isOpen={activeModal === "welcome"}
        onClose={() => {
          setActiveModal(null);
          setEditingElement(null);
          setInsertAfterId(null);
        }}
        onSave={(data) => handleModalSave("welcome", data)}
        initial={newGenericInitial}
      />
      <ScriptureModal
        isOpen={activeModal === "scripture"}
        onClose={() => {
          setActiveModal(null);
          setEditingElement(null);
          setInsertAfterId(null);
        }}
        onSave={(data) => handleModalSave("scripture", data)}
        initial={newGenericInitial}
      />
      <MessageModal
        isOpen={activeModal === "message"}
        onClose={() => {
          setActiveModal(null);
          setEditingElement(null);
          setInsertAfterId(null);
        }}
        onSave={(data) => handleModalSave("message", data)}
        initial={newMessageInitial}
      />
      <AnnouncementModal
        isOpen={activeModal === "announcement"}
        onClose={() => {
          setActiveModal(null);
          setEditingElement(null);
          setInsertAfterId(null);
        }}
        onSave={(data) => handleModalSave("announcement", data)}
        initial={newGenericInitial}
      />
      <CustomModal
        isOpen={activeModal === "custom"}
        onClose={() => {
          setActiveModal(null);
          setEditingElement(null);
          setInsertAfterId(null);
        }}
        onSave={(data) => handleModalSave("custom", data)}
        initial={newGenericInitial}
      />

      {linkedEvent && (
        <AddResponsibilityModal
          isOpen={isAddingResponsibility}
          onClose={() => setIsAddingResponsibility(false)}
          categories={agenda.categories}
          existingCategoryIds={linkedEvent.responsibilities.map(
            (responsibility) => responsibility.categoryId,
          )}
          manualSuggestions={agenda.manualAssignees}
          onSubmit={async (categoryId: string, assignees: Assignee[]) => {
            await agenda.addResponsibility(linkedEvent.id, categoryId, assignees);
            setIsAddingResponsibility(false);
          }}
        />
      )}

      {linkedEvent && editingAssigneesResponsibility && (
        <EditAssigneesModal
          isOpen={Boolean(editingAssigneesFor)}
          onClose={() => setEditingAssigneesFor(null)}
          categoryLabel={categoriesById[editingAssigneesResponsibility.categoryId]?.label ?? ""}
          assignees={editingAssigneesResponsibility.assignees}
          manualSuggestions={agenda.manualAssignees}
          onSubmit={async (assignees: Assignee[]) => {
            const previous = editingAssigneesResponsibility.assignees;
            const removed = previous.filter(
              (assignee) =>
                !assignees.some(
                  (next) =>
                    (next.memberId && next.memberId === assignee.memberId) ||
                    (!next.memberId && next.name.trim() === assignee.name.trim()),
                ),
            );
            if (removed.length > 0) {
              setEditingAssigneesFor(null);
              setPendingResponsibilityRemoval({
                kind: "assignees",
                respId: editingAssigneesResponsibility.id,
                next: assignees,
                removed,
              });
              return;
            }
            await agenda.updateResponsibilityAssignees(
              linkedEvent.id,
              editingAssigneesResponsibility.id,
              assignees,
            );
            setEditingAssigneesFor(null);
          }}
        />
      )}

      {linkedEvent && pendingResponsibilityRemoval && removalInfo && (
        <RemoveAssignmentModal
          isOpen
          onClose={() => setPendingResponsibilityRemoval(null)}
          title={removalInfo.title}
          summary={removalInfo.summary}
          affectedCount={removalInfo.count}
          isBusy={isRemovingAssignment}
          onConfirm={handleConfirmRemoval}
        />
      )}
    </div>
  );
};
