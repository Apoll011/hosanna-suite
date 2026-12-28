// SPDX-License-Identifier: AGPL-3.0-only
import { useAuth } from "@/src/contexts/AuthContext";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { usePlanningSettings } from "@/src/hooks/usePersonalSettings";
import {
  getDefaultEventTypes,
  resolveDefaultEventType,
  resolveEventTypes,
} from "@/src/lib/eventTypes";
import { useI18n } from "@/src/lib/i18n";
import { usePrint } from "@hosanna/print";
import {
  Badge,
  BatchActionFloatingBar,
  Button,
  ConfirmDialog,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSurface,
  EmptyState,
  Input,
  MarqueeSelectionBox,
  Modal,
  ServiceForm,
  SpringDropdown,
  Surface,
  Tabs,
  useCan,
  useMarqueeSelection,
  usePermissionValue,
} from "@hosanna/ui";
import { useAgenda, useAllSongs, useOrgSettings, useServices } from "@hosanna/workspace-data/react";
import type { Service } from "@hosanna/workspace-data/types";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Calendar,
  CheckSquare,
  Clock,
  Copy,
  Edit3,
  FilterX,
  ListPlus,
  MapPin,
  Printer,
  Trash2,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { track } from "../../lib/posthog";
import {
  buildServiceListEntries,
  filterServiceEntries,
  getServiceTypes,
  groupServiceEntries,
  summarizeServiceEntries,
  todayKey,
  type ServiceListEntry,
  type ServicePeriod,
  type ServiceRange,
  type ServiceStatusFilter,
  type ServiceTypeFilter,
} from "../../utils/serviceListModel";
import { eventDefaultsForService } from "../../utils/servicePlannerModel";
import { ServiceListItem } from "./ServiceListItem";

type PlanningOutletContext = {
  searchQuery?: string;
  setSearchQuery?: (value: string) => void;
};

interface ServicesPageProps {
  searchQuery?: string;
}

const STATUS_VARIANT: Record<string, "warning" | "success" | "neutral"> = {
  draft: "warning",
  published: "success",
  archived: "neutral",
};

