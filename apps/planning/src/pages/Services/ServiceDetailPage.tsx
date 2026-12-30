/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { EditAssigneesModal } from "@/src/components/agenda/EventModals";
import { RemoveAssignmentModal } from "@/src/components/agenda/RemoveAssignmentModal";
import { ServiceEventPanel, type EventDraft } from "@/src/components/services/ServiceEventPanel";
import { ServiceItemInspector } from "@/src/components/services/ServiceItemInspector";
import { ServiceItemPreview } from "@/src/components/services/ServiceItemPreview";
import { ServiceLeaderNotes } from "@/src/components/services/ServiceLeaderNotes";
import { ServiceResponsibilitiesPanel } from "@/src/components/services/ServiceResponsibilitiesPanel";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import {
  getDefaultEventTypes,
  resolveDefaultEventType,
  resolveEventTypes,
} from "@/src/lib/eventTypes";
import { useI18n, type TranslateFn } from "@/src/lib/i18n";
import { resolveExclusiveConflictLabels } from "@/src/lib/responsibilityConflicts";
import { getEligibleResponsibilityMemberIds } from "@/src/lib/responsibilityEligibility";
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
import { parseRoles } from "@hosanna/auth";
import { parseChordPro } from "@hosanna/chordpro";
import {
  AiServiceProposalPanel,
  aiContextBridge,
  aiProposals,
  useLogosI18n,
  useServiceProposal,
} from "@hosanna/logos-ai";
import { usePrint } from "@hosanna/print";
import {
  Badge,
  Button,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSurface,
  EmptyState,
  Input,
  SegmentedControl,
  Spinner,
  Tabs,
  useCan,
} from "@hosanna/ui";
import { formatLongDate, groupAssignees } from "@hosanna/workspace-data";
import {
  useAgenda,
  useAgendaNotifications,
  useFolders,
  useOrgSettings,
  useSearchableSongs,
  useService,
  useServices,
  useSongs,
} from "@hosanna/workspace-data/react";
import { filterSearchableSongsWithLiqe } from "@hosanna/workspace-data/search";
import type {
  Assignee,
  ResponsibilityCategory,
  ServiceElement,
} from "@hosanna/workspace-data/types";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Clock,
  FileText,
  GripVertical,
  ListMusic,
  Loader2,
  Maximize,
  Megaphone,
  MessageSquare,
  Minimize,
  MoreHorizontal,
  Music,
  PanelLeft,
  PanelRight,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Send,
  StickyNote,
  Trash2,
  Users,
  X,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useSync } from "../../contexts/SyncContext";
import { track } from "../../lib/posthog";
import { toDateKey } from "../../utils/serviceListModel";
import {
  elementsMatch,
  eventDefaultsForService,
  findLinkedEvent,
  formatClockDuration,
  insertServiceElement,
  moveServiceElement,
  patchServiceElement,
  removeServiceElement,
  reorderServiceElements,
  resolveLeaderStageState,
  sortServiceElements,
  summarizeTiming,
  withPositions,
  type PlannerTab,
} from "../../utils/servicePlannerModel";

type ElementType = ServiceElement["type"];
type SaveState = "idle" | "saving" | "saved" | "error";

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

