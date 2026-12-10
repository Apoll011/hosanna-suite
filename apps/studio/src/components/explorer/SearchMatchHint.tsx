import { useI18n, type TranslationKey } from "@/src/lib/i18n";
import type { SearchMatchField, SongSearchMatch } from "@hosanna/workspace-data/search";
import { Search } from "lucide-react";
import React from "react";

const FIELD_KEYS: Record<SearchMatchField, TranslationKey> = {
  title: "explorer.searchMatch.title",
  artist: "explorer.searchMatch.artist",
  subtitle: "explorer.searchMatch.subtitle",
  ccli: "explorer.searchMatch.ccli",
  tags: "explorer.searchMatch.tags",
  key: "explorer.searchMatch.key",
  composer: "explorer.searchMatch.composer",
  album: "explorer.searchMatch.album",
  lyricist: "explorer.searchMatch.lyricist",
  folder: "explorer.searchMatch.folder",
  path: "explorer.searchMatch.path",
  content: "explorer.searchMatch.lyrics",
};

export const SearchMatchHint: React.FC<{ match?: SongSearchMatch }> = ({ match }) => {
  const { t } = useI18n();

  if (!match || match.matchedFields.length === 0) return null;

  const isLyricsOnly = match.matchedFields.length === 1 && match.matchedFields[0] === "content";

  if (isLyricsOnly && match.snippet) {
    return (
      <span className="mt-0.5 flex max-w-full items-center gap-1 text-[11px] leading-snug text-m3-secondary">
        <Search className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span className="truncate">
          {t("explorer.searchMatch.snippet", { snippet: match.snippet })}
        </span>
      </span>
    );
  }

  const field = match.matchedFields[0];
  if (!field) return null;

  return (
    <span className="mt-0.5 flex max-w-full items-center gap-1 text-[11px] leading-snug text-m3-secondary">
      <Search className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span className="truncate">{t(FIELD_KEYS[field])}</span>
    </span>
  );
};