export const ServicesPage: React.FC<ServicesPageProps> = ({ searchQuery: externalSearchQuery }) => {
  const { navigate } = useAppNavigate();
  const { t, tc, locale, language } = useI18n();
  const { organization } = useAuth();
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const context = (useOutletContext<PlanningOutletContext>() || {}) as PlanningOutletContext;
  const searchQuery =
    externalSearchQuery !== undefined ? externalSearchQuery : (context.searchQuery ?? "");
  const setSearchQuery = context.setSearchQuery;

  const { servicesQuery, createService, updateService, deleteService, isCreating, isUpdating } =
    useServices(true);
  const { events, addEvent } = useAgenda();
  const { settings: orgSettings } = useOrgSettings();
  const { settings: planningSettings } = usePlanningSettings();
  const { songsQuery } = useAllSongs();
  const { printService, printServices } = usePrint();
  const allSongs = songsQuery.data?.songs ?? [];

  const { granted: canCreateService } = useCan("service.create");
  const { granted: canCreateEvent } = useCan("agenda.create");
  const { granted: canUpdateService } = useCan("service.update");
  const { granted: canDeleteService } = useCan("service.delete");
  const { value: emptyStateAction } = usePermissionValue(
    "service.create",
    t("servicesList.createFirst"),
    undefined,
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const periodParam = searchParams.get("period");
  const period: ServicePeriod =
    periodParam === "past" || periodParam === "all" ? periodParam : "upcoming";
  const rangeParam = searchParams.get("range");
  const range: ServiceRange =
    rangeParam === "7" || rangeParam === "30" || rangeParam === "90" ? rangeParam : "any";
  const typeFilter: ServiceTypeFilter = searchParams.get("type") ?? "all";
  const statusParam = searchParams.get("status");
  const statusFilter: ServiceStatusFilter =
    statusParam === "draft" || statusParam === "published" || statusParam === "archived"
      ? statusParam
      : "all";

  const updateParams = useCallback(
    (patch: Record<string, string | null>) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(patch)) {
            if (value === null) next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const wantsCreate = searchParams.get("create") === "1" && canCreateService;
  const [previousWantsCreate, setPreviousWantsCreate] = useState(false);
  if (wantsCreate && !previousWantsCreate) {
    setPreviousWantsCreate(true);
    setIsCreateModalOpen(true);
  } else if (!wantsCreate && previousWantsCreate) {
    setPreviousWantsCreate(false);
  }

  useEffect(() => {
    if (!wantsCreate) return;
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete("create");
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams, wantsCreate]);

  const [editTarget, setEditTarget] = useState<Service | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<ServiceListEntry | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ServiceListEntry | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ServiceListEntry | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; entry: ServiceListEntry } | null>(null);
  const [listMenu, setListMenu] = useState<{ x: number; y: number } | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);
  const [isBatchDeleteOpen, setIsBatchDeleteOpen] = useState(false);
  const [isBatchArchiveOpen, setIsBatchArchiveOpen] = useState(false);
  const listContainerRef = useRef<HTMLDivElement>(null);

  const allEntries = useMemo(
    () => buildServiceListEntries(servicesQuery.data ?? [], events),
    [events, servicesQuery.data],
  );
  const activeEntries = useMemo(
    () => allEntries.filter((entry) => !entry.service.archived),
    [allEntries],
  );
  const summary = useMemo(() => summarizeServiceEntries(allEntries), [allEntries]);
  const serviceTypes = useMemo(
    () =>
      resolveEventTypes(orgSettings.agenda.eventTypes, getDefaultEventTypes(t), [
        ...getServiceTypes(allEntries),
        ...(orgSettings.agenda.eventTypes === undefined
          ? [orgSettings.services.defaultEventType]
          : []),
      ]),
    [allEntries, orgSettings.agenda.eventTypes, orgSettings.services.defaultEventType, t],
  );
  const hasUnlinkedService = useMemo(
    () => allEntries.some((entry) => !entry.eventType),
    [allEntries],
  );

  const filteredEntries = useMemo(
    () =>
      filterServiceEntries(allEntries, {
        period,
        range,
        type: typeFilter,
        status: statusFilter,
        search: searchQuery,
      }),
    [allEntries, period, range, searchQuery, statusFilter, typeFilter],
  );
  const groups = useMemo(() => groupServiceEntries(filteredEntries), [filteredEntries]);
  const orderedServiceIds = useMemo(
    () => filteredEntries.map((entry) => entry.service.id),
    [filteredEntries],
  );
  const selectable = canUpdateService || canDeleteService;

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
    setLastClickedId(null);
  }, []);

  const { selectionBox, handleMouseDown } = useMarqueeSelection({
    containerRef: listContainerRef,
    enabled: selectable,
    selectedIds,
    onSelectionChange: setSelectedIds,
    onClearSelection: clearSelection,
  });

  useEffect(() => {
    if (!selectable) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
        event.preventDefault();
        setSelectedIds(new Set(orderedServiceIds));
        setLastClickedId(null);
        return;
      }
      if (event.key === "Escape") {
        clearSelection();
        setListMenu(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [clearSelection, orderedServiceIds, selectable]);

  const openListMenu = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("[data-item-id], button, a, input, [role='menu'], [role='dialog']")) return;
    event.preventDefault();
    setListMenu({ x: event.clientX, y: event.clientY });
  }, []);

  const today = todayKey();
  const pastCount = activeEntries.filter((entry) => entry.dateKey < today).length;

  const selectedEntries = useMemo(
    () => allEntries.filter((entry) => selectedIds.has(entry.service.id)),
    [allEntries, selectedIds],
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    range !== "any" ||
    typeFilter !== "all" ||
    statusFilter !== "all";

  const rangeOptions = useMemo(
    () => [
      { id: "any" as const, label: t("servicesList.rangeAny") },
      {
        id: "7" as const,
        label: t(period === "past" ? "servicesList.rangeLast" : "servicesList.rangeNext", {
          days: 7,
        }),
      },
      {
        id: "30" as const,
        label: t(period === "past" ? "servicesList.rangeLast" : "servicesList.rangeNext", {
          days: 30,
        }),
      },
      {
        id: "90" as const,
        label: t(period === "past" ? "servicesList.rangeLast" : "servicesList.rangeNext", {
          days: 90,
        }),
      },
    ],
    [period, t],
  );

  const typeOptions = useMemo(
    () => [
      { id: "all", label: t("servicesList.typeAll") },
      ...serviceTypes.map((type) => ({ id: type, label: type })),
      ...(hasUnlinkedService ? [{ id: "none", label: t("servicesList.typeNone") }] : []),
    ],
    [hasUnlinkedService, serviceTypes, t],
  );

  const statusOptions = useMemo(
    () => [
      { id: "all" as const, label: t("servicesList.statusAll") },
      { id: "draft" as const, label: t("servicesList.statusDraft") },
      { id: "published" as const, label: t("servicesList.statusPublished") },
      { id: "archived" as const, label: t("servicesList.statusArchived") },
    ],
    [t],
  );

  const clearFilters = useCallback(() => {
    updateParams({ range: null, type: null, status: null });
    setSearchQuery?.("");
  }, [setSearchQuery, updateParams]);

  const openService = useCallback(
    (serviceId: string) => navigate(`${slugPrefix}/services/${serviceId}`),
    [navigate, slugPrefix],
  );

  const handleItemClick = useCallback(
    (event: React.MouseEvent, entryId: string) => {
      if (!selectable) {
        openService(entryId);
        return;
      }
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        setSelectedIds((previous) => {
          const next = new Set(previous);
          if (next.has(entryId)) next.delete(entryId);
          else next.add(entryId);
          return next;
        });
        setLastClickedId(entryId);
        return;
      }
      if (event.shiftKey) {
        event.preventDefault();
        const anchor = lastClickedId ?? entryId;
        const anchorIndex = orderedServiceIds.indexOf(anchor);
        const targetIndex = orderedServiceIds.indexOf(entryId);
        if (anchorIndex !== -1 && targetIndex !== -1) {
          const start = Math.min(anchorIndex, targetIndex);
          const end = Math.max(anchorIndex, targetIndex);
          setSelectedIds(new Set(orderedServiceIds.slice(start, end + 1)));
        } else {
          setSelectedIds(new Set([entryId]));
        }
        setLastClickedId(entryId);
        return;
      }
      openService(entryId);
    },
    [lastClickedId, openService, orderedServiceIds, selectable],
  );

  const handleCreateServiceSubmit = async (data: { name: string; date: string; notes: string }) => {
    const newService = await createService({
      name: data.name,
      date: data.date,
      notes: data.notes,
      elements: [],
    });
    track("service_created", { has_notes: !!data.notes });
    if (planningSettings.autoCreateEventOnServiceCreate && canCreateEvent) {
      await addEvent(
        eventDefaultsForService(newService, {
          usualStartTime: orgSettings.services.usualStartTime,
          defaultType: resolveDefaultEventType(orgSettings.services.defaultEventType, serviceTypes),
        }),
      ).catch(() => undefined);
    }
    setIsCreateModalOpen(false);
    navigate(`${slugPrefix}/services/${newService.id}`);
  };

  const handleEditServiceSubmit = async (data: { name: string; date: string; notes: string }) => {
    if (!editTarget) return;
    await updateService({
      id: editTarget.id,
      data: {
        name: data.name,
        date: data.date,
        notes: data.notes,
        updatedAt: editTarget.updatedAt,
      },
    });
    track("service_edited");
    setEditTarget(null);
  };

  const handleRescheduleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!rescheduleTarget || !rescheduleDate) return;
    try {
      await updateService({
        id: rescheduleTarget.service.id,
        data: {
          date: rescheduleDate,
          updatedAt: rescheduleTarget.service.updatedAt,
        },
      });
      track("service_rescheduled");
      setRescheduleTarget(null);
    } catch {
      return;
    }
  };

  const handleDuplicateService = async (entry: ServiceListEntry) => {
    await createService({
      name: `${entry.service.name}${t("common.copySuffix")}`,
      date: entry.service.date,
      notes: entry.service.notes || "",
      elements: entry.service.elements ?? [],
    });
    track("service_duplicated", { element_count: entry.service.elements?.length ?? 0 });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    await deleteService(deleteTarget.service.id);
    track("service_deleted", { count: 1 });
    setSelectedIds((previous) => {
      const next = new Set(previous);
      next.delete(deleteTarget.service.id);
      return next;
    });
    setDeleteTarget(null);
  };

  const handleArchiveToggle = async (entry: ServiceListEntry) => {
    const nextArchived = !entry.service.archived;
    try {
      await updateService({
        id: entry.service.id,
        data: {
          archived: nextArchived,
          updatedAt: entry.service.updatedAt,
        },
      });
      track("service_archived", { archived: nextArchived });
      setArchiveTarget(null);
      setIsBatchArchiveOpen(false);
    } catch {
      return;
    }
  };

  const handleBatchDelete = async () => {
    const ids = Array.from(selectedIds);
    await Promise.all(ids.map((id) => deleteService(id)));
    track("service_deleted", { count: ids.length });
    clearSelection();
    setIsBatchDeleteOpen(false);
  };

  const handleBatchArchive = async () => {
    const updates = selectedEntries.map((entry) =>
      updateService({
        id: entry.service.id,
        data: {
          archived: !entry.service.archived,
          updatedAt: entry.service.updatedAt,
        },
      }),
    );
    await Promise.all(updates);
    clearSelection();
    setIsBatchArchiveOpen(false);
  };

  const handlePrintSelected = () => {
    if (selectedEntries.length === 0) return;
    printServices(selectedEntries.map((entry) => ({ service: entry.service, songs: allSongs })));
  };

  const openReschedule = (entry: ServiceListEntry) => {
    setRescheduleDate(entry.dateKey);
    setRescheduleTarget(entry);
    setMenu(null);
  };

  const renderActiveFilters = () => {
    if (!hasActiveFilters) return null;
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (searchQuery.trim()) {
      chips.push({
        key: "search",
        label: `"${searchQuery.trim()}"`,
        onRemove: () => setSearchQuery?.(""),
      });
    }
    if (range !== "any") {
      const option = rangeOptions.find((item) => item.id === range);
      if (option) {
        chips.push({
          key: "range",
          label: option.label,
          onRemove: () => updateParams({ range: null }),
        });
      }
    }
    if (typeFilter !== "all") {
      const option = typeOptions.find((item) => item.id === typeFilter);
      chips.push({
        key: "type",
        label: option?.label ?? typeFilter,
        onRemove: () => updateParams({ type: null }),
      });
    }
    if (statusFilter !== "all") {
      const option = statusOptions.find((item) => item.id === statusFilter);
      if (option) {
        chips.push({
          key: "status",
          label: option.label,
          onRemove: () => updateParams({ status: null }),
        });
      }
    }

    return (
      <div
        className="flex flex-wrap items-center gap-2"
        aria-label={t("servicesList.activeFilters")}
      >
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={chip.onRemove}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-m3-border bg-m3-card px-3 text-xs font-medium text-m3-text transition-colors hover:bg-m3-hover focus-visible:outline-2 focus-visible:outline-m3-primary"
            aria-label={t("servicesList.removeFilter", { filter: chip.label })}
          >
            <span className="max-w-48 truncate">{chip.label}</span>
            <X className="h-3 w-3 shrink-0 text-m3-secondary" aria-hidden="true" />
          </button>
        ))}
        <button
          type="button"
          onClick={clearFilters}
          className="min-h-8 rounded-md px-2 text-xs font-semibold text-m3-primary hover:bg-m3-primary/10 focus-visible:outline-2 focus-visible:outline-m3-primary"
        >
          {t("servicesList.clearFilters")}
        </button>
      </div>
    );
  };

  const renderContent = () => {
    if (servicesQuery.isLoading) {
      return (
        <div className="space-y-6" aria-busy="true" aria-label={t("servicesList.loading")}>
          {[0, 1].map((group) => (
            <div key={group} className="space-y-2">
              <div className="h-5 w-32 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
              <div className="divide-y divide-m3-border/60">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="flex items-start gap-3 px-1 py-3.5 sm:px-2">
                    <div className="h-14 w-11 shrink-0 animate-pulse rounded bg-m3-hover motion-reduce:animate-none sm:w-12" />
                    <div className="flex-1 space-y-2 pt-0.5">
                      <div className="h-4 w-1/2 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
                      <div className="h-3 w-2/3 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
                      <div className="h-3 w-1/3 animate-pulse rounded bg-m3-hover motion-reduce:animate-none" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (servicesQuery.isError) {
      return (
        <EmptyState
          className="my-0 min-h-0 flex-1"
          icon={<AlertTriangle className="h-8 w-8 text-m3-warning" />}
          title={t("servicesList.errorTitle")}
          description={t("servicesList.errorDesc")}
          actionLabel={t("servicesList.retry")}
          onAction={() => void servicesQuery.refetch()}
        />
      );
    }

    if (allEntries.length === 0 && !hasActiveFilters) {
      return (
        <EmptyState
          className="my-0 min-h-0 flex-1"
          icon={<Calendar className="h-8 w-8" />}
          title={t("servicesList.noServicesTitle")}
          description={t("servicesList.noServicesDesc")}
          actionLabel={canCreateService ? emptyStateAction : undefined}
          onAction={canCreateService ? () => setIsCreateModalOpen(true) : undefined}
        />
      );
    }

    if (filteredEntries.length === 0) {
      if (statusFilter === "archived") {
        return (
          <EmptyState
            className="my-0 min-h-0 flex-1"
            icon={<Archive className="h-8 w-8" />}
            title={t("servicesList.noArchivedTitle")}
            description={t("servicesList.noArchivedDesc")}
          />
        );
      }
      if (hasActiveFilters) {
        return (
          <EmptyState
            className="my-0 min-h-0 flex-1"
            icon={<Calendar className="h-8 w-8" />}
            title={t("servicesList.noMatchTitle")}
            description={t("servicesList.noMatchDesc")}
            actionLabel={t("servicesList.clearFilters")}
            onAction={clearFilters}
          />
        );
      }
      if (period === "past") {
        return (
          <EmptyState
            className="my-0 min-h-0 flex-1"
            icon={<Calendar className="h-8 w-8" />}
            title={t("servicesList.noPastTitle")}
            description={t("servicesList.noPastDesc")}
          />
        );
      }
      return (
        <EmptyState
          className="my-0 min-h-0 flex-1"
          icon={<Calendar className="h-8 w-8" />}
          title={t("servicesList.noUpcomingTitle")}
          description={t("servicesList.noUpcomingDesc")}
          actionLabel={canCreateService ? t("servicesList.newService") : undefined}
          onAction={canCreateService ? () => setIsCreateModalOpen(true) : undefined}
        />
      );
    }

    return (
      <div className="space-y-7 pb-24">
        {groups.map((group) => {
          const [year, month] = group.key.split("-").map(Number);
          const label = new Date(year, month - 1, 1).toLocaleDateString(locale, {
            month: "long",
            year: "numeric",
          });
          return (
            <section key={group.key} aria-labelledby={`service-month-${group.key}`}>
              <div className="sticky top-0 z-10 -mx-1 mb-2 flex items-baseline justify-between gap-3 bg-m3-bg px-1 py-2">
                <h2
                  id={`service-month-${group.key}`}
                  className="text-title capitalize text-m3-text"
                >
                  {label}
                </h2>
                <span className="text-caption tabular-nums">
                  {tc("servicesList.monthCount", group.entries.length)}
                </span>
              </div>
              <ul className="divide-y divide-m3-border/60">
                {group.entries.map((entry, index) => (
                  <ServiceListItem
                    key={entry.service.id}
                    entry={entry}
                    locale={locale}
                    selected={selectedIds.has(entry.service.id)}
                    isFirst={index === 0}
                    isLast={index === group.entries.length - 1}
                    onItemClick={(event) => handleItemClick(event, entry.service.id)}
                    onOpen={() => openService(entry.service.id)}
                    onOpenMenu={({ x, y }) => setMenu({ x, y, entry })}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    );
  };

  const next = summary.next;
  const nextDate = next
    ? new Date(`${next.dateKey}T00:00:00`).toLocaleDateString(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-m3-bg">
      <div className="shrink-0 border-b border-m3-border/60 px-4 pb-2 pt-2 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            aria-label={t("servicesList.periodLabel")}
            items={[
              {
                id: "upcoming",
                label: t("servicesList.tabWithCount", {
                  label: t("servicesList.tabUpcoming"),
                  count: summary.upcomingCount,
                }),
              },
              {
                id: "past",
                label: t("servicesList.tabWithCount", {
                  label: t("servicesList.tabPast"),
                  count: pastCount,
                }),
              },
              {
                id: "all",
                label: t("servicesList.tabAll"),
              },
            ]}
            value={period}
            onChange={(value) => updateParams({ period: value === "upcoming" ? null : value })}
            className="min-w-0"
          />

          <div className="flex flex-wrap items-center gap-2">
            <SpringDropdown<ServiceRange>
              mode="single"
              ariaLabel={t("servicesList.rangeLabel")}
              options={rangeOptions}
              selected={range}
              onChange={(value) => updateParams({ range: value === "any" ? null : value })}
              startAdornment={<Calendar className="h-3.5 w-3.5" />}
            />
            <SpringDropdown
              mode="single"
              ariaLabel={t("servicesList.typeLabel")}
              options={typeOptions}
              selected={typeFilter}
              onChange={(value) => updateParams({ type: value === "all" ? null : value })}
            />
            <SpringDropdown<ServiceStatusFilter>
              mode="single"
              ariaLabel={t("servicesList.statusLabel")}
              options={statusOptions}
              selected={statusFilter}
              onChange={(value) =>
                updateParams({
                  status: value === "all" ? null : value,
                  ...(value === "archived" ? { period: "all" } : {}),
                })
              }
            />
            {canCreateService ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={<ListPlus className="h-4 w-4" />}
                onClick={() => setIsCreateModalOpen(true)}
              >
                {t("servicesList.createFirst")}
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mt-2">{renderActiveFilters()}</div>
      </div>

      <div
        ref={listContainerRef}
        role="presentation"
        onMouseDown={handleMouseDown}
        onContextMenu={openListMenu}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 sm:px-6 lg:px-8"
      >
        {allEntries.length > 0 ? (
          <Surface variant="default" padding="none" className="mb-6 mt-4 shrink-0 overflow-hidden">
            <div className="flex flex-col lg:flex-row">
              <div className="min-w-0 flex-1 border-b border-m3-border/60 p-4 lg:border-b-0 lg:border-r">
                <p className="text-label">{t("servicesList.nextService")}</p>
                {next ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openService(next.service.id)}
                      className="mt-1 block max-w-full truncate rounded-sm text-left text-title text-m3-text hover:text-m3-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
                    >
                      {next.service.name}
                    </button>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-m3-secondary">
                      <span>{nextDate}</span>
                      {next.startTime ? (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {next.startTime}
                        </span>
                      ) : null}
                      {next.location ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {next.location}
                        </span>
                      ) : null}
                      <Badge variant={STATUS_VARIANT[next.status]}>
                        {next.status === "draft"
                          ? t("servicesList.statusDraft")
                          : next.status === "published"
                            ? t("servicesList.statusPublished")
                            : t("servicesList.statusArchived")}
                      </Badge>
                    </div>
                  </>
                ) : (
                  <p className="mt-1 text-body text-m3-secondary">
                    {t("servicesList.noUpcomingTitle")}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 divide-x divide-m3-border/60 lg:w-120">
                <div className="px-3 py-3 sm:px-4">
                  <p className="text-caption">{t("servicesList.statsNext30")}</p>
                  <p className="mt-1 text-title tabular-nums">{summary.windowCount}</p>
                </div>
                <div className="px-3 py-3 sm:px-4">
                  <p className="text-caption">{t("servicesList.statsNeedsPrep")}</p>
                  <p className="mt-1 text-title tabular-nums">{summary.needsPreparation}</p>
                </div>
                <div className="px-3 py-3 sm:px-4">
                  <p className="text-caption">{t("servicesList.statsAssignments")}</p>
                  <p className="mt-1 text-title tabular-nums">{summary.assignmentsPending}</p>
                </div>
              </div>
            </div>
          </Surface>
        ) : null}

        {renderContent()}
      </div>

      <MarqueeSelectionBox box={selectionBox} />

      {listMenu ? (
        <ContextMenuSurface
          x={listMenu.x}
          y={listMenu.y}
          onClose={() => setListMenu(null)}
          ariaLabel={t("servicesList.listActions")}
        >
          {canCreateService ? (
            <ContextMenuItem
              onClick={() => {
                setListMenu(null);
                setIsCreateModalOpen(true);
              }}
            >
              <ListPlus className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("servicesList.newService")}
            </ContextMenuItem>
          ) : null}
          {canCreateService ? <ContextMenuSeparator /> : null}
          <ContextMenuItem
            disabled={!selectable || orderedServiceIds.length === 0}
            onClick={() => {
              setSelectedIds(new Set(orderedServiceIds));
              setLastClickedId(null);
              setListMenu(null);
            }}
          >
            <CheckSquare className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            {t("servicesList.selectAll")}
            <span className="ml-auto text-caption">Ctrl+A</span>
          </ContextMenuItem>
          {selectedIds.size > 0 ? (
            <ContextMenuItem
              onClick={() => {
                clearSelection();
                setListMenu(null);
              }}
            >
              <X className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("servicesList.clearSelection")}
            </ContextMenuItem>
          ) : null}
          {hasActiveFilters ? (
            <ContextMenuItem
              onClick={() => {
                clearFilters();
                setListMenu(null);
              }}
            >
              <FilterX className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("servicesList.clearFilters")}
            </ContextMenuItem>
          ) : null}
        </ContextMenuSurface>
      ) : null}

      {menu ? (
        <ContextMenuSurface
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          ariaLabel={t("servicesList.actionsFor", { name: menu.entry.service.name })}
        >
          <ContextMenuLabel>{menu.entry.service.name}</ContextMenuLabel>
          <ContextMenuItem
            onClick={() => {
              openService(menu.entry.service.id);
              setMenu(null);
            }}
          >
            <Calendar className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            {t("servicesPage.openService")}
          </ContextMenuItem>

          {canUpdateService ? (
            <ContextMenuItem
              onClick={() => {
                setEditTarget(menu.entry.service);
                setMenu(null);
              }}
            >
              <Edit3 className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("servicesPage.editNameDate")}
            </ContextMenuItem>
          ) : null}

          {canUpdateService ? (
            <ContextMenuItem onClick={() => openReschedule(menu.entry)}>
              <Clock className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("servicesList.reschedule")}
            </ContextMenuItem>
          ) : null}

          {canCreateService ? (
            <ContextMenuItem
              onClick={() => {
                void handleDuplicateService(menu.entry);
                setMenu(null);
              }}
            >
              <Copy className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              {t("servicesPage.duplicate")}
            </ContextMenuItem>
          ) : null}

          <ContextMenuItem
            onClick={() => {
              printService(menu.entry.service, allSongs);
              setMenu(null);
            }}
          >
            <Printer className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
            {t("print.buttons.printServiceShort")}
          </ContextMenuItem>

          {canUpdateService ? (
            <ContextMenuItem
              onClick={() => {
                setArchiveTarget(menu.entry);
                setMenu(null);
              }}
            >
              {menu.entry.service.archived ? (
                <ArchiveRestore className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              ) : (
                <Archive className="h-4 w-4 text-m3-secondary" aria-hidden="true" />
              )}
              {menu.entry.service.archived
                ? t("servicesPage.activateService")
                : t("servicesPage.archiveService")}
            </ContextMenuItem>
          ) : null}

          {canDeleteService ? (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem
                onClick={() => {
                  setDeleteTarget(menu.entry);
                  setMenu(null);
                }}
                className="text-m3-danger hover:bg-m3-danger/10"
              >
                <Trash2 className="h-4 w-4 text-m3-danger" aria-hidden="true" />
                {t("servicesPage.deleteService")}
              </ContextMenuItem>
            </>
          ) : null}
        </ContextMenuSurface>
      ) : null}

      <BatchActionFloatingBar
        selectedCount={selectedIds.size}
        itemLabel={t("common.services")}
        onPrint={handlePrintSelected}
        onArchive={canUpdateService ? () => setIsBatchArchiveOpen(true) : undefined}
        onDelete={canDeleteService ? () => setIsBatchDeleteOpen(true) : undefined}
        onCancel={clearSelection}
        language={language}
      />

      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title={t("servicesPage.createServiceTitle")}
      >
        <ServiceForm
          onSubmit={handleCreateServiceSubmit}
          onCancel={() => setIsCreateModalOpen(false)}
          isLoading={isCreating}
          language={language}
        />
      </Modal>

      <Modal
        isOpen={!!editTarget}
        onClose={() => setEditTarget(null)}
        title={t("servicesPage.editServiceTitle")}
      >
        {editTarget ? (
          <ServiceForm
            initialValues={{
              name: editTarget.name,
              date: editTarget.date,
              notes: editTarget.notes || "",
            }}
            onSubmit={handleEditServiceSubmit}
            onCancel={() => setEditTarget(null)}
            isLoading={isUpdating}
            language={language}
          />
        ) : null}
      </Modal>

      <Modal
        isOpen={!!rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        title={t("servicesList.rescheduleTitle")}
      >
        {rescheduleTarget ? (
          <form onSubmit={handleRescheduleSubmit} className="flex flex-col gap-4">
            <p className="text-muted">
              {t("servicesList.rescheduleHint", { name: rescheduleTarget.service.name })}
            </p>
            <Input
              label={t("servicesList.rescheduleDate")}
              type="date"
              value={rescheduleDate}
              onChange={(event) => setRescheduleDate(event.target.value)}
              required
            />
            <div className="mt-2 flex items-center justify-end gap-3 border-t border-m3-border pt-4">
              <Button type="button" variant="ghost" onClick={() => setRescheduleTarget(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" variant="primary" isLoading={isUpdating}>
                {t("common.save")}
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title={t("servicesPage.deleteService")}
        message={t("servicesPage.deleteServiceMessage", {
          name: deleteTarget?.service.name || "",
        })}
        confirmText={t("servicesPage.deleteService")}
      />

      <ConfirmDialog
        variant="primary"
        isOpen={!!archiveTarget}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => archiveTarget && handleArchiveToggle(archiveTarget)}
        title={
          archiveTarget?.service.archived
            ? t("servicesPage.activateService")
            : t("servicesPage.archiveService")
        }
        message={t("servicesPage.archiveServiceMessage", {
          action: archiveTarget?.service.archived
            ? t("servicesPage.activate")
            : t("servicesPage.archive"),
          name: archiveTarget?.service.name || "",
        })}
        confirmText={
          archiveTarget?.service.archived
            ? t("servicesPage.activateService")
            : t("servicesPage.archiveService")
        }
      />

      <ConfirmDialog
        isOpen={isBatchDeleteOpen}
        onClose={() => setIsBatchDeleteOpen(false)}
        onConfirm={handleBatchDelete}
        title={t("servicesPage.deleteAllTitle", { count: selectedIds.size })}
        message={t("servicesPage.deleteAllMessage", { count: selectedIds.size })}
        confirmText={t("servicesPage.deleteAll")}
      />

      <ConfirmDialog
        variant="primary"
        isOpen={isBatchArchiveOpen}
        onClose={() => setIsBatchArchiveOpen(false)}
        onConfirm={handleBatchArchive}
        title={t("servicesPage.archiveAllTitle", { count: selectedIds.size })}
        message={t("servicesPage.archiveAllMessage", { count: selectedIds.size })}
        confirmText={t("servicesPage.archiveAll")}
      />
    </div>
  );
};