function panelToggleClass(open: boolean): string {
  return `hidden min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-md p-0.5 transition-colors md:inline-flex ${
    open
      ? "bg-m3-primary/10 text-m3-primary"
      : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
  }`;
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
              {t("serviceDetail.libraryTempo", { tempo: meta.tempo })}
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
          aria-label={t("serviceDetail.addSongNamed", { title: song.title })}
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
      onContextMenu={(contextEvent) => {
        contextEvent.preventDefault();
        setMenuPos({ x: contextEvent.clientX, y: contextEvent.clientY });
        setMenuOpen(true);
      }}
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
      <div className="flex items-center gap-1 px-1.5 py-2 sm:gap-3 sm:px-3">
        <button
          ref={handleRef}
          type="button"
          disabled={!canEdit}
          className="hidden min-h-11 min-w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md p-1.5 text-m3-secondary hover:bg-m3-hover hover:text-m3-text active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40 md:inline-flex md:min-h-0 md:min-w-0"
          title={t("serviceDetailPage.dragToReorder")}
          aria-label={t("serviceDetail.dragItem", {
            title: element.title || elementLabel(element.type, t),
          })}
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>

        <span
          aria-hidden="true"
          className="w-4 shrink-0 text-center text-xs font-semibold tabular-nums text-m3-secondary sm:w-5"
        >
          {index + 1}
        </span>

        <span
          aria-hidden="true"
          className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:flex ${tone.chip}`}
        >
          <Icon className="h-4 w-4" />
        </span>

        <button
          type="button"
          data-element-select={element.id}
          onClick={onSelect}
          onKeyDown={handleKeyDown}
          aria-pressed={selected}
          className="min-w-0 flex-1 cursor-pointer rounded-md text-left select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
        >
          <span className="line-clamp-2 text-sm font-medium text-m3-text sm:line-clamp-1">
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
                {t("serviceDetail.noDuration")}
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
                {t("serviceDetail.libraryTempo", { tempo: songMeta.tempo })}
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
            className={`hidden min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md p-2 transition-colors md:inline-flex md:min-h-0 md:min-w-0 ${
              selected
                ? "bg-m3-primary/10 text-m3-primary"
                : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
            }`}
            title={t("serviceDetail.openInspector")}
            aria-label={t("serviceDetail.openInspector")}
            aria-pressed={selected}
          >
            <PanelRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={openMenu}
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text md:min-h-10 md:min-w-10"
            aria-label={t("serviceDetail.itemActions", {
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
          ariaLabel={t("serviceDetail.itemActions", {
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
            {t("serviceDetail.openInspector")}
          </ContextMenuItem>
          <ContextMenuItem
            disabled={!canEdit}
            onClick={() => {
              setMenuOpen(false);
              onInsertAfter(menuPosition(menuButtonRef.current));
            }}
          >
            <Plus className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            {t("serviceDetail.insertAfter")}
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

const LeaderModeStage: React.FC<{
  serviceId: string;
  serviceName: string;
  elements: ServiceElement[];
  activeId: string | null;
  onSelect: (element: ServiceElement) => void;
  onPatchElement: (elementId: string, patch: Partial<ServiceElement>) => Promise<boolean>;
  onExit: () => void;
}> = ({ serviceId, serviceName, elements, activeId, onSelect, onPatchElement, onExit }) => {
  const { t } = useI18n();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const stageRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const { current, previous, next, activeIndex } = resolveLeaderStageState(elements, activeId);
  const elementLabels = new Map(
    elements.map((element) => [
      element.id,
      element.title || t("serviceDetailPage.untitledElement"),
    ]),
  );

  useEffect(() => {
    const updateFullscreen = () => setIsFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === stageRef.current) {
        await document.exitFullscreen();
      } else {
        await stageRef.current?.requestFullscreen();
      }
    } catch {
      setIsFullscreen(false);
    }
  };

  const handleExit = () => {
    if (document.fullscreenElement === stageRef.current) {
      void document.exitFullscreen().catch(() => undefined);
    }
    onExit();
  };

  return (
    <div ref={stageRef} className="relative flex min-h-0 min-w-0 flex-1 bg-m3-card">
      {orderOpen && (
        <button
          type="button"
          aria-label={t("serviceDetail.leaderCloseOrder")}
          onClick={() => setOrderOpen(false)}
          className="absolute inset-0 z-20 bg-black/30 md:hidden"
        />
      )}
      <aside
        aria-hidden={isPhone && !orderOpen}
        inert={isPhone && !orderOpen}
        className={`absolute inset-y-0 left-0 z-30 flex w-[min(84vw,20rem)] shrink-0 flex-col border-r border-m3-border bg-m3-card transition-[width,transform] duration-200 md:static md:z-auto md:translate-x-0 ${collapsed ? "md:w-14 lg:w-14" : "md:w-72 lg:w-80"} ${orderOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        <div
          className={`flex min-h-14 items-center border-b border-m3-border px-3 ${collapsed ? "md:justify-center md:px-1" : ""}`}
        >
          <div className={`${collapsed ? "md:hidden" : ""} min-w-0 flex-1`}>
            <h2 className="truncate text-sm font-semibold">
              {t("serviceDetailPage.serviceOrder")}
            </h2>
            <p className="text-caption">
              {t("serviceDetail.leaderItemCount", { count: elements.length })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={
              collapsed
                ? t("serviceDetail.leaderExpandOrder")
                : t("serviceDetail.leaderCollapseOrder")
            }
            className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-md text-m3-secondary hover:bg-m3-hover md:inline-flex"
          >
            {collapsed ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
          </button>
        </div>
        <nav
          aria-label={t("serviceDetailPage.serviceOrder")}
          className="custom-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto p-2"
        >
          {elements.length === 0 ? (
            <p
              className={`px-2.5 py-6 text-center text-sm text-m3-secondary ${collapsed ? "md:hidden" : ""}`}
            >
              {t("serviceDetailPage.readingEmpty")}
            </p>
          ) : (
            elements.map((element, index) => {
              const selected = element.id === current?.id;
              const Icon = ELEMENT_TONE[element.type]?.icon ?? FileText;
              return (
                <button
                  key={element.id}
                  type="button"
                  aria-current={selected ? "step" : undefined}
                  aria-label={`${index + 1}. ${element.title || t("serviceDetailPage.untitledElement")}`}
                  onClick={() => {
                    onSelect(element);
                    setOrderOpen(false);
                  }}
                  title={collapsed ? element.title : undefined}
                  className={`flex min-h-11 w-full items-center gap-2 rounded-md px-2.5 text-left transition-colors ${selected ? "bg-m3-primary/10 text-m3-primary" : "text-m3-text hover:bg-m3-hover"} ${collapsed ? "md:justify-center md:px-0" : ""}`}
                >
                  <span className="w-5 shrink-0 text-center text-caption tabular-nums">
                    {index + 1}
                  </span>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${collapsed ? "md:hidden" : ""}`}
                    aria-hidden="true"
                  />
                  <span
                    className={`min-w-0 flex-1 truncate text-sm font-medium ${collapsed ? "md:hidden" : ""}`}
                  >
                    {element.title || t("serviceDetailPage.untitledElement")}
                  </span>
                </button>
              );
            })
          )}
        </nav>
        <div
          className={`hidden border-t border-m3-border p-2 md:block ${collapsed ? "md:flex md:justify-center" : ""}`}
        >
          <button
            type="button"
            onClick={handleExit}
            aria-label={t("serviceDetail.leaderExit")}
            title={collapsed ? t("serviceDetail.leaderExit") : undefined}
            className={`flex min-h-10 w-full items-center justify-center gap-2 rounded-md px-2 text-sm text-m3-secondary hover:bg-m3-hover hover:text-m3-text ${collapsed ? "md:w-10" : ""}`}
          >
            <X className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className={collapsed ? "md:hidden" : ""}>{t("serviceDetail.leaderExit")}</span>
          </button>
        </div>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-m3-border px-2 sm:px-4">
          <button
            type="button"
            onClick={() => setOrderOpen(true)}
            aria-label={t("serviceDetail.leaderOpenOrder")}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-m3-secondary hover:bg-m3-hover md:hidden"
          >
            <ListMusic className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-caption">
              {current
                ? `${serviceName} · ${activeIndex + 1} / ${elements.length}`
                : t("serviceDetail.leaderItemCount", { count: 0 })}
            </p>
            <h2 className="truncate text-sm font-semibold sm:text-base">
              {current ? current.title || t("serviceDetailPage.untitledElement") : serviceName}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setNotesOpen((value) => !value)}
            aria-pressed={notesOpen}
            aria-label={t("serviceDetail.leaderNotes")}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${notesOpen ? "bg-m3-primary/10 text-m3-primary" : "text-m3-secondary hover:bg-m3-hover hover:text-m3-text"}`}
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={
              isFullscreen ? t("serviceDetail.exitFullscreen") : t("serviceDetail.enterFullscreen")
            }
            title={
              isFullscreen ? t("serviceDetail.exitFullscreen") : t("serviceDetail.enterFullscreen")
            }
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
          >
            {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={handleExit}
            aria-label={t("serviceDetail.leaderExit")}
            title={t("serviceDetail.leaderExit")}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-m3-secondary hover:bg-m3-hover hover:text-m3-text md:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
        <div className="flex min-h-0 flex-1">
          <main
            className="min-h-0 min-w-0 flex-1 overflow-hidden overscroll-contain"
            onTouchStart={(event) => {
              touchStartX.current = event.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(event) => {
              if (touchStartX.current === null) return;
              const endX = event.changedTouches[0]?.clientX;
              const delta = endX === undefined ? 0 : endX - touchStartX.current;
              if (Math.abs(delta) > 60) {
                const target = delta < 0 ? next : previous;
                if (target) onSelect(target);
              }
              touchStartX.current = null;
            }}
          >
            {!current ? (
              <div className="custom-scrollbar flex h-full min-h-0 flex-col overflow-y-auto p-4 sm:p-8">
                <EmptyState
                  icon={<ListMusic className="h-6 w-6" aria-hidden="true" />}
                  title={t("serviceDetail.leaderEmptyTitle")}
                  description={t("serviceDetail.leaderEmptyDescription")}
                  actionLabel={t("serviceDetail.leaderEmptyAction")}
                  onAction={handleExit}
                  className="my-0 h-auto min-h-48 flex-1"
                />
              </div>
            ) : current.type === "song" ? (
              <div className="flex h-full min-h-0 flex-col">
                {current.notes && (
                  <p className="shrink-0 border-b border-m3-border bg-m3-sidebar/30 px-4 py-2 text-sm text-m3-secondary">
                    {current.notes}
                  </p>
                )}
                <div className="min-h-0 flex-1">
                  <ServiceItemPreview
                    key={current.id}
                    element={current}
                    leaderMode
                    onVersionChange={(variantId) =>
                      void onPatchElement(current.id, {
                        variantId: variantId === "default" ? undefined : variantId,
                      })
                    }
                  />
                </div>
              </div>
            ) : (
              <div className="custom-scrollbar h-full min-h-0 overflow-y-auto overscroll-contain px-5 py-8 sm:px-10">
                {current.passage && (
                  <p className="mb-4 text-sm font-semibold text-m3-primary">{current.passage}</p>
                )}
                <div className="font-lyric max-w-2xl whitespace-pre-wrap text-[1.35rem] leading-snug text-m3-text sm:text-[1.6rem]">
                  {current.content || t("serviceDetailPage.noContent")}
                </div>
                {current.notes && (
                  <p className="mt-8 border-t border-m3-border pt-4 text-sm text-m3-secondary">
                    {current.notes}
                  </p>
                )}
              </div>
            )}
          </main>
          {notesOpen && (
            <ServiceLeaderNotes
              serviceId={serviceId}
              activeElementId={current?.id ?? null}
              activeElementTitle={
                current ? current.title || t("serviceDetailPage.untitledElement") : null
              }
              elementLabels={elementLabels}
              onClose={() => setNotesOpen(false)}
            />
          )}
        </div>
        {current && (
          <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-m3-border px-2 py-2 sm:px-4">
            <button
              type="button"
              disabled={!previous}
              onClick={() => previous && onSelect(previous)}
              aria-label={t("serviceDetail.leaderPrevious")}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 text-sm text-m3-text hover:bg-m3-hover disabled:cursor-not-allowed disabled:opacity-40 sm:px-3"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t("serviceDetail.leaderPrevious")}</span>
            </button>
            <div className="min-w-0 flex-1">
              <div className="mb-1 text-center text-caption tabular-nums">
                {activeIndex + 1} / {elements.length}
              </div>
              <div
                className="h-1 overflow-hidden rounded-full bg-m3-sidebar"
                role="progressbar"
                aria-label={t("serviceDetail.leaderProgress")}
                aria-valuemin={0}
                aria-valuemax={elements.length}
                aria-valuenow={activeIndex + 1}
              >
                <div
                  className="h-full bg-m3-primary"
                  style={{ width: `${((activeIndex + 1) / elements.length) * 100}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              disabled={!next}
              onClick={() => next && onSelect(next)}
              aria-label={t("serviceDetail.leaderNext")}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 text-sm text-m3-text hover:bg-m3-hover disabled:cursor-not-allowed disabled:opacity-40 sm:px-3"
            >
              <span className="hidden sm:inline">{t("serviceDetail.leaderNext")}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </footer>
        )}
      </div>
    </div>
  );
};

export const ServiceDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { navigate } = useAppNavigate();
  const { t } = useI18n();
  const { t: logosT } = useLogosI18n();
  const { user, organization, teams } = useAuth();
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

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addMenu, setAddMenu] = useState<{ afterId: string | null; x: number; y: number } | null>(
    null,
  );
  const [librarySearch, setLibrarySearch] = useState("");
  const [pendingSongIds, setPendingSongIds] = useState<Record<string, number>>({});
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isWide = useMediaQuery("(min-width: 1280px)");
  const isPhone = useMediaQuery("(max-width: 767px)");
  const [libraryOpen, setLibraryOpen] = useState(() =>
    typeof window === "undefined" ? true : window.matchMedia("(min-width: 1280px)").matches,
  );
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorSession, setInspectorSession] = useState({
    token: 0,
    startInEdit: false,
    closeOnDone: false,
  });
  const inspectorAsideRef = useRef<HTMLElement>(null);
  const reopenLibraryAfterScriptureRef = useRef(false);

  const closeLibraryForElement = (elementId: string | null) => {
    const element = elementId
      ? elementsRef.current.find((entry) => entry.id === elementId)
      : undefined;
    if (element?.type === "scripture") {
      reopenLibraryAfterScriptureRef.current = libraryOpen;
      if (libraryOpen) setLibraryOpen(false);
    } else {
      reopenLibraryAfterScriptureRef.current = false;
    }
  };

  const openInspectorFor = (
    elementId: string,
    options: { startInEdit?: boolean; closeOnDone?: boolean } = {},
  ) => {
    const { startInEdit = false, closeOnDone = false } = options;
    setSelectedId(elementId);
    setInspectorOpen(true);
    setInspectorSession((current) => ({
      token: current.token + 1,
      startInEdit,
      closeOnDone,
    }));
    closeLibraryForElement(elementId);
    if (!isWide) setLibraryOpen(false);
  };

  const closeInspector = () => {
    const activeElement = document.activeElement;
    const focusInsideInspector =
      activeElement instanceof HTMLElement &&
      Boolean(inspectorAsideRef.current?.contains(activeElement));
    setInspectorOpen(false);
    if (reopenLibraryAfterScriptureRef.current) {
      reopenLibraryAfterScriptureRef.current = false;
      setLibraryOpen(true);
    }
    if (focusInsideInspector && selectedId) {
      const targetId = selectedId;
      requestAnimationFrame(() => {
        const buttons =
          dropContainerRef.current?.querySelectorAll<HTMLElement>("[data-element-select]");
        if (!buttons) return;
        for (const button of buttons) {
          if (button.dataset.elementSelect === targetId) {
            button.focus({ preventScroll: true });
            break;
          }
        }
      });
    }
  };

  const toggleLibrary = () => {
    const next = !libraryOpen;
    reopenLibraryAfterScriptureRef.current = false;
    setLibraryOpen(next);
    if (next && !isWide) setInspectorOpen(false);
  };

  const toggleInspector = () => {
    if (inspectorOpen) {
      closeInspector();
      return;
    }
    setInspectorOpen(true);
    closeLibraryForElement(selectedId);
    if (!isWide) setLibraryOpen(false);
  };

  const toggleInspectorFor = (elementId: string) => {
    if (selectedId === elementId && inspectorOpen) {
      closeInspector();
      return;
    }
    openInspectorFor(elementId);
  };
  const leaderParam = searchParams.get("leader") === "1";
  const [readingMode, setReadingMode] = useState(() => leaderParam);
  useEffect(() => {
    if (leaderParam) setReadingMode(true);
  }, [leaderParam]);
  const [readingRoleApplied, setReadingRoleApplied] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [isDropTargetActive, setIsDropTargetActive] = useState(false);
  const dropContainerRef = useRef<HTMLDivElement>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isUnpublishing, setIsUnpublishing] = useState(false);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);

  const [pendingResponsibilityRemoval, setPendingResponsibilityRemoval] = useState<
    | { kind: "responsibility"; respId: string }
    | { kind: "assignees"; respId: string; next: Assignee[]; removed: Assignee[] }
    | null
  >(null);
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
    definitionsById: categoriesById,
  });

  const sortedServiceElements = useMemo(
    () => sortServiceElements(service?.elements ?? []),
    [service?.elements],
  );

  const dirty = useMemo(() => {
    const notesDirty = generalNotes !== (service?.notes ?? "");
    return !elementsMatch(elements, sortedServiceElements) || notesDirty;
  }, [elements, sortedServiceElements, generalNotes, service?.notes]);
  if (service && service.updatedAt !== appliedUpdatedAt) {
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
      date: service.date ? service.date.slice(0, 10) : undefined,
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
    options: { errorMessage?: string } = {},
  ): Promise<boolean> => {
    if (!service) return false;
    const positioned = withPositions(next);
    setElements(positioned);
    elementsRef.current = positioned;

    if (!orgSettings.services.autoSave) return true;
    setSaveState("saving");
    try {
      await updateElements(
        {
          serviceId: service.id,
          data: { elements: positioned, updatedAt: service.updatedAt },
        },
        { silent: true },
      );
      setSaveState("saved");
      return true;
    } catch {
      setElements(fallback);
      elementsRef.current = fallback;
      setSaveState("error");
      showToast(options.errorMessage ?? t("serviceDetail.itemSaveError"), "error");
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
    showToast(logosT("ai.chat.appliedToEditor"), "success");
  };

  const declineStagedProposal = () => {
    if (stagedProposal) aiProposals.resolve(stagedProposal.key);
  };

  const selectedElement = useMemo(
    () => elements.find((element) => element.id === selectedId) ?? null,
    [elements, selectedId],
  );
  const isScriptureInspector = selectedElement?.type === "scripture";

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
              t("serviceDetail.movedAnnouncement", { position, total: reordered.length }),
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

  const handleAddElement = async (type: ElementType, afterId: string | null) => {
    const previousElements = [...elementsRef.current];
    const created: ServiceElement = {
      id: crypto.randomUUID(),
      type,
      title: elementLabel(type, t),
      content: "",
      passage: "",
      notes: "",
      position: previousElements.length,
      duration:
        type === "message"
          ? orgSettings.services.sermonDuration
          : orgSettings.services.songDuration,
    };
    const anchorIndex = afterId
      ? previousElements.findIndex((element) => element.id === afterId)
      : -1;
    const beforeId = anchorIndex >= 0 ? (previousElements[anchorIndex + 1]?.id ?? null) : null;
    const next = insertServiceElement(previousElements, created, beforeId);
    const saved = await commitElements(next, previousElements);
    if (!saved) return;

    track("service_element_added", { element_type: type });
    setAnnouncement(t("serviceDetail.addedAnnouncement", { title: created.title }));
    openInspectorFor(created.id, { startInEdit: true, closeOnDone: true });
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
    ? t("serviceDetail.timeRange", {
        start: linkedEvent.time,
        end: timing.endTime ?? linkedEvent.time,
      })
    : t("serviceDetail.notScheduled");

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

  const handleMoveToDraft = async () => {
    setIsUnpublishing(true);
    try {
      await updateService(
        { id: service.id, data: { draft: true, updatedAt: service.updatedAt } },
        { silent: true },
      );
      showToast(t("serviceDetail.backToDraftSuccess"), "success");
      track("service_unpublished");
    } catch {
      showToast(t("serviceDetail.backToDraftError"), "error");
    } finally {
      setIsUnpublishing(false);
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
    const next = removeServiceElement(current, elementId);
    const wasSelected = selectedId === elementId;
    const wasInspectorOpen = inspectorOpen;

    if (next.length === current.length) {
      track("service_element_removed", { outcome: "error" });
      return;
    }

    if (wasSelected) {
      setSelectedId(null);
      setInspectorOpen(false);
    }

    try {
      const saved = await commitElements(next, current, {
        errorMessage: t("serviceDetail.removeError"),
      });
      track("service_element_removed", { outcome: saved ? "success" : "error" });
      if (!saved && wasSelected) {
        setSelectedId(elementId);
        setInspectorOpen(wasInspectorOpen);
      }
    } catch {
      track("service_element_removed", { outcome: "error" });
      showToast(t("serviceDetail.removeError"), "error");
      if (wasSelected) {
        setSelectedId(elementId);
        setInspectorOpen(wasInspectorOpen);
      }
    }
  };

  const handleMoveElement = async (elementId: string, direction: -1 | 1) => {
    const current = elementsRef.current;
    const next = moveServiceElement(current, elementId, direction);
    if (!next) return;
    await commitElements(next, current);
    track("service_element_reordered");
  };

  const handlePatchElement = async (
    elementId: string,
    patch: Partial<ServiceElement>,
  ): Promise<boolean> => {
    if (!elementsRef.current.some((element) => element.id === elementId)) return false;
    return commitElements(patchServiceElement(elementsRef.current, elementId, patch));
  };

  const runSynced = async (action: () => Promise<unknown>) => {
    setSaveState("saving");
    try {
      await action();
      setSaveState("saved");
    } catch (error) {
      setSaveState("error");
      showToast(t("serviceDetail.eventSaveError"), "error");
      throw error;
    }
  };

  const handleOpenLibrary = () => {
    setReadingMode(false);
    setLibraryOpen(true);
    requestAnimationFrame(() => searchInputRef.current?.focus());
  };

  const handleCreateLinkedEvent = async () => {
    if (!service || isCreatingEvent) return;
    if (findLinkedEvent(service.id, agenda.events, service.date)) {
      showToast(t("serviceDetail.eventAlreadyLinked"), "info");
      return;
    }
    setIsCreatingEvent(true);
    try {
      await agenda.addEvent(
        eventDefaultsForService(service, {
          usualStartTime: orgSettings.services.usualStartTime,
          defaultType: resolveDefaultEventType(
            orgSettings.services.defaultEventType,
            resolveEventTypes(
              orgSettings.agenda.eventTypes,
              getDefaultEventTypes(t),
              orgSettings.agenda.eventTypes === undefined
                ? [orgSettings.services.defaultEventType]
                : [],
            ),
          ),
          location: linkedEvent?.location ?? null,
        }),
      );
      showToast(t("serviceDetail.eventCreated"), "success");
      setTab("event");
    } catch {
      showToast(t("serviceDetail.eventCreateError"), "error");
    } finally {
      setIsCreatingEvent(false);
    }
  };

  const handleSaveEvent = async (draft: EventDraft) => {
    if (!linkedEvent) return;
    const minutes = Number(draft.durationMinutes);
    const title = draft.title.trim();
    const dateChanged = draft.date !== toDateKey(linkedEvent.date);

    setSaveState("saving");
    try {
      await agenda.updateEvent(
        linkedEvent.id,
        {
          title,
          type: draft.type,
          date: draft.date,
          time: draft.time,
          durationMinutes: minutes,
          location: draft.location.trim() || null,
          notes: draft.notes.trim() || null,
          color: draft.color,
        },
        { silent: true },
      );

      const nameChanged = title !== service.name;
      if (canUpdateService && (nameChanged || dateChanged)) {
        await updateService(
          {
            id: service.id,
            data: {
              name: nameChanged ? title : service.name,
              ...(dateChanged ? { date: draft.date } : {}),
              updatedAt: service.updatedAt,
            },
          },
          { silent: true },
        );
      }

      const changes: { date?: boolean; location?: boolean } = {};
      if (dateChanged || draft.time !== linkedEvent.time) changes.date = true;
      if (draft.location.trim() !== (linkedEvent.location ?? "").trim()) changes.location = true;
      if (changes.date || changes.location) notifications.markChanged(linkedEvent.id, changes);

      setSaveState("saved");
    } catch (error) {
      setSaveState("error");
      throw error;
    }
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
      ? (categoriesById[responsibility.definitionId]?.label ?? t("agenda.responsibility"))
      : t("agenda.responsibility");
    return pendingResponsibilityRemoval.kind === "responsibility"
      ? {
          title: t("agenda.removeResponsibility"),
          summary: label,
          count: responsibility?.assignees.length ?? 0,
        }
      : {
          title: t("agenda.notify.removeAssigneesTitle"),
          summary: pendingResponsibilityRemoval.removed
            .map((assignee) =>
              assignee.type === "external"
                ? assignee.name
                : (organization?.members?.find((member) => member.id === assignee.memberId)?.user
                    .name ?? assignee.memberId),
            )
            .join(", "),
          count: pendingResponsibilityRemoval.removed.length,
        };
  })();

  const handleConfirmRemoval = async (notify: boolean) => {
    if (!pendingResponsibilityRemoval || !linkedEvent || !removalInfo) return;
    const responsibility = linkedEvent.responsibilities.find(
      (item) => item.id === pendingResponsibilityRemoval.respId,
    );
    const label = responsibility
      ? (categoriesById[responsibility.definitionId]?.label ?? t("agenda.responsibility"))
      : t("agenda.responsibility");

    setIsRemovingAssignment(true);
    try {
      if (pendingResponsibilityRemoval.kind === "responsibility") {
        const affected = responsibility
          ? groupAssignees(responsibility.assignees, label, isReachable)
          : [];
        await runSynced(() =>
          agenda.removeResponsibility(linkedEvent.id, pendingResponsibilityRemoval.respId),
        );
        setPendingResponsibilityRemoval(null);
        if (notify && affected.length > 0) {
          await notifications.notifyRemoval(affected).catch(() => undefined);
        }
      } else {
        const affected = groupAssignees(pendingResponsibilityRemoval.removed, label, isReachable);
        await runSynced(() =>
          agenda.updateResponsibilityAssignees(
            linkedEvent.id,
            pendingResponsibilityRemoval.respId,
            pendingResponsibilityRemoval.next,
          ),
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

  const addMenuItems: Array<{ type: ElementType; label: string; icon: React.ReactNode }> = [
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
        <Input
          ref={searchInputRef}
          placeholder={t("serviceDetailPage.searchSongsPlaceholder")}
          value={librarySearch}
          onChange={(changeEvent) => setLibrarySearch(changeEvent.target.value)}
          icon={<Search className="h-4 w-4 text-m3-secondary" />}
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-caption">
            {t("serviceDetail.songCount", { count: filteredLibrarySongs.length })}
          </span>
          <span className="text-caption hidden sm:inline">
            {t("serviceDetail.libraryDragHint")}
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
        {t("serviceDetail.libraryHint")}
      </p>
    </div>
  );

  return (
    <div
      data-tour="service-builder"
      className="relative flex h-full flex-1 flex-col overflow-hidden bg-m3-bg"
    >
      {!readingMode && stagedProposal && (
        <AiServiceProposalPanel
          proposal={stagedProposal}
          current={elements}
          currentNotes={generalNotes}
          songTitleForId={(songId) => songById.get(songId)?.title}
          canAccept={canUpdateService}
          onAccept={acceptStagedProposal}
          onDecline={declineStagedProposal}
        />
      )}

      {!readingMode && (
        <header className="shrink-0 border-b border-m3-border bg-m3-card">
          <div className="flex flex-nowrap !items-center gap-2 px-2 py-1 sm:gap-3 sm:px-4 sm:py-2.5">
            <button
              type="button"
              onClick={() => navigate(`${slugPrefix}/services`)}
              aria-label={t("serviceDetail.backToServices")}
              title={t("serviceDetail.backToServices")}
              className="hidden h-8 min-h-8 w-8 min-w-8 shrink-0 self-center cursor-pointer items-center justify-center rounded-md p-2 text-m3-secondary transition-colors hover:bg-m3-hover hover:text-m3-text sm:inline-flex"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2">
                <h1 className="min-w-0 truncate text-title text-m3-text">{service.name}</h1>
                <span className="sr-only shrink-0 sm:not-sr-only sm:inline-flex">
                  <Badge
                    variant={service.archived ? "neutral" : service.draft ? "warning" : "success"}
                  >
                    {service.archived
                      ? t("serviceDetailPage.statusArchived")
                      : service.draft
                        ? t("serviceDetailPage.statusDraft")
                        : t("serviceDetailPage.statusPublished")}
                  </Badge>
                </span>
              </div>
              <p
                className="sr-only mt-0.5 min-w-0 items-center gap-x-1.5 text-[10px] leading-4 text-caption sm:not-sr-only sm:flex sm:text-caption"
                title={`${dateLabel} · ${timeLabel}`}
              >
                <span className="truncate">{dateLabel}</span>
                <span className="shrink-0" aria-hidden="true">
                  ·
                </span>
                <span className="shrink-0 tabular-nums">{timeLabel}</span>
                <span className="hidden shrink-0 sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden shrink-0 tabular-nums sm:inline">
                  {t("serviceDetail.planSummary", {
                    count: elements.length,
                    duration: formatClockDuration(timing.totalSeconds),
                  })}
                </span>
              </p>
            </div>

            <div className="flex w-auto max-w-full shrink-0 flex-nowrap !items-center gap-1 overflow-x-auto sm:flex-wrap sm:overflow-visible">
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="h-8 min-h-8 w-8 min-w-8 shrink-0 self-center justify-center p-0 sm:w-auto sm:min-w-0 sm:px-3"
                icon={<ListMusic className="h-4 w-4" aria-hidden="true" />}
                onClick={() => {
                  setReadingMode(true);
                  setSearchParams(
                    (previous) => {
                      const params = new URLSearchParams(previous);
                      params.set("leader", "1");
                      params.delete("tab");
                      return params;
                    },
                    { replace: true },
                  );
                  setSelectedId((current) => current ?? elementsRef.current[0]?.id ?? null);
                }}
              >
                <span className="hidden sm:inline">{t("serviceDetail.leaderLaunch")}</span>
              </Button>

              {service.draft && !service.archived && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void handlePublish()}
                  disabled={isPublishing}
                  aria-label={
                    isPublishing
                      ? t("serviceDetailPage.publishing")
                      : t("serviceDetailPage.publish")
                  }
                  className="h-8 min-h-8 w-8 min-w-8 shrink-0 self-center justify-center p-0 sm:w-auto sm:min-w-0 sm:px-3"
                  icon={
                    isPublishing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    )
                  }
                >
                  <span className="hidden sm:inline">
                    {isPublishing
                      ? t("serviceDetailPage.publishing")
                      : t("serviceDetailPage.publish")}
                  </span>
                </Button>
              )}

              {!service.draft && !service.archived && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleMoveToDraft()}
                  disabled={isUnpublishing || !canUpdateService}
                  title={t("serviceDetail.backToDraftHint")}
                  aria-label={t("serviceDetail.backToDraft")}
                  className="h-8 min-h-8 w-8 min-w-8 shrink-0 self-center justify-center p-0 sm:w-auto sm:min-w-0 sm:px-3"
                  icon={
                    isUnpublishing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    )
                  }
                >
                  <span className="hidden sm:inline">{t("serviceDetail.backToDraft")}</span>
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => printService(service, allSongs)}
                aria-label={t("common.print")}
                icon={<Printer className="h-3.5 w-3.5 text-m3-primary" aria-hidden="true" />}
                className="h-8 min-h-8 w-8 min-w-8 shrink-0 self-center justify-center p-0 sm:w-auto sm:min-w-0 sm:px-3"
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
                  aria-label={isSavingAll ? t("serviceDetailPage.savingService") : t("common.save")}
                  className="h-8 min-h-8 w-8 min-w-8 shrink-0 self-center justify-center p-0 sm:w-auto sm:min-w-0 sm:px-3"
                  icon={
                    isSavingAll ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    )
                  }
                >
                  <span className="hidden sm:inline">
                    {isSavingAll ? t("serviceDetailPage.savingService") : t("common.save")}
                  </span>
                </Button>
              )}

              <span
                className="inline-flex h-8 min-h-8 shrink-0 self-center items-center gap-1.5 rounded-lg border border-m3-control-border bg-m3-sidebar/60 px-2 text-caption"
                title={`${syncMeta.label}${saveState === "saving" ? ` · ${t("serviceDetail.saving")}` : ""}`}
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
                <span className="hidden font-semibold text-m3-secondary sm:inline">
                  {saveState === "saving"
                    ? t("serviceDetail.saving")
                    : saveState === "error"
                      ? t("serviceDetail.saveFailed")
                      : orgSettings.services.autoSave
                        ? syncMeta.label
                        : dirty
                          ? t("serviceDetail.unsavedChanges")
                          : t("serviceDetail.saved")}
                </span>
              </span>
            </div>
          </div>

          <Tabs
            items={[
              {
                id: "service",
                label: t("serviceDetail.tabs.service"),
                icon: <Music className="h-3.5 w-3.5" aria-hidden="true" />,
              },
              {
                id: "event",
                label: t("serviceDetail.tabs.event"),
                icon: <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />,
              },
              {
                id: "responsibilities",
                label: t("serviceDetail.tabs.responsibilities"),
                icon: <Users className="h-3.5 w-3.5" aria-hidden="true" />,
              },
            ]}
            value={tab}
            onChange={(next) => setTab(next as PlannerTab)}
            aria-label={t("serviceDetail.tabsLabel")}
            className="h-10 gap-0 px-1 sm:px-3 [&>button]:h-10 [&>button]:gap-1 [&>button]:px-1.5 [&>button]:text-xs sm:[&>button]:gap-2 sm:[&>button]:px-3.5 sm:[&>button]:text-sm"
          />
        </header>
      )}

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>

      {readingMode ? (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <LeaderModeStage
            serviceId={service.id}
            serviceName={service.name}
            elements={elements}
            activeId={selectedId ?? elements[0]?.id ?? null}
            onSelect={(element) => setSelectedId(element.id)}
            onPatchElement={handlePatchElement}
            onExit={() => {
              setReadingMode(false);
              setSearchParams(
                (previous) => {
                  const params = new URLSearchParams(previous);
                  params.delete("leader");
                  return params;
                },
                { replace: true },
              );
            }}
          />
        </div>
      ) : (
        tab === "service" && (
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            <SegmentedControl
              aria-label={t("serviceDetailPage.songsLibrary")}
              value={libraryOpen ? "library" : "order"}
              onChange={(pane) => {
                const showLibrary = pane === "library";
                setLibraryOpen(showLibrary);
                if (showLibrary) setInspectorOpen(false);
              }}
              fullWidth
              className="w-full md:hidden"
              items={[
                { value: "order", label: t("serviceDetailPage.serviceOrder") },
                { value: "library", label: t("serviceDetailPage.songsLibrary") },
              ]}
            />

            <div className="relative flex min-h-0 flex-1 overflow-hidden">
              {!isWide && !isPhone && (libraryOpen || inspectorOpen) && (
                <button
                  type="button"
                  aria-label={
                    inspectorOpen
                      ? t("serviceDetail.closeInspector")
                      : t("serviceDetailPage.hideLibrary")
                  }
                  onClick={() => {
                    setLibraryOpen(false);
                    setInspectorOpen(false);
                  }}
                  className="absolute inset-0 z-20 cursor-default bg-m3-bg/50 backdrop-blur-[1px]"
                />
              )}
              <aside
                aria-label={t("serviceDetailPage.songsLibrary")}
                aria-hidden={!libraryOpen}
                inert={!libraryOpen}
                className={`shrink-0 overflow-hidden bg-m3-card transition-[width,opacity,transform] duration-300 ease-in-out ${
                  isPhone
                    ? libraryOpen
                      ? "relative w-full flex-1 opacity-100"
                      : "hidden"
                    : isWide
                      ? libraryOpen
                        ? "relative w-72 border-r border-m3-border opacity-100 2xl:w-80"
                        : "pointer-events-none relative w-0 border-r-0 opacity-0"
                      : `absolute inset-0 z-30 shadow-lg ${
                          libraryOpen
                            ? "translate-x-0 opacity-100"
                            : "pointer-events-none -translate-x-full opacity-0"
                        }`
                }`}
              >
                <div className="flex h-full w-full flex-col xl:w-72 2xl:w-80">{libraryPanel}</div>
              </aside>

              <main
                className={`@container flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
                  isPhone && libraryOpen ? "hidden" : ""
                }`}
              >
                <div className="flex h-12 shrink-0 flex-nowrap items-center justify-between gap-1 overflow-hidden border-b border-m3-border bg-m3-sidebar/30 px-2 py-1 sm:h-auto sm:gap-2 sm:px-3 sm:py-2">
                  <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
                    <button
                      type="button"
                      onClick={toggleLibrary}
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
                      className={panelToggleClass(libraryOpen)}
                    >
                      <PanelLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <h2 className="hidden whitespace-nowrap text-label @min-[26rem]:inline">
                      {t("serviceDetailPage.serviceOrder")}
                    </h2>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-m3-sidebar px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-m3-secondary">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatClockDuration(timing.totalSeconds)}
                    </span>
                    {linkedEvent && timing.endTime && (
                      <span className="hidden whitespace-nowrap text-caption tabular-nums @min-[32rem]:inline">
                        {t("serviceDetail.clockRange", {
                          start: linkedEvent.time,
                          end: timing.endTime,
                        })}
                      </span>
                    )}
                    {timing.untimedCount > 0 && (
                      <span className="hidden whitespace-nowrap rounded-sm bg-m3-sidebar px-1.5 py-0.5 text-[11px] font-medium text-m3-secondary @min-[34rem]:inline">
                        {t("serviceDetail.untimedItems", { count: timing.untimedCount })}
                      </span>
                    )}
                    {timing.overrunMinutes > 0 && (
                      <Badge className="hidden shrink-0 @min-[34rem]:inline-flex" variant="warning">
                        {t("serviceDetail.overrun", { minutes: timing.overrunMinutes })}
                      </Badge>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!canUpdateService}
                      aria-haspopup="menu"
                      aria-expanded={Boolean(addMenu)}
                      aria-label={t("serviceDetail.addItem")}
                      className="h-8 min-h-8 w-8 min-w-8 shrink-0 self-center justify-center p-0 sm:w-auto sm:min-w-0 sm:px-3"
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
                      <span className="hidden sm:inline">{t("serviceDetail.addItem")}</span>
                    </Button>
                    {orgSettings.services.showNotes && (
                      <button
                        type="button"
                        onClick={() => setNotesOpen((current) => !current)}
                        aria-label={t("serviceDetail.serviceNotes")}
                        aria-expanded={notesOpen}
                        className="inline-flex h-10 min-h-10 min-w-10 items-center justify-center rounded-md text-m3-secondary hover:bg-m3-hover hover:text-m3-text sm:hidden"
                      >
                        <StickyNote className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={toggleInspector}
                      aria-pressed={inspectorOpen}
                      aria-label={
                        inspectorOpen
                          ? t("serviceDetail.closeInspector")
                          : t("serviceDetail.openInspector")
                      }
                      title={
                        inspectorOpen
                          ? t("serviceDetail.closeInspector")
                          : t("serviceDetail.openInspector")
                      }
                      className={panelToggleClass(inspectorOpen)}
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
                      className="hidden w-full cursor-pointer items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-m3-hover/60 sm:flex"
                    >
                      <StickyNote
                        className="h-3.5 w-3.5 shrink-0 text-m3-secondary"
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-m3-text">
                        {t("serviceDetail.serviceNotes")}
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
                      <div className="hidden border-t border-m3-border/60 px-3 py-2 sm:block">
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
                        {!orgSettings.services.autoSave && (
                          <div className="mt-0.5 flex items-center justify-between gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleSaveAll()}
                            >
                              {t("common.save")}
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {orgSettings.services.showNotes && notesOpen && (
                  <div className="shrink-0 border-b border-m3-border bg-m3-card px-3 py-2 sm:hidden">
                    <textarea
                      rows={3}
                      value={generalNotes}
                      onChange={(changeEvent) => setGeneralNotes(changeEvent.target.value)}
                      onFocus={() => setIsEditingGeneralNotes(true)}
                      onBlur={() => setIsEditingGeneralNotes(false)}
                      placeholder={t("serviceDetailPage.generalNotesPlaceholder")}
                      disabled={!canUpdateService}
                      className="w-full resize-y rounded-md border border-m3-border bg-m3-card px-2.5 py-2 text-sm text-m3-text focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60"
                    />
                    {!orgSettings.services.autoSave && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2"
                        onClick={() => void handleSaveAll()}
                      >
                        {t("common.save")}
                      </Button>
                    )}
                  </div>
                )}

                <div
                  ref={dropContainerRef}
                  className={`custom-scrollbar flex min-h-0 flex-1 basis-0 flex-col gap-2 overflow-y-auto overscroll-contain p-2 transition-colors sm:p-3 ${
                    isDropTargetActive ? "bg-m3-primary/5 ring-2 ring-inset ring-m3-primary/20" : ""
                  }`}
                >
                  {elements.length === 0 ? (
                    <EmptyState
                      icon={<Music className="h-6 w-6" aria-hidden="true" />}
                      title={t("serviceDetailPage.emptyOutlineTitle")}
                      description={t("serviceDetailPage.emptyOutlineDesc")}
                      actionLabel={
                        canUpdateService ? t("serviceDetailPage.viewLibrary") : undefined
                      }
                      onAction={canUpdateService ? handleOpenLibrary : undefined}
                      className="my-0"
                    />
                  ) : (
                    <div className="flex shrink-0 flex-col overflow-hidden rounded-lg border border-m3-border bg-m3-card">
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
                            onSelect={() => toggleInspectorFor(element.id)}
                            onMove={(direction) => void handleMoveElement(element.id, direction)}
                            onInsertAfter={(position) =>
                              setAddMenu({ afterId: element.id, ...position })
                            }
                            onRemove={() => void handleRemoveElement(element.id)}
                            onRestoreSong={restoreSong}
                            onAnnounceMove={(position) =>
                              setAnnouncement(
                                t("serviceDetail.movedAnnouncement", {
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
                ref={inspectorAsideRef}
                aria-label={t("serviceDetail.inspector")}
                aria-hidden={!inspectorOpen}
                inert={!inspectorOpen}
                className={`shrink-0 overflow-hidden bg-m3-card transition-[width,opacity,transform] duration-300 ease-in-out ${
                  isWide
                    ? inspectorOpen
                      ? isScriptureInspector
                        ? "relative w-[26rem] border-l border-m3-border opacity-100 2xl:w-[32rem]"
                        : "relative w-96 border-l border-m3-border opacity-100 2xl:w-[27rem]"
                      : "pointer-events-none relative w-0 border-l-0 opacity-0"
                    : `absolute inset-0 z-30 shadow-lg ${
                        inspectorOpen
                          ? "translate-x-0 opacity-100"
                          : "pointer-events-none translate-x-full opacity-0"
                      }`
                }`}
              >
                <div
                  className={`flex h-full w-full flex-col ${
                    isScriptureInspector ? "xl:w-[26rem] 2xl:w-[32rem]" : "xl:w-96 2xl:w-[27rem]"
                  }`}
                >
                  <ServiceItemInspector
                    element={selectedElement}
                    canEdit={canUpdateService}
                    songMeta={
                      selectedElement?.type === "song" && selectedElement.songId
                        ? {
                            artist: selectedElement.content,
                            ...songMetaById.get(selectedElement.songId),
                          }
                        : undefined
                    }
                    manualSuggestions={agenda.manualAssignees}
                    unavailableMemberIds={agenda.getUnavailableMemberIds(
                      linkedEvent?.date ?? service.date,
                    )}
                    sessionToken={inspectorSession.token}
                    startInEdit={inspectorSession.startInEdit}
                    closeOnDone={inspectorSession.closeOnDone}
                    onClose={closeInspector}
                    onSave={handlePatchElement}
                  />
                </div>
              </aside>
            </div>
          </div>
        )
      )}

      {!readingMode && tab === "responsibilities" && (
        <ServiceResponsibilitiesPanel
          event={linkedEvent}
          categories={categoriesById}
          canUpdate={canUpdateEvent}
          canCreateEvent={canCreateEvent}
          isCreating={isCreatingEvent}
          serviceName={service.name}
          planDurationLabel={t("serviceDetail.planSummary", {
            count: elements.length,
            duration: formatClockDuration(timing.totalSeconds),
          })}
          onCreateEvent={handleCreateLinkedEvent}
          manualSuggestions={agenda.manualAssignees}
          unavailableMemberIds={agenda.getUnavailableMemberIds(linkedEvent?.date ?? service.date)}
          onAddResponsibility={async (categoryId, assignees) => {
            if (!linkedEvent) return;
            await runSynced(() => agenda.addResponsibility(linkedEvent.id, categoryId, assignees));
          }}
          suggestAssignments={(definitionId) =>
            linkedEvent ? agenda.suggestAssignments(linkedEvent.id, definitionId) : null
          }
          onConfirmSuggestion={async (definitionId, memberIds, strategy, ruleId) => {
            if (!linkedEvent) return;
            await runSynced(() =>
              agenda.addResponsibility(
                linkedEvent.id,
                definitionId,
                memberIds.map((memberId) => ({ type: "member", memberId })),
                { source: `auto:${strategy}`, status: "pending", ruleId },
              ),
            );
          }}
          onStatusChange={async (responsibilityId, status) => {
            if (!linkedEvent) return;
            await runSynced(() =>
              agenda.setResponsibilityStatus(linkedEvent.id, responsibilityId, status),
            );
          }}
          getAssignmentConflicts={(definitionId, memberIds) =>
            linkedEvent
              ? agenda.getAssignmentConflicts(linkedEvent.id, definitionId, memberIds)
              : []
          }
          onEditAssignees={(responsibilityId) => setEditingAssigneesFor(responsibilityId)}
          onRemoveResponsibility={(responsibilityId) =>
            setPendingResponsibilityRemoval({ kind: "responsibility", respId: responsibilityId })
          }
          onOpenEvents={() => {
            if (!linkedEvent) return;
            navigate(`${slugPrefix}/events/${linkedEvent.id}`);
          }}
          onOpenEventTab={() => setTab("event")}
          notifications={notifications}
        />
      )}

      {!readingMode && tab === "event" && (
        <ServiceEventPanel
          service={service}
          event={linkedEvent}
          timing={timing}
          defaultStartTime={orgSettings.services.usualStartTime}
          canEditEvent={canUpdateEvent}
          canCreateEvent={canCreateEvent}
          isCreating={isCreatingEvent}
          onCreate={handleCreateLinkedEvent}
          onSave={handleSaveEvent}
          onOpenInEvents={() => {
            if (!linkedEvent) return;
            navigate(`${slugPrefix}/events/${linkedEvent.id}`);
          }}
          onOpenResponsibilities={() => setTab("responsibilities")}
        />
      )}

      {addMenu && (
        <ContextMenuSurface
          x={addMenu.x}
          y={addMenu.y}
          onClose={() => setAddMenu(null)}
          ariaLabel={t("serviceDetail.addItem")}
        >
          <div className="px-3 py-1.5 text-label truncate">
            {addMenu.afterId
              ? t("serviceDetail.insertAfterLabel", {
                  title:
                    elements.find((element) => element.id === addMenu.afterId)?.title ??
                    t("serviceDetailPage.untitledElement"),
                })
              : t("serviceDetail.insertAtEnd")}
          </div>
          <ContextMenuItem
            onClick={() => {
              setAddMenu(null);
              handleOpenLibrary();
            }}
          >
            <Music className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block">{t("serviceDetail.addSongFromLibrary")}</span>
              <span className="block text-[10px] font-normal text-m3-secondary">
                {t("serviceDetail.addSongFromLibraryHint")}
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
                void handleAddElement(item.type, afterId);
              }}
            >
              <span className="text-m3-secondary">{item.icon}</span>
              {item.label}
            </ContextMenuItem>
          ))}
        </ContextMenuSurface>
      )}

      {linkedEvent && editingAssigneesResponsibility && (
        <EditAssigneesModal
          isOpen={Boolean(editingAssigneesFor)}
          onClose={() => setEditingAssigneesFor(null)}
          definitionId={editingAssigneesResponsibility.definitionId}
          categoryLabel={categoriesById[editingAssigneesResponsibility.definitionId]?.label ?? ""}
          exclusiveConflictLabels={(definitionId, memberIds) =>
            resolveExclusiveConflictLabels(
              linkedEvent
                ? agenda.getAssignmentConflicts(linkedEvent.id, definitionId, memberIds)
                : [],
              categoriesById,
              t("agenda.responsibility"),
            )
          }
          eligibleMemberIds={getEligibleResponsibilityMemberIds(
            categoriesById[editingAssigneesResponsibility.definitionId] ?? {
              memberIds: [],
              teamIds: [],
            },
            organization,
            teams,
          )}
          assignees={editingAssigneesResponsibility.assignees}
          manualSuggestions={agenda.manualAssignees}
          onSubmit={async (assignees: Assignee[]) => {
            const previous = editingAssigneesResponsibility.assignees;
            const removed = previous.filter(
              (assignee) =>
                !assignees.some(
                  (next) =>
                    next.type === assignee.type &&
                    (next.type === "member"
                      ? assignee.type === "member" && next.memberId === assignee.memberId
                      : assignee.type === "external" && next.name.trim() === assignee.name.trim()),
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
            await runSynced(() =>
              agenda.updateResponsibilityAssignees(
                linkedEvent.id,
                editingAssigneesResponsibility.id,
                assignees,
              ),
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
