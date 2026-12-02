// SPDX-License-Identifier: AGPL-3.0-only
import {
  ConfirmDialog,
  Spinner,
  Badge,
  EmptyState,
  Modal,
  useCan,
  usePermissionValue,
  Can,
} from "@hosanna/ui";
import { useAppNavigate } from "@/src/hooks/useAppNavigate";
import { useI18n } from "@/src/lib/i18n";

import { Service } from "@hosanna/workspace-data/types";
import {
  Archive,
  ArchiveRestore,
  Calendar,
  CheckSquare,
  Copy,
  Edit2,
  Plus,
  Printer,
  Trash2,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { usePrint } from "@hosanna/print";
import {
  BatchActionFloatingBar,
  MarqueeSelectionBox,
  ServiceForm,
  ServiceGridCard,
  ServiceTableRow,
  useMarqueeSelection,
} from "@hosanna/ui";
import { useAllSongs, useServices } from "@hosanna/workspace-data/react";
import { track } from "../../lib/posthog";

interface ServicesPageProps {
  searchQuery?: string;
}

type ServiceSortBy = "date" | "name";
type SortOrder = "asc" | "desc";

export const ServicesPage: React.FC<ServicesPageProps> = ({ searchQuery: externalSearchQuery }) => {
  const { navigate } = useAppNavigate();
  const { t, locale, language } = useI18n();
  const { organization } = useAuth();
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";
  const context = (useOutletContext<Record<string, unknown>>() || {}) as Record<string, unknown>;
  const viewMode = context.viewMode ?? "grid";
  const density = (context.density as "comfortable" | "compact") ?? "comfortable";
  const contextSortBy = context.sortBy;
  const contextSortOrder = context.sortOrder;
  const actualSearchQuery =
    externalSearchQuery !== undefined ? externalSearchQuery : (context.searchQuery as string) || "";

  const { servicesQuery, createService, updateService, deleteService, isCreating, isUpdating } =
    useServices();
  const { songsQuery } = useAllSongs();
  const { printService, printServices } = usePrint();
  const allSongs = songsQuery.data?.songs ?? [];

  const effectiveSortBy: ServiceSortBy = contextSortBy === "title" ? "name" : "date";
  const effectiveSortOrder: SortOrder = (contextSortOrder as SortOrder) ?? "desc";

  const showArchived = (context.showArchived as boolean) ?? false;

  const { servicesQuery: localArchivedServicesQuery } = useServices(true);

  const archivedServicesQuery =
    (context.archivedServicesQuery as typeof localArchivedServicesQuery) ??
    localArchivedServicesQuery;

  const { granted: canCreateService } = useCan("service.create");
  const [searchParams, setSearchParams] = useSearchParams();
  const { value: emptyStateAction } = usePermissionValue(
    "service.create",
    t("servicesPage.createFirstService"),
    undefined,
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
  const [deleteTarget, setDeleteTarget] = useState<Service | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Service | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    service: Service | null;
    isMulti?: boolean;
  } | null>(null);

  const [selectedServiceIds, setSelectedServiceIds] = useState<Set<string>>(new Set());
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isBatchDeleteOpen, setIsBatchDeleteOpen] = useState(false);
  const [isBatchArchiveOpen, setIsBatchArchiveOpen] = useState(false);

  const allServices: Service[] = useMemo(
    () =>
      (servicesQuery.data || []).map((s: Service) => ({
        ...s,
        archived: s.archived ?? false,
      })),
    [servicesQuery.data],
  );

  const activeServices = useMemo(() => allServices.filter((s) => !s.archived), [allServices]);

  const archivedServices = useMemo(
    () =>
      showArchived
        ? (
            (context.archivedServices as Service[] | null) ??
            archivedServicesQuery.data ??
            []
          ).filter((s) => s.archived)
        : [],
    [showArchived, context.archivedServices, archivedServicesQuery.data],
  );

  const sortServices = useCallback(
    (list: Service[]): Service[] => {
      return [...list].sort((a, b) => {
        let valA: string;
        let valB: string;
        if (effectiveSortBy === "name") {
          valA = (a.name || "").toLowerCase();
          valB = (b.name || "").toLowerCase();
        } else {
          valA = a.date || a.updatedAt || "";
          valB = b.date || b.updatedAt || "";
        }
        if (valA < valB) return effectiveSortOrder === "asc" ? -1 : 1;
        if (valA > valB) return effectiveSortOrder === "asc" ? 1 : -1;
        return 0;
      });
    },
    [effectiveSortBy, effectiveSortOrder],
  );

  const filteredServices = useMemo(() => {
    let list = activeServices;
    if (actualSearchQuery.trim()) {
      const lq = actualSearchQuery.toLowerCase();
      list = list.filter(
        (s) => s.name.toLowerCase().includes(lq) || (s.notes && s.notes.toLowerCase().includes(lq)),
      );
    }
    return sortServices(list);
  }, [activeServices, actualSearchQuery, sortServices]);

  const filteredArchivedServices = useMemo(() => {
    let list = archivedServices;
    if (actualSearchQuery.trim()) {
      const lq = actualSearchQuery.toLowerCase();
      list = list.filter(
        (s) => s.name.toLowerCase().includes(lq) || (s.notes && s.notes.toLowerCase().includes(lq)),
      );
    }
    return sortServices(list);
  }, [archivedServices, actualSearchQuery, sortServices]);

  const allVisibleServices = useMemo(
    () => (showArchived ? [...filteredServices, ...filteredArchivedServices] : filteredServices),
    [showArchived, filteredServices, filteredArchivedServices],
  );

  useEffect(() => {
    const handleClose = () => setContextMenu(null);
    window.addEventListener("click", handleClose);
    window.addEventListener("scroll", handleClose, true);
    window.addEventListener("resize", handleClose);
    return () => {
      window.removeEventListener("click", handleClose);
      window.removeEventListener("scroll", handleClose, true);
      window.removeEventListener("resize", handleClose);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      if (isTyping) return;

      if (e.key === "Escape") {
        setContextMenu(null);
        setSelectedServiceIds(new Set());
        setLastClickedId(null);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelectedServiceIds(new Set(allVisibleServices.map((s) => s.id)));
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedServiceIds.size === 0) return;
        e.preventDefault();
        if (selectedServiceIds.size === 1) {
          const service = allVisibleServices.find((s) => selectedServiceIds.has(s.id));
          if (service) setDeleteTarget(service);
        } else {
          setIsBatchDeleteOpen(true);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [allVisibleServices, selectedServiceIds]);

  const { selectionBox, handleMouseDown: handleWorkspaceMouseDown } = useMarqueeSelection({
    containerRef,
    enabled: true,
    selectedIds: selectedServiceIds,
    onSelectionChange: setSelectedServiceIds,
    onClearSelection: () => {
      setSelectedServiceIds(new Set());
      setLastClickedId(null);
    },
  });

  const handleServiceClick = useCallback(
    (e: React.MouseEvent, service: Service, allDisplayed: Service[]) => {
      e.stopPropagation();

      if (e.ctrlKey || e.metaKey) {
        setSelectedServiceIds((prev) => {
          const next = new Set(prev);
          if (next.has(service.id)) next.delete(service.id);
          else next.add(service.id);
          return next;
        });
        setLastClickedId(service.id);
      } else if (e.shiftKey && lastClickedId) {
        const allIds = allDisplayed.map((s) => s.id);
        const idx1 = allIds.indexOf(lastClickedId);
        const idx2 = allIds.indexOf(service.id);
        if (idx1 !== -1 && idx2 !== -1) {
          const start = Math.min(idx1, idx2);
          const end = Math.max(idx1, idx2);
          const rangeIds = allIds.slice(start, end + 1);
          setSelectedServiceIds(new Set(rangeIds));
        } else {
          setSelectedServiceIds(new Set([service.id]));
        }
        setLastClickedId(service.id);
      } else {
        if (selectedServiceIds.size === 1 && selectedServiceIds.has(service.id)) {
          navigate(`${slugPrefix}/services/${service.id}`);
          return;
        }
        setSelectedServiceIds(new Set([service.id]));
        setLastClickedId(service.id);
      }
    },
    [navigate, slugPrefix, lastClickedId, selectedServiceIds],
  );

  const openContextMenu = useCallback(
    (e: React.MouseEvent, service?: Service) => {
      e.preventDefault();
      e.stopPropagation();

      if (service) {
        if (!selectedServiceIds.has(service.id)) {
          setSelectedServiceIds(new Set([service.id]));
          setLastClickedId(service.id);
        }
      }

      const x = Math.max(12, Math.min(e.clientX, window.innerWidth - 240));
      const y = Math.max(12, Math.min(e.clientY, window.innerHeight - 320));
      const isMulti = service
        ? selectedServiceIds.size > 1 && selectedServiceIds.has(service.id)
        : false;

      setContextMenu({ x, y, service: service ?? null, isMulti });
    },
    [selectedServiceIds],
  );

  const handleCanvasContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest("[data-item-id]")) return;
      openContextMenu(e);
    },
    [openContextMenu],
  );

  const handleCreateServiceSubmit = async (data: { name: string; date: string; notes: string }) => {
    const newService = await createService({
      name: data.name,
      date: data.date,
      notes: data.notes,
      elements: [],
    });
    track("service_created", { has_notes: !!data.notes });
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

  const handleDuplicateService = async (service: Service) => {
    const fullElements =
      service.elements ??
      (servicesQuery.data || []).find((item: Service) => item.id === service.id)?.elements ??
      [];
    await createService({
      name: `${service.name}${t("common.copySuffix")}`,
      date: service.date,
      notes: service.notes || "",
      elements: fullElements,
    });
    track("service_duplicated", { element_count: fullElements.length });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    await deleteService(deleteTarget.id);
    track("service_deleted", { count: 1 });
    setSelectedServiceIds((prev) => {
      const next = new Set(prev);
      next.delete(deleteTarget.id);
      return next;
    });
    setDeleteTarget(null);
  };

  const handleArchiveToggle = async (service: Service) => {
    const nextArchived = !service.archived;
    try {
      await updateService({
        id: service.id,
        data: {
          archived: nextArchived,
          updatedAt: service.updatedAt,
        },
      });
      track("service_archived", { archived: nextArchived });
      setArchiveTarget(null);
      setContextMenu(null);
    } catch {
      return;
    }
  };

  const handleBatchDelete = async () => {
    const ids = Array.from(selectedServiceIds);
    await Promise.all(ids.map((id) => deleteService(id)));
    track("service_deleted", { count: ids.length });
    setSelectedServiceIds(new Set());
    setIsBatchDeleteOpen(false);
  };

  const handleBatchArchive = async () => {
    const ids = Array.from(selectedServiceIds);
    const updates = ids.map((id) => {
      const service = allVisibleServices.find((s) => s.id === id);
      if (service) {
        return updateService({
          id,
          data: {
            archived: !service.archived,
            updatedAt: service.updatedAt,
          },
        });
      }
      return Promise.resolve();
    });
    await Promise.all(updates);
    setSelectedServiceIds(new Set());
    setIsBatchArchiveOpen(false);
  };

  if (servicesQuery.isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <Spinner label={t("servicesPage.loading")} />
      </div>
    );
  }

  const hasNoItemsToShow =
    activeServices.length === 0 &&
    (!showArchived || (archivedServices.length === 0 && !archivedServicesQuery.isLoading));

  if (hasNoItemsToShow && !actualSearchQuery) {
    return (
      <div
        className="flex-1 flex flex-col w-full animate-in fade-in duration-500 overflow-y-auto h-full p-6"
        onContextMenu={handleCanvasContextMenu}
      >
        <EmptyState
          icon={<Calendar className="w-12 h-12 text-m3-primary opacity-40" />}
          title={t("servicesPage.noServicesTitle")}
          description={t("servicesPage.noServicesDesc")}
          actionLabel={emptyStateAction}
          onAction={canCreateService ? () => setIsCreateModalOpen(true) : undefined}
        />
        {contextMenu && contextMenu.service === null && (
          <div
            role="menu"
            tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === "Escape") setContextMenu(null);
            }}
            style={{ top: contextMenu.y, left: contextMenu.x }}
            className="fixed z-50 w-56 bg-m3-card border border-m3-border rounded-xl shadow-lg p-1.5 flex flex-col gap-0.5 text-xs select-none hosanna-enter"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className="px-3 py-1.5 text-label text-m3-secondary border-b border-m3-border mb-0.5 truncate">
              {t("common.services")}
            </div>
            <Can permission="service.create">
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  setIsCreateModalOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                <Plus className="w-4 h-4 text-m3-secondary shrink-0" />
                <span>{t("addressBar.newService")}</span>
              </button>
            </Can>
          </div>
        )}
        <Modal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          title={t("servicesPage.createServiceTitle")}
        >
          <ServiceForm
            onSubmit={handleCreateServiceSubmit}
            onCancel={() => setIsCreateModalOpen(false)}
            isLoading={isCreating}
          />
        </Modal>
      </div>
    );
  }

  return (
    <div
      role="presentation"
      className="flex-1 flex flex-col w-full space-y-6 animate-in fade-in duration-300 overflow-y-auto h-full relative select-none p-6"
      onMouseDown={handleWorkspaceMouseDown}
      onContextMenu={handleCanvasContextMenu}
      ref={containerRef}
    >
      {viewMode === "grid" ? (
        <div
          className={
            density === "compact"
              ? "grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-3.5"
              : "grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6"
          }
        >
          {filteredServices.length === 0 && !showArchived ? (
            <div className="col-span-full text-center py-20 text-label opacity-80">
              {t("servicesPage.noMatch")}
            </div>
          ) : (
            filteredServices.map((service) => (
              <ServiceGridCard
                key={service.id}
                service={service}
                isSelected={selectedServiceIds.has(service.id)}
                density={density}
                locale={locale}
                language={language}
                onClick={(e) => handleServiceClick(e, service, filteredServices)}
                onDoubleClick={() => navigate(`${slugPrefix}/services/${service.id}`)}
                onContextMenu={(e) => openContextMenu(e, service)}
              />
            ))
          )}

          {showArchived && (
            <>
              <div className="col-span-full flex items-center gap-3 mt-4 mb-2">
                <div className="h-px flex-1 bg-amber-500/20" />
                <span className="text-label text-amber-600 dark:text-amber-400 flex items-center gap-2">
                  <Archive className="w-3.5 h-3.5" />
                  {t("servicesPage.archivedTitle", {
                    count: filteredArchivedServices.length,
                  })}
                  {archivedServicesQuery.isLoading && <Spinner size="sm" />}
                </span>
                <div className="h-px flex-1 bg-amber-500/20" />
              </div>
              {filteredArchivedServices.length === 0 && !archivedServicesQuery.isLoading ? (
                <div className="col-span-full text-center py-8 text-m3-secondary text-xs opacity-60">
                  {t("servicesPage.noArchived")}
                </div>
              ) : (
                filteredArchivedServices.map((service) => (
                  <ServiceGridCard
                    key={service.id}
                    service={service}
                    isSelected={selectedServiceIds.has(service.id)}
                    isArchived
                    density={density}
                    locale={locale}
                    language={language}
                    onClick={(e) => handleServiceClick(e, service, filteredArchivedServices)}
                    onDoubleClick={() => navigate(`${slugPrefix}/services/${service.id}`)}
                    onContextMenu={(e) => openContextMenu(e, service)}
                  />
                ))
              )}
            </>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto border border-m3-border/40 rounded-3xl bg-m3-card shadow-sm">
          <table className="w-full text-left border-collapse select-none">
            <thead>
              <tr className="bg-m3-sidebar/40 border-b border-m3-border">
                <th className={`text-label ${density === "compact" ? "py-2.5 px-4" : "py-4 px-6"}`}>
                  {t("servicesPage.serviceName")}
                </th>
                <th className={`text-label ${density === "compact" ? "py-2.5 px-4" : "py-4 px-6"}`}>
                  {t("common.type")}
                </th>
                <th className={`text-label ${density === "compact" ? "py-2.5 px-4" : "py-4 px-6"}`}>
                  {t("servicesPage.scheduledDate")}
                </th>
                <th
                  className={`text-label ${density === "compact" ? "py-2.5 px-4" : "py-4 px-6"} text-right`}
                >
                  {t("servicesPage.actions")}
                </th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-m3-border/30 ${density === "compact" ? "text-xs" : "text-[13px]"} font-bold`}
            >
              {filteredServices.length === 0 && !showArchived ? (
                <tr>
                  <td colSpan={4} className="text-center py-12 text-m3-secondary opacity-60">
                    {t("servicesPage.noMatch")}
                  </td>
                </tr>
              ) : (
                filteredServices.map((service) => (
                  <ServiceTableRow
                    key={service.id}
                    service={service}
                    isSelected={selectedServiceIds.has(service.id)}
                    density={density}
                    locale={locale}
                    language={language}
                    onClick={(e) => handleServiceClick(e, service, filteredServices)}
                    onDoubleClick={() => navigate(`${slugPrefix}/services/${service.id}`)}
                    onContextMenu={(e) => openContextMenu(e, service)}
                  />
                ))
              )}

              {showArchived && (
                <>
                  <tr>
                    <td colSpan={4} className="py-3 px-6 bg-amber-50/50 dark:bg-amber-950/20">
                      <span className="text-label text-amber-600 dark:text-amber-400 flex items-center gap-2">
                        <Archive className="w-3.5 h-3.5" />
                        {t("servicesPage.archivedTitle", {
                          count: filteredArchivedServices.length,
                        })}
                        {archivedServicesQuery.isLoading && <Spinner size="sm" />}
                      </span>
                    </td>
                  </tr>
                  {filteredArchivedServices.length === 0 && !archivedServicesQuery.isLoading ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="text-center py-6 text-m3-secondary text-xs opacity-60"
                      >
                        {t("servicesPage.noArchived")}
                      </td>
                    </tr>
                  ) : (
                    filteredArchivedServices.map((service) => (
                      <ServiceTableRow
                        key={service.id}
                        service={service}
                        isSelected={selectedServiceIds.has(service.id)}
                        isArchived
                        density={density}
                        locale={locale}
                        language={language}
                        onClick={(e) => handleServiceClick(e, service, filteredArchivedServices)}
                        onDoubleClick={() => navigate(`${slugPrefix}/services/${service.id}`)}
                        onContextMenu={(e) => openContextMenu(e, service)}
                      />
                    ))
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>
      )}

      <BatchActionFloatingBar
        selectedCount={selectedServiceIds.size}
        itemLabel={t("common.services")}
        onPrint={() => {
          const selected = allServices.filter((s) => selectedServiceIds.has(s.id));
          if (selected.length > 0) {
            printServices(selected.map((service) => ({ service, songs: allSongs })));
          }
        }}
        onArchive={() => setIsBatchArchiveOpen(true)}
        onDelete={() => setIsBatchDeleteOpen(true)}
        onCancel={() => {
          setSelectedServiceIds(new Set());
          setLastClickedId(null);
        }}
      />

      {contextMenu && (
        <div
          role="menu"
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key === "Escape") setContextMenu(null);
          }}
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 w-56 bg-m3-card border border-m3-border rounded-xl shadow-lg p-1.5 flex flex-col gap-0.5 text-xs select-none hosanna-enter"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          {contextMenu.service === null ? (
            <>
              <div className="px-3 py-1.5 text-label text-m3-secondary border-b border-m3-border mb-0.5 truncate">
                {t("common.services")}
              </div>
              <Can permission="service.create">
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    setIsCreateModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-m3-secondary shrink-0" />
                  <span>{t("addressBar.newService")}</span>
                </button>
              </Can>
              <button
                type="button"
                onClick={() => {
                  setSelectedServiceIds(new Set(allVisibleServices.map((s) => s.id)));
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                <CheckSquare className="w-4 h-4 text-m3-secondary shrink-0" />
                <span>{t("explorer.contextMenu.selectAll")}</span>
              </button>
            </>
          ) : contextMenu.isMulti ? (
            <>
              <div className="px-3 py-1.5 text-label border-b border-m3-border mb-0.5 flex items-center justify-between">
                <span>{t("servicesPage.multiSelect")}</span>
                <Badge variant="sky">{selectedServiceIds.size}</Badge>
              </div>
              <button
                onClick={() => {
                  const selected = allServices.filter((s) => selectedServiceIds.has(s.id));
                  if (selected.length > 0) {
                    printServices(selected.map((service) => ({ service, songs: allSongs })));
                  }
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                <Printer className="w-4 h-4 text-m3-secondary" />
                <span>
                  {t("print.buttons.printCount", {
                    count: selectedServiceIds.size,
                  })}
                </span>
              </button>
              <button
                onClick={() => {
                  setIsBatchArchiveOpen(true);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                <Archive className="w-4 h-4 text-m3-secondary" />
                <span>
                  {t("servicesPage.archiveCount", {
                    count: selectedServiceIds.size,
                  })}
                </span>
              </button>
              <button
                onClick={() => {
                  setIsBatchDeleteOpen(true);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-danger hover:bg-m3-danger/10 font-semibold transition-colors text-left cursor-pointer"
              >
                <Trash2 className="w-4 h-4 text-m3-danger" />
                <span>
                  {t("servicesPage.deleteCount", {
                    count: selectedServiceIds.size,
                  })}
                </span>
              </button>
              <div className="my-1 border-t border-m3-border" />
              <button
                onClick={() => {
                  setSelectedServiceIds(new Set());
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                <X className="w-4 h-4 text-m3-secondary" />
                <span>{t("servicesPage.deselect")}</span>
              </button>
            </>
          ) : (
            <>
              <div className="px-3 py-1.5 text-label border-b border-m3-border mb-0.5 truncate">
                {contextMenu.service.name}
              </div>

              <button
                onClick={() => {
                  navigate(`${slugPrefix}/services/${contextMenu.service!.id}`);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-m3-secondary" />
                <span>{t("servicesPage.openService")}</span>
              </button>

              <button
                onClick={() => {
                  setEditTarget(contextMenu.service);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                <Edit2 className="w-4 h-4 text-m3-secondary" />
                <span>{t("servicesPage.editNameDate")}</span>
              </button>

              <button
                onClick={() => {
                  handleDuplicateService(contextMenu.service!);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                <Copy className="w-4 h-4 text-m3-secondary" />
                <span>{t("servicesPage.duplicate")}</span>
              </button>

              <button
                onClick={() => {
                  if (contextMenu.service) {
                    printService(contextMenu.service, allSongs);
                  }
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                <Printer className="w-4 h-4 text-m3-secondary" />
                <span>{t("print.buttons.printServiceShort")}</span>
              </button>

              <button
                onClick={() => {
                  handleArchiveToggle(contextMenu.service!);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-text hover:bg-m3-hover font-medium transition-colors text-left cursor-pointer"
              >
                {contextMenu.service.archived ? (
                  <ArchiveRestore className="w-4 h-4 text-m3-secondary" />
                ) : (
                  <Archive className="w-4 h-4 text-m3-secondary" />
                )}
                <span>
                  {contextMenu.service.archived
                    ? t("servicesPage.activateService")
                    : t("servicesPage.archiveService")}
                </span>
              </button>

              <div className="my-1 border-t border-m3-border" />

              <button
                onClick={() => {
                  setDeleteTarget(contextMenu.service);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 min-h-10 rounded-md text-m3-danger hover:bg-m3-danger/10 font-semibold transition-colors text-left cursor-pointer"
              >
                <Trash2 className="w-4 h-4 text-m3-danger" />
                <span>{t("servicesPage.deleteService")}</span>
              </button>
            </>
          )}
        </div>
      )}

      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title={t("servicesPage.createServiceTitle")}
      >
        <ServiceForm
          onSubmit={handleCreateServiceSubmit}
          onCancel={() => setIsCreateModalOpen(false)}
          isLoading={isCreating}
        />
      </Modal>

      <Modal
        isOpen={!!editTarget}
        onClose={() => setEditTarget(null)}
        title={t("servicesPage.editServiceTitle")}
      >
        {editTarget && (
          <ServiceForm
            initialValues={{
              name: editTarget.name,
              date: editTarget.date,
              notes: editTarget.notes || "",
            }}
            onSubmit={handleEditServiceSubmit}
            onCancel={() => setEditTarget(null)}
            isLoading={isUpdating}
          />
        )}
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title={t("servicesPage.deleteService")}
        message={t("servicesPage.deleteServiceMessage", {
          name: deleteTarget?.name || "",
        })}
        confirmText={t("servicesPage.deleteService")}
      />

      <ConfirmDialog
        variant="primary"
        isOpen={!!archiveTarget}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => archiveTarget && handleArchiveToggle(archiveTarget)}
        title={
          archiveTarget?.archived
            ? t("servicesPage.activateService")
            : t("servicesPage.archiveService")
        }
        message={t("servicesPage.archiveServiceMessage", {
          action: archiveTarget?.archived ? t("servicesPage.activate") : t("servicesPage.archive"),
          name: archiveTarget?.name || "",
        })}
        confirmText={
          archiveTarget?.archived
            ? t("servicesPage.activateService")
            : t("servicesPage.archiveService")
        }
      />

      <ConfirmDialog
        isOpen={isBatchDeleteOpen}
        onClose={() => setIsBatchDeleteOpen(false)}
        onConfirm={handleBatchDelete}
        title={t("servicesPage.deleteAllTitle", {
          count: selectedServiceIds.size,
        })}
        message={t("servicesPage.deleteAllMessage", {
          count: selectedServiceIds.size,
        })}
        confirmText={t("servicesPage.deleteAll")}
      />

      <ConfirmDialog
        variant="primary"
        isOpen={isBatchArchiveOpen}
        onClose={() => setIsBatchArchiveOpen(false)}
        onConfirm={handleBatchArchive}
        title={t("servicesPage.archiveAllTitle", {
          count: selectedServiceIds.size,
        })}
        message={t("servicesPage.archiveAllMessage", {
          count: selectedServiceIds.size,
        })}
        confirmText={t("servicesPage.archiveAll")}
      />

      <MarqueeSelectionBox box={selectionBox} />
    </div>
  );
};
