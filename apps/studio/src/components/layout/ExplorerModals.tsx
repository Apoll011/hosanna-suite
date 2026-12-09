/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { emitOnboardingEvent } from "@/src/lib/tour";
import { Collection, Folder, Song } from "@hosanna/workspace-data/types";
import { ConversionResult } from "@hosanna/chordpro";
import { Button, Input, Modal } from "@hosanna/ui";
import { AlertTriangle, HardDrive } from "lucide-react";
import React, { useEffect } from "react";
import { AdvancedFilterPanel } from "./AdvancedFilterPanel";
import { FolderTreeNode, getFolderDescendantIds, MoveFolderTreeItem } from "../explorer";
import { FolderForm } from "../forms/FolderForm";
import { SongForm } from "../forms/SongForm";
import { AddToCollectionModal } from "../modals/AddToCollectionModal";
import { BatchDeleteModal } from "../modals/BatchDeleteModal";
import { BatchMoveModal } from "../modals/BatchMoveModal";
import { CreateCollectionModal } from "../modals/CreateCollectionModal";
import { CustomizeFolderModal } from "../modals/CustomizeFolderModal";
import { MoveSongModal } from "../modals/MoveSongModal";
import { ThirdPartyProvidersModal } from "../modals/ThirdPartyProvidersModal";

export type ActiveModal =
  | "cifra-import"
  | "create-song"
  | "create-folder"
  | "create-collection"
  | "filter"
  | "batch-move"
  | "batch-delete"
  | "batch-add-to-collection"
  | null;

interface ExplorerModalsProps {
  activeModal: ActiveModal;
  onCloseModal: () => void;
  onOpenModal?: (modal: ActiveModal) => void;

  onCifraClubSubmit: (chordpro: ConversionResult, artist: string, title: string) => Promise<void>;

  currentFolder: Folder | undefined;
  currentFolderId: string | null;
  allFolders?: Folder[];
  onCreateSongSubmit: (data: {
    title: string;
    artist: string;
    folderId: string | null;
    tags: string[];
  }) => Promise<void>;

  onCreateFolderSubmit: (name: string) => Promise<void>;

  renameTarget: Folder | null;
  setRenameTarget: (f: Folder | null) => void;
  onRenameFolderSubmit: (name: string) => Promise<void>;

  customizeTarget?: Folder | null;
  setCustomizeTarget?: (f: Folder | null) => void;
  onCustomizeFolderSubmit?: (color: string, icon: string) => Promise<void>;

  moveFolderTarget: Folder | null;
  setMoveFolderTarget: (f: Folder | null) => void;
  targetParentFolderId: string | null;
  setTargetParentFolderId: (id: string | null) => void;
  folderTree: FolderTreeNode[];
  expandedFolderIds: Set<string>;
  toggleExpand: (id: string) => void;
  onMoveFolderSubmit: () => Promise<void>;

  deleteTarget: Folder | null;
  setDeleteTarget: (f: Folder | null) => void;
  deleteAcao: "move_to_root" | "delete_songs";
  setDeleteAcao: (a: "move_to_root" | "delete_songs") => void;
  confirmFolderName: string;
  setConfirmFolderName: (n: string) => void;
  onDeleteFolderSubmit: () => Promise<void>;

  moveSongTarget: Song | null;
  setMoveSongTarget: (s: Song | null) => void;
  targetSongFolderId: string | null;
  onMoveSongConfirm: (targetFolderId: string | null) => Promise<void>;

  deleteSongTarget: Song | null;
  setDeleteSongTarget: (s: Song | null) => void;
  onDeleteSongSubmit: () => Promise<void>;

  selectedFolderIds: Set<string>;
  selectedSongIds: Set<string>;
  disabledFolderIdsForBatchMove: Set<string>;
  onBatchMoveConfirm: (targetFolderId: string | null) => Promise<void>;

  selectedFolderObjects: Folder[];
  onBatchDeleteConfirm: (folderAction: "move_to_root" | "delete_songs") => Promise<void>;

  onBatchTagConfirm: (tags: string[], mode: "append" | "replace" | "remove") => Promise<void>;

  currentQuery: string;
  onApplyQuery: (query: string) => void;
  availableTags: string[];
  getFilterMatchCount?: (query: string) => number;

