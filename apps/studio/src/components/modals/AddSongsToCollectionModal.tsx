/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Button, Input, Modal, activateOnKey } from "@hosanna/ui";
import { useI18n } from "@/src/lib/i18n";
import { Collection, Song } from "@hosanna/workspace-data/types";
import { Check, Search } from "lucide-react";
import React, { useMemo, useState } from "react";

interface AddSongsToCollectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  collection: Collection;
  allSongs: Song[];
  onAddSongs: (songIds: string[]) => Promise<void>;
}

export const AddSongsToCollectionModal: React.FC<AddSongsToCollectionModalProps> = ({
  isOpen,
  onClose,
  collection,
  allSongs,
  onAddSongs,
}) => {
  const { t } = useI18n();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSongIds, setSelectedSongIds] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);

  const existingSongIds = useMemo(() => {
    return new Set(collection.songIds || []);
  }, [collection.songIds]);

  const availableSongs = useMemo(() => {
    const list = allSongs.filter((song) => !existingSongIds.has(song.id));
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter(
      (song) =>
        song.title.toLowerCase().includes(q) ||
        song.artist.toLowerCase().includes(q) ||
        song.tags?.some((tag) => tag.toLowerCase().includes(q)),
    );
  }, [allSongs, existingSongIds, searchQuery]);

  const toggleSelect = (id: string) => {
    setSelectedSongIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedSongIds.size === availableSongs.length) {
      setSelectedSongIds(new Set());
    } else {
      setSelectedSongIds(new Set(availableSongs.map((s) => s.id)));
    }
  };

  const handleSubmit = async () => {
    if (selectedSongIds.size === 0) return;
    setIsSubmitting(true);
    try {
      await onAddSongs(Array.from(selectedSongIds));
      setSelectedSongIds(new Set());
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t("misc.collectionModals.addSongsTitle", { name: collection.name })}
    >
      <div className="flex flex-col gap-4 max-h-[75vh]">
        <div className="relative">
          <Input
            placeholder={t("misc.collectionModals.searchSongsPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            icon={<Search className="w-4 h-4 text-m3-input" />}
          />
        </div>

        <div className="flex items-center justify-between text-xs text-m3-secondary px-1">
          <span className="tabular-nums">
            {t("misc.collectionModals.selectedCount", { count: selectedSongIds.size })}
          </span>
          {availableSongs.length > 0 && (
            <button
              type="button"
              onClick={handleSelectAll}
              className="text-m3-primary hover:underline font-semibold cursor-pointer min-h-8 px-1"
            >
              {selectedSongIds.size === availableSongs.length
                ? t("misc.collectionModals.deselectAll")
                : t("misc.collectionModals.selectAll")}
            </button>
          )}
        </div>

        <div className="flex-1 min-h-48 max-h-72 overflow-y-auto rounded-[var(--radius-lg)] border border-m3-border divide-y divide-m3-border/60">
          {availableSongs.length === 0 ? (
            <div className="py-12 text-center text-m3-secondary text-xs">
              {t("misc.collectionModals.noAvailableSongs")}
            </div>
          ) : (
            availableSongs.map((song) => {
              const isSelected = selectedSongIds.has(song.id);
              const keyMatch = song.content?.match(/\{key:\s*([^}]+)\}/i)?.[1]?.trim();

              return (
                <div
                  key={song.id}
                  role="checkbox"
                  aria-checked={isSelected}
                  tabIndex={0}
                  onClick={() => toggleSelect(song.id)}
                  onKeyDown={activateOnKey}
                  className={`flex items-center justify-between p-3 cursor-pointer transition-colors ${
                    isSelected ? "bg-m3-primary/10" : "hover:bg-m3-hover"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-5 h-5 rounded-[var(--radius-sm)] border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? "bg-m3-primary border-m3-primary text-m3-on-primary"
                          : "border-m3-control-border bg-m3-card"
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>

                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-medium text-m3-text truncate">
                        {song.title}
                      </span>
                      <span className="text-xs text-m3-secondary truncate">
                        {song.artist}
                      </span>
                    </div>
                  </div>

                  {keyMatch && (
                    <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] bg-m3-sidebar text-m3-secondary border border-m3-border">
                      {keyMatch}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-m3-border">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={selectedSongIds.size === 0 || isSubmitting}
          >
            {isSubmitting
              ? t("common.loading")
              : t("misc.collectionModals.addButton", { count: selectedSongIds.size })}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
