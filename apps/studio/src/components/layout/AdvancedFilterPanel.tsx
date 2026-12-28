import { useI18n } from "@/src/lib/i18n";
import { Folder } from "@hosanna/workspace-data/types";
import { Button, Modal, SpringDropdown, type SpringDropdownOption } from "@hosanna/ui";
import {
  Check,
  FolderOpen,
  Music,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  X,
} from "lucide-react";
import React, { useCallback, useMemo, useState } from "react";

const MUSICAL_KEYS = [
  "C",
  "C#",
  "Db",
  "D",
  "D#",
  "Eb",
  "E",
  "F",
  "F#",
  "Gb",
  "G",
  "G#",
  "Ab",
  "A",
  "A#",
  "Bb",
  "B",
  "Am",
  "Bm",
  "Cm",
  "Dm",
  "Em",
  "Fm",
  "Gm",
];

const FILTER_FIELDS = [
  "title",
  "artist",
  "content",
  "ccli",
  "album",
  "composer",
  "year",
  "tempo",
] as const;

type FilterField = (typeof FILTER_FIELDS)[number];

const RANGE_PRESETS = [
  { id: "classic", clause: "year:[* TO 1979]", labelKey: "explorer.modals.rangeClassic" },
  { id: "eighties", clause: "year:[1980 TO 1999]", labelKey: "explorer.modals.rangeEighties" },
  { id: "modern", clause: "year:[2000 TO *]", labelKey: "explorer.modals.rangeModern" },
  { id: "slow", clause: "tempo:[* TO 79]", labelKey: "explorer.modals.rangeSlow" },
  { id: "moderate", clause: "tempo:[80 TO 120]", labelKey: "explorer.modals.rangeModerate" },
  { id: "fast", clause: "tempo:[121 TO *]", labelKey: "explorer.modals.rangeFast" },
  { id: "short", clause: "duration:[* TO 179]", labelKey: "explorer.modals.rangeShort" },
  { id: "long", clause: "duration:[300 TO *]", labelKey: "explorer.modals.rangeLong" },
] as const;

interface FieldFilter {
  field: FilterField;
  value: string;
}

interface FilterDraft {
  freeText: string;
  tags: string[];
  keys: string[];
  folders: string[];
  ranges: string[];
  fields: FieldFilter[];
}

function emptyDraft(): FilterDraft {
  return { freeText: "", tags: [], keys: [], folders: [], ranges: [], fields: [] };
}

function stripQuotes(value: string): string {
  return value.replace(/^["']|["']$/g, "").trim();
}

function quoteClauseValue(value: string): string {
  if (!/\s/.test(value)) return value;
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function splitClauses(query: string): string[] {
  return query
    .split(/\s+AND\s+/)
    .map((clause) => clause.trim())
    .filter(Boolean);
}

function parseFilterQuery(query: string): FilterDraft {
  const draft = emptyDraft();
  const freeText: string[] = [];

  for (const clause of splitClauses(query)) {
    if (/^[a-z]+\s*:\s*\[[^\]]*\]$/i.test(clause)) {
      draft.ranges.push(clause);
      continue;
    }

    const tagMatch = /^tags?\s*:\s*(".*"|'.*'|\S+)$/i.exec(clause);
    if (tagMatch?.[1]) {
      draft.tags.push(stripQuotes(tagMatch[1]));
      continue;
    }

    const fieldMatch = /^([a-z]+)\s*:\s*(".*"|'.*'|\S+)$/i.exec(clause);
    if (fieldMatch?.[1] && fieldMatch[2]) {
      const field = fieldMatch[1].toLowerCase();
      const value = stripQuotes(fieldMatch[2]);

      if (field === "key") {
        draft.keys.push(value);
        continue;
      }
      if (field === "folder") {
        draft.folders.push(value);
        continue;
      }
      if (FILTER_FIELDS.includes(field as FilterField)) {
        draft.fields.push({ field: field as FilterField, value });
        continue;
      }
    }

    freeText.push(clause);
  }

  draft.freeText = freeText.join(" ");
  draft.tags = Array.from(new Set(draft.tags));
  draft.keys = Array.from(new Set(draft.keys));
  draft.folders = Array.from(new Set(draft.folders));
  draft.ranges = Array.from(new Set(draft.ranges));
  return draft;
}

function composeFilterQuery(draft: FilterDraft): string {
  const parts: string[] = [];
  if (draft.freeText.trim()) parts.push(draft.freeText.trim());

  draft.tags.forEach((tag) => parts.push(`tags:${quoteClauseValue(tag)}`));
  draft.keys.forEach((key) => parts.push(`key:${quoteClauseValue(key)}`));
  draft.folders.forEach((folder) => parts.push(`folder:${quoteClauseValue(folder)}`));
  draft.ranges.forEach((range) => parts.push(range));
  draft.fields.forEach(({ field, value }) =>
    parts.push(`${field}:${quoteClauseValue(value.trim())}`),
  );

  return parts.join(" AND ");
}

const FilterSection: React.FC<{
  icon: React.ReactNode;
  title: string;
  description?: string;
  count?: number;
  children: React.ReactNode;
}> = ({ icon, title, description, count = 0, children }) => (
  <section className="space-y-2.5 border-t border-m3-border/60 pt-4 first:border-t-0 first:pt-0">
    <div className="flex items-center gap-2">
      <span className="text-m3-secondary">{icon}</span>
      <h3 className="text-xs font-semibold text-m3-text">{title}</h3>
      {count > 0 && (
        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-m3-primary/10 px-1.5 text-[10px] font-semibold text-m3-primary">
          {count}
        </span>
      )}
    </div>
    {description && <p className="text-[11px] leading-relaxed text-m3-secondary">{description}</p>}
    {children}
  </section>
);

const FilterChip: React.FC<{
  label: string;
  selected?: boolean;
  onClick: () => void;
}> = ({ label, selected = false, onClick }) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onClick}
    className={`inline-flex min-h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
      selected
        ? "border-m3-primary bg-m3-primary text-m3-on-primary"
        : "border-m3-border bg-m3-card text-m3-secondary hover:border-m3-primary/50 hover:text-m3-primary"
    }`}
  >
    {selected && <Check className="h-3 w-3" aria-hidden="true" />}
    {label}
  </button>
);