  onCreateCollectionSubmit?: (data: {
    name: string;
    description?: string | null;
    color?: string;
    icon?: string;
    image?: string | null;
  }) => Promise<void>;

  addToCollectionTarget?: Song | null;
  setAddToCollectionTarget?: (s: Song | null) => void;
  allCollections?: Collection[];
  onAddToCollectionConfirm?: (collectionId: string) => Promise<void>;
  onOpenCreateCollectionFromAdd?: () => void;
}

export const ExplorerModals: React.FC<ExplorerModalsProps> = ({
  activeModal,
  onCloseModal,
  onOpenModal,
  onCifraClubSubmit,
  currentFolder,
  currentFolderId,
  allFolders = [],
  onCreateSongSubmit,
  onCreateFolderSubmit,
  renameTarget,
  setRenameTarget,
  onRenameFolderSubmit,
  customizeTarget,
  setCustomizeTarget,
  onCustomizeFolderSubmit,
  moveFolderTarget,
  setMoveFolderTarget,
  targetParentFolderId,
  setTargetParentFolderId,
  folderTree,
  expandedFolderIds,
  toggleExpand,
  onMoveFolderSubmit,
  deleteTarget,
  setDeleteTarget,
  deleteAcao,
  setDeleteAcao,
  confirmFolderName,
  setConfirmFolderName,
  onDeleteFolderSubmit,
  moveSongTarget,
  setMoveSongTarget,
  targetSongFolderId,
  onMoveSongConfirm,
  deleteSongTarget,
  setDeleteSongTarget,
  onDeleteSongSubmit,
  selectedFolderIds,
  selectedSongIds,
  disabledFolderIdsForBatchMove,
  onBatchMoveConfirm,
  selectedFolderObjects,
  onBatchDeleteConfirm,
  currentQuery,
  onApplyQuery,
  availableTags,
  getFilterMatchCount,
  onCreateCollectionSubmit,
  addToCollectionTarget,
  setAddToCollectionTarget,
  allCollections = [],
  onAddToCollectionConfirm,
  onOpenCreateCollectionFromAdd,
}) => {
  const { t } = useI18n();

  useEffect(() => {
    if (activeModal === "create-folder") {
      emitOnboardingEvent("create-folder-modal-opened");
    } else if (activeModal === "create-song") {
      emitOnboardingEvent("create-song-modal-opened");
    } else if (activeModal === "create-collection") {
      emitOnboardingEvent("create-collection-modal-opened");
    }
  }, [activeModal]);

  return (
    <>
      <ThirdPartyProvidersModal
        isOpen={activeModal === "cifra-import"}
        handleClose={onCloseModal}
        handleSave={onCifraClubSubmit}
      />

      <Modal
        isOpen={activeModal === "create-song"}
        onClose={onCloseModal}
        dataTour="create-song-modal"
        title={
          currentFolder
            ? t("explorer.modals.createSongInFolder", {
                folder: currentFolder.name,
              })
            : t("explorer.modals.createSongInRoot")
        }
      >
        <SongForm
          initialValues={{ folderId: currentFolderId }}
          folders={allFolders}
          onSubmit={onCreateSongSubmit}
          onCancel={onCloseModal}
        />
      </Modal>

      <Modal
        isOpen={activeModal === "create-folder"}
        onClose={onCloseModal}
        dataTour="create-folder-modal"
        title={
          currentFolder
            ? t("explorer.modals.createFolderInFolder", {
                folder: currentFolder.name,
              })
            : t("explorer.modals.createFolderInRoot")
        }
      >
        <FolderForm onSubmit={onCreateFolderSubmit} onCancel={onCloseModal} />
      </Modal>

      <Modal
        isOpen={!!renameTarget}
        onClose={() => setRenameTarget(null)}
        title={t("explorer.modals.renameFolderTitle", {
          folder: renameTarget?.name || "",
        })}
      >
        <FolderForm
          initialName={renameTarget?.name || ""}
          title={t("explorer.modals.updateFolderName")}
          onSubmit={onRenameFolderSubmit}
          onCancel={() => setRenameTarget(null)}
        />
      </Modal>

      {customizeTarget && setCustomizeTarget && onCustomizeFolderSubmit && (
        <CustomizeFolderModal
          isOpen={!!customizeTarget}
          folder={customizeTarget}
          onClose={() => setCustomizeTarget(null)}
          onSave={onCustomizeFolderSubmit}
        />
      )}

      <Modal
        isOpen={!!moveFolderTarget}
        onClose={() => setMoveFolderTarget(null)}
        title={t("explorer.modals.moveFolderTitle", {
          folder: moveFolderTarget?.name || "",
        })}
      >
        <div className="flex flex-col gap-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("explorer.modals.selectDestFolder")}{" "}
            <strong className="text-slate-900 dark:text-slate-100">{moveFolderTarget?.name}</strong>
            :
          </p>

          <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
            <label className="flex items-center gap-3 p-3 border border-slate-200 dark:border-slate-800 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <input
                type="radio"
                name="targetFolderParent"
                value="root"
                checked={targetParentFolderId === null}
                onChange={() => setTargetParentFolderId(null)}
                className="text-m3-primary focus:ring-m3-primary"
              />
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <HardDrive className="w-4 h-4 text-m3-primary" />
                <span>{t("explorer.modals.rootTopLevel")}</span>
              </div>
            </label>

            <div className="flex flex-col gap-1.5 mt-1">
              {folderTree.map((node) => (
                <MoveFolderTreeItem
                  key={node.folder.id}
                  node={node}
                  selectedFolderId={targetParentFolderId}
                  onSelect={setTargetParentFolderId}
                  disabledFolderIds={
                    moveFolderTarget
                      ? getFolderDescendantIds(moveFolderTarget.id, allFolders)
                      : undefined
                  }
                  expandedFolderIds={expandedFolderIds}
                  toggleExpand={toggleExpand}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" onClick={() => setMoveFolderTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button variant="primary" onClick={onMoveFolderSubmit}>
              {t("explorer.modals.moveFolderBtn")}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!deleteTarget}
        onClose={() => {
          setDeleteTarget(null);
          setConfirmFolderName("");
          setDeleteAcao("move_to_root");
        }}
        title={t("explorer.modals.deleteFolderTitle", {
          folder: deleteTarget?.name || "",
        })}
      >
        {(deleteTarget?.folderCount || 0) + (deleteTarget?.songCount || 0) > 0 ? (
          <div className="flex flex-col gap-4">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" />
              <span>{t("explorer.modals.selectDeleteFolderOption")}</span>
            </div>

            <div className="flex flex-col gap-2.5">
              <label className="flex items-center gap-3 p-3 border border-slate-200 dark:border-slate-800 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input
                  type="radio"
                  name="deleteAcao"
                  value="move_to_root"
                  checked={deleteAcao === "move_to_root"}
                  onChange={() => {
                    setDeleteAcao("move_to_root");
                    setConfirmFolderName("");
                  }}
                  className="text-m3-primary focus:ring-m3-primary"
                />
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {t("explorer.modals.moveContentsToRoot")}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {t("explorer.modals.moveContentsToRootDesc")}
                  </span>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3 border border-rose-200 dark:border-rose-950 rounded-xl cursor-pointer hover:bg-rose-50/50 dark:hover:bg-rose-950/20">
                <input
                  type="radio"
                  name="deleteAcao"
                  value="delete_songs"
                  checked={deleteAcao === "delete_songs"}
                  onChange={() => setDeleteAcao("delete_songs")}
                  className="text-rose-600 focus:ring-rose-500"
                />
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                    {t("explorer.modals.deleteFolderAndContents")}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {t("explorer.modals.deleteFolderAndContentsDesc")}
                  </span>
                </div>
              </label>
            </div>

            {deleteAcao === "delete_songs" && (
              <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-2xl flex flex-col gap-3 text-xs">
                <div className="flex items-center gap-2 font-bold text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{t("explorer.modals.additionalSecurity")}</span>
                </div>
                <p className="text-rose-900 dark:text-rose-200 text-[11px] leading-relaxed">
                  {t("explorer.modals.deleteFolderIrreversible")}{" "}
                  <strong className="font-extrabold underline">{deleteTarget?.name}</strong> abaixo:
                </p>
                <Input
                  placeholder={t("explorer.modals.writeToConfirm", {
                    name: deleteTarget?.name || "",
                  })}
                  value={confirmFolderName}
                  onChange={(e) => setConfirmFolderName(e.target.value)}
                  className="bg-white dark:bg-slate-900 border-rose-300 dark:border-rose-800 text-xs"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-3 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <Button
                variant="ghost"
                onClick={() => {
                  setDeleteTarget(null);
                  setConfirmFolderName("");
                  setDeleteAcao("move_to_root");
                }}
              >
                {t("common.cancel")}
              </Button>
              <Button
                variant="danger"
                disabled={
                  deleteAcao === "delete_songs" &&
                  confirmFolderName.trim() !== deleteTarget?.name?.trim()
                }
                onClick={onDeleteFolderSubmit}
              >
                {t("explorer.modals.confirmDelete")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2.5">
              <label className="flex items-center gap-3 p-3 border border-slate-200 dark:border-slate-800 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {t("explorer.modals.emptyFolderDelete")}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {t("explorer.modals.emptyFolderDeleteDesc")}
                  </span>
                </div>
              </label>

              <div className="flex items-center justify-end gap-3 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setDeleteTarget(null);
                    setConfirmFolderName("");
                    setDeleteAcao("move_to_root");
                  }}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  variant="danger"
                  disabled={
                    deleteAcao === "delete_songs" &&
                    confirmFolderName.trim() !== deleteTarget?.name?.trim()
                  }
                  onClick={onDeleteFolderSubmit}
                >
                  {t("explorer.modals.confirmDelete")}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <MoveSongModal
        isOpen={!!moveSongTarget}
        onClose={() => setMoveSongTarget(null)}
        songTitle={moveSongTarget?.title}
        initialFolderId={targetSongFolderId}
        folders={allFolders}
        onConfirm={onMoveSongConfirm}
      />

      <Modal
        isOpen={!!deleteSongTarget}
        onClose={() => setDeleteSongTarget(null)}
        title={t("explorer.modals.deleteSongTitle", {
          title: deleteSongTarget?.title || "",
        })}
      >
        <div className="flex flex-col gap-4">
          <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
            <span>
              {t("explorer.modals.deleteSongWarning", {
                title: deleteSongTarget?.title || "",
              })}
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 mt-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" onClick={() => setDeleteSongTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button variant="danger" onClick={onDeleteSongSubmit}>
              {t("explorer.modals.deleteSongBtn")}
            </Button>
          </div>
        </div>
      </Modal>

      <BatchMoveModal
        isOpen={activeModal === "batch-move"}
        onClose={onCloseModal}
        selectedFoldersCount={selectedFolderIds.size}
        selectedSongsCount={selectedSongIds.size}
        disabledFolderIds={disabledFolderIdsForBatchMove}
        folders={allFolders}
        onConfirm={onBatchMoveConfirm}
      />

      <BatchDeleteModal
        isOpen={activeModal === "batch-delete"}
        onClose={onCloseModal}
        selectedFolders={selectedFolderObjects}
        selectedSongsCount={selectedSongIds.size}
        onConfirm={onBatchDeleteConfirm}
      />

      <AdvancedFilterPanel
        isOpen={activeModal === "filter"}
        onClose={onCloseModal}
        currentQuery={currentQuery}
        onApplyQuery={onApplyQuery}
        availableTags={availableTags}
        availableFolders={allFolders}
        currentFolder={currentFolder}
        getMatchCount={getFilterMatchCount}
      />

      {onCreateCollectionSubmit && (
        <CreateCollectionModal
          isOpen={activeModal === "create-collection"}
          onClose={onCloseModal}
          onSave={onCreateCollectionSubmit}
        />
      )}

      {addToCollectionTarget && setAddToCollectionTarget && onAddToCollectionConfirm && (
        <AddToCollectionModal
          isOpen={!!addToCollectionTarget}
          onClose={() => setAddToCollectionTarget(null)}
          collections={allCollections}
          songTitle={addToCollectionTarget.title}
          onConfirm={onAddToCollectionConfirm}
          onCreateNewCollection={
            onOpenModal ? () => onOpenModal("create-collection") : onOpenCreateCollectionFromAdd
          }
        />
      )}

      {onAddToCollectionConfirm && (
        <AddToCollectionModal
          isOpen={activeModal === "batch-add-to-collection"}
          onClose={onCloseModal}
          collections={allCollections}
          songCount={selectedSongIds.size}
          onConfirm={onAddToCollectionConfirm}
          onCreateNewCollection={
            onOpenModal ? () => onOpenModal("create-collection") : onOpenCreateCollectionFromAdd
          }
        />
      )}
    </>
  );
};