export interface AdvancedFilterPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentQuery: string;
  onApplyQuery: (query: string) => void;
  availableTags: string[];
  availableFolders: Folder[];
  currentFolder?: Folder;
  getMatchCount?: (query: string) => number;
}

export const AdvancedFilterPanel: React.FC<AdvancedFilterPanelProps> = ({
  isOpen,
  onClose,
  currentQuery,
  onApplyQuery,
  availableTags,
  availableFolders,
  currentFolder,
  getMatchCount,
}) => {
  const { t } = useI18n();

  const [draft, setDraft] = useState<FilterDraft>(() => parseFilterQuery(currentQuery));
  const [prevOpen, setPrevOpen] = useState(isOpen);
  const [prevQuery, setPrevQuery] = useState(currentQuery);
  if (isOpen !== prevOpen || currentQuery !== prevQuery) {
    setPrevOpen(isOpen);
    setPrevQuery(currentQuery);
    if (isOpen) {
      setDraft(parseFilterQuery(currentQuery));
    }
  }

  const [field, setField] = useState<FilterField>("title");
  const [fieldValue, setFieldValue] = useState("");

  const composedQuery = useMemo(() => composeFilterQuery(draft), [draft]);
  const activeFilterCount =
    draft.tags.length +
    draft.keys.length +
    draft.folders.length +
    draft.ranges.length +
    draft.fields.length;
  const matchCount = useMemo(
    () => (getMatchCount ? getMatchCount(composedQuery) : null),
    [composedQuery, getMatchCount],
  );

  const fieldOptions = useMemo<SpringDropdownOption<FilterField>[]>(
    () => [
      { id: "title", label: t("explorer.modals.fieldTitle") },
      { id: "artist", label: t("explorer.modals.fieldArtist") },
      { id: "content", label: t("explorer.modals.fieldLyrics") },
      { id: "ccli", label: t("explorer.modals.fieldCcli") },
      { id: "album", label: t("explorer.modals.fieldAlbum") },
      { id: "composer", label: t("explorer.modals.fieldComposer") },
      { id: "year", label: t("explorer.modals.fieldYear") },
      { id: "tempo", label: t("explorer.modals.fieldTempo") },
    ],
    [t],
  );

  const fieldLabel = useCallback(
    (value: FilterField) => fieldOptions.find((option) => option.id === value)?.label ?? value,
    [fieldOptions],
  );

  const toggleTag = useCallback((tag: string) => {
    setDraft((current) => ({
      ...current,
      tags: current.tags.includes(tag)
        ? current.tags.filter((value) => value !== tag)
        : [...current.tags, tag],
    }));
  }, []);

  const toggleKey = useCallback((key: string) => {
    setDraft((current) => ({
      ...current,
      keys: current.keys.includes(key) ? [] : [key],
    }));
  }, []);

  const toggleFolder = useCallback((folder: string) => {
    setDraft((current) => ({
      ...current,
      folders: current.folders.includes(folder) ? [] : [folder],
    }));
  }, []);

  const toggleRange = useCallback((clause: string) => {
    setDraft((current) => ({
      ...current,
      ranges: current.ranges.includes(clause)
        ? current.ranges.filter((value) => value !== clause)
        : [...current.ranges, clause],
    }));
  }, []);

  const addFieldFilter = useCallback(() => {
    const value = fieldValue.trim();
    if (!value) return;

    setDraft((current) => ({
      ...current,
      fields: [...current.fields.filter((filter) => filter.field !== field), { field, value }],
    }));
    setFieldValue("");
  }, [field, fieldValue]);

  const removeTag = useCallback((tag: string) => {
    setDraft((current) => ({
      ...current,
      tags: current.tags.filter((value) => value !== tag),
    }));
  }, []);

  const removeKey = useCallback((key: string) => {
    setDraft((current) => ({ ...current, keys: current.keys.filter((value) => value !== key) }));
  }, []);

  const removeFolder = useCallback((folder: string) => {
    setDraft((current) => ({
      ...current,
      folders: current.folders.filter((value) => value !== folder),
    }));
  }, []);

  const removeRange = useCallback((clause: string) => {
    setDraft((current) => ({
      ...current,
      ranges: current.ranges.filter((value) => value !== clause),
    }));
  }, []);

  const removeField = useCallback((target: FieldFilter) => {
    setDraft((current) => ({
      ...current,
      fields: current.fields.filter(
        (filter) => filter.field !== target.field || filter.value !== target.value,
      ),
    }));
  }, []);

  const handleApply = useCallback(() => {
    onApplyQuery(composedQuery);
    onClose();
  }, [composedQuery, onApplyQuery, onClose]);

  const handleClearAll = useCallback(() => {
    setDraft(emptyDraft());
    setFieldValue("");
  }, []);

  const rangeLabel = useCallback(
    (clause: string) => {
      const preset = RANGE_PRESETS.find((item) => item.clause === clause);
      return preset ? t(preset.labelKey) : clause;
    },
    [t],
  );

  const activeChips = [
    ...draft.tags.map((tag) => ({
      key: `tag:${tag}`,
      label: t("explorer.modals.tagChip", { tag }),
      onRemove: () => removeTag(tag),
    })),
    ...draft.keys.map((key) => ({
      key: `key:${key}`,
      label: t("explorer.modals.keyChip", { key }),
      onRemove: () => removeKey(key),
    })),
    ...draft.folders.map((folder) => ({
      key: `folder:${folder}`,
      label: t("explorer.modals.folderChip", { folder }),
      onRemove: () => removeFolder(folder),
    })),
    ...draft.ranges.map((range) => ({
      key: `range:${range}`,
      label: rangeLabel(range),
      onRemove: () => removeRange(range),
    })),
    ...draft.fields.map((filter) => ({
      key: `field:${filter.field}:${filter.value}`,
      label: `${fieldLabel(filter.field)}: ${filter.value}`,
      onRemove: () => removeField(filter),
    })),
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t("explorer.modals.filterTitle")}
      maxWidth="lg"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-m3-secondary">
            {matchCount === null
              ? t("explorer.modals.activeFilterCount", { count: activeFilterCount })
              : t("explorer.modals.resultCount", { count: matchCount })}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClearAll}
              disabled={activeFilterCount === 0 && !draft.freeText.trim()}
              className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-m3-secondary transition-colors hover:text-m3-text disabled:cursor-default disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {t("explorer.modals.clearFilters")}
            </button>
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={handleApply}>
              {t("explorer.modals.applyFilters")}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-xl border border-m3-border bg-m3-sidebar/40 px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-m3-secondary" aria-hidden="true" />
          <input
            type="text"
            value={draft.freeText}
            onChange={(event) =>
              setDraft((current) => ({ ...current, freeText: event.target.value }))
            }
            placeholder={t("explorer.modals.searchPlaceholder")}
            aria-label={t("explorer.modals.searchPlaceholder")}
            className="min-w-0 flex-1 bg-transparent text-xs text-m3-text outline-none placeholder:text-m3-secondary/60"
            spellCheck={false}
          />
          {draft.freeText && (
            <button
              type="button"
              onClick={() => setDraft((current) => ({ ...current, freeText: "" }))}
              aria-label={t("explorer.modals.clearSearch")}
              className="text-m3-secondary transition-colors hover:text-m3-text"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {currentFolder && (
          <p className="px-1 text-[11px] text-m3-secondary">
            {t("explorer.modals.searchScope")}{" "}
            <span className="font-semibold text-m3-primary">{currentFolder.name}</span>
          </p>
        )}

        <div className="rounded-xl border border-m3-border/70 bg-m3-card p-3">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h3 className="text-xs font-semibold text-m3-text">
              {t("explorer.modals.activeFilters")}
            </h3>
            {activeFilterCount > 0 && (
              <span className="text-[11px] text-m3-secondary">
                {t("explorer.modals.activeFilterCount", { count: activeFilterCount })}
              </span>
            )}
          </div>
          {activeChips.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex min-h-7 items-center gap-1 rounded-full border border-m3-primary/30 bg-m3-primary/10 px-2.5 text-[11px] font-semibold text-m3-primary transition-colors hover:bg-m3-primary/15"
                >
                  <span className="max-w-48 truncate">{chip.label}</span>
                  <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-m3-secondary">{t("explorer.modals.noActiveFilters")}</p>
          )}
        </div>

        {availableTags.length > 0 && (
          <FilterSection
            icon={<Tag className="h-3.5 w-3.5" />}
            title={t("explorer.modals.tagsTitle")}
            count={draft.tags.length}
          >
            <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {availableTags.map((tag) => (
                <FilterChip
                  key={tag}
                  label={tag}
                  selected={draft.tags.includes(tag)}
                  onClick={() => toggleTag(tag)}
                />
              ))}
            </div>
          </FilterSection>
        )}

        <FilterSection
          icon={<Music className="h-3.5 w-3.5" />}
          title={t("explorer.modals.keysTitle")}
          count={draft.keys.length}
        >
          <div className="flex flex-wrap gap-1.5">
            {MUSICAL_KEYS.map((key) => (
              <FilterChip
                key={key}
                label={key}
                selected={draft.keys.includes(key)}
                onClick={() => toggleKey(key)}
              />
            ))}
          </div>
        </FilterSection>

        {availableFolders.length > 0 && (
          <FilterSection
            icon={<FolderOpen className="h-3.5 w-3.5" />}
            title={t("explorer.modals.foldersTitle")}
            count={draft.folders.length}
          >
            <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {availableFolders.map((folder) => (
                <FilterChip
                  key={folder.id}
                  label={folder.name}
                  selected={draft.folders.includes(folder.name)}
                  onClick={() => toggleFolder(folder.name)}
                />
              ))}
            </div>
          </FilterSection>
        )}

        <FilterSection
          icon={<SlidersHorizontal className="h-3.5 w-3.5" />}
          title={t("explorer.modals.rangesTitle")}
          description={t("explorer.modals.rangesDesc")}
          count={draft.ranges.length}
        >
          <div className="flex flex-wrap gap-1.5">
            {RANGE_PRESETS.map((preset) => (
              <FilterChip
                key={preset.id}
                label={t(preset.labelKey)}
                selected={draft.ranges.includes(preset.clause)}
                onClick={() => toggleRange(preset.clause)}
              />
            ))}
          </div>
        </FilterSection>

        <FilterSection
          icon={<Search className="h-3.5 w-3.5" />}
          title={t("explorer.modals.fieldsTitle")}
          description={t("explorer.modals.fieldsDesc")}
          count={draft.fields.length}
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <SpringDropdown
              mode="single"
              options={fieldOptions}
              selected={field}
              onChange={setField}
              ariaLabel={t("explorer.modals.fieldPicker")}
              className="h-9 justify-center sm:w-40"
            />
            <input
              type="text"
              value={fieldValue}
              onChange={(event) => setFieldValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addFieldFilter();
                }
              }}
              placeholder={t("explorer.modals.fieldValuePlaceholder")}
              aria-label={t("explorer.modals.fieldValuePlaceholder")}
              className="h-9 min-w-0 flex-1 rounded-md border border-m3-border bg-m3-card px-3 text-xs text-m3-text outline-none placeholder:text-m3-secondary/60 focus:border-m3-primary/50"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={addFieldFilter}
              disabled={!fieldValue.trim()}
              className="h-9"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t("explorer.modals.addFilter")}
            </Button>
          </div>
        </FilterSection>
      </div>
    </Modal>
  );
};
