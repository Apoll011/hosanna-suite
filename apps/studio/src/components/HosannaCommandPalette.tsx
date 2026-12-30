// SPDX-License-Identifier: AGPL-3.0-only
import { useI18n } from "@/src/lib/i18n";
import { isDemoMode } from "@hosanna/demo";
import { Folder, Song } from "@hosanna/workspace-data/types";
import { CommandPalette, CommandPaletteTrigger, useCan } from "@hosanna/ui";
import {
  BarChart3,
  ChevronRight,
  Download,
  Filter,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  List,
  LogOut,
  Moon,
  Move,
  Music,
  Plus,
  Printer,
  Settings,
  Trash2,
  Upload,
} from "lucide-react";
import React, { useCallback, useMemo } from "react";
import { CommandAction } from "../command-palette.types";
import { CommandPaletteProvider } from "../contexts/CommandPaletteContext";
import { useTheme } from "../contexts/ThemeContext";
import { useRxDbSearch } from "../hooks/useRxDbSearch";
import { ViewName } from "../layouts/view";
import { navigateToAuthAccount } from "../lib/authAccountHandoff";
import { useAiCommandPaletteActions } from "../logos/useAiCommandPaletteActions";
import { ActiveModal } from "./layout";

export interface HosannaCommandPaletteProps {
  children: React.ReactNode;
  slugPrefix: string;
  navigate: (path: string) => void;
  logout: () => void;
  currentFolderId?: string | null;
  currentSong?: Song | null;
  view?: ViewName;
  isSidebarCollapsed?: boolean;
  setIsSidebarCollapsed: (v: boolean) => void;
  setCurrentFolderId: (id: string | null) => void;
  openModal: (modal: ActiveModal) => void;
  handleViewModeChange: (mode: "grid" | "list") => void;
  handlePrintSong: (id: string) => void;
  setMoveSongTarget: (song: Song | null) => void;
  setTargetSongFolderId: (folderId: string) => void;
  setDeleteSongTarget: (song: Song | null) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  searchSongsDb: (query: string) => Promise<Song[]>;
  searchFoldersDb: (query: string) => Promise<Folder[]>;
  getFolderPathString: (parentId?: string | null) => string;
  cyclicFolderIds?: Set<string>;
  isDataLoading?: boolean;
}

function InnerPalette(props: HosannaCommandPaletteProps) {
  const { t, language } = useI18n();
  useAiCommandPaletteActions(t);
  const { isSearching } = useRxDbSearch({
    slugPrefix: props.slugPrefix,
    navigate: props.navigate,
    searchSongsDb: props.searchSongsDb,
    isDataLoading: props.isDataLoading,
    searchFoldersDb: props.searchFoldersDb,
    getFolderPathString: props.getFolderPathString,
    cyclicFolderIds: props.cyclicFolderIds,
  });

  return <CommandPalette isSearching={isSearching} language={language} />;
}

export function HosannaCommandPalette(props: HosannaCommandPaletteProps) {
  const {
    slugPrefix,
    navigate,
    logout,
    currentSong,
    view,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    setCurrentFolderId,
    openModal,
    handleViewModeChange,
    handlePrintSong,
    setMoveSongTarget,
    setTargetSongFolderId,
    setDeleteSongTarget,
    fileInputRef,
  } = props;

  const { t } = useI18n();
  const { toggleDarkMode } = useTheme();
  const { granted: canViewLibraryHealth } = useCan("library.health");
  const isDemo = isDemoMode();

  const triggerFileUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, [fileInputRef]);

  const staticActions = useMemo<CommandAction[]>(() => {
    return [
      {
        id: "nav-drive",
        name: t("commandPalette.navDrive"),
        shortcut: ["g", "d"],
        keywords: "drive inicio home pastas root folders",
        section: t("commandPalette.sections.navigation"),
        icon: <HardDrive className="w-4 h-4 text-sky-500" />,
        perform: () => {
          setCurrentFolderId(null);
          navigate(`${slugPrefix}/folders`);
        },
      },
      {
        id: "nav-songs",
        name: t("commandPalette.navSongs"),
        shortcut: ["g", "s"],
        keywords: "biblioteca canticos musicas songs library",
        section: t("commandPalette.sections.navigation"),
        icon: <Music className="w-4 h-4 text-sky-500" />,
        perform: () => navigate(`${slugPrefix}/songs`),
      },
      {
        id: "nav-settings",
        name: t("commandPalette.navSettings"),
        shortcut: ["g", "t"],
        keywords: "definicoes configuracoes settings preferences",
        section: t("commandPalette.sections.navigation"),
        icon: <Settings className="w-4 h-4 text-slate-500" />,
        perform: () => navigate(`${slugPrefix}/settings`),
      },
      ...(isDemo
        ? []
        : [
            {
              id: "nav-organization",
              name: t("commandPalette.navOrganization"),
              shortcut: ["g", "o"],
              keywords: "impressao printing organization organizacao",
              section: t("commandPalette.sections.navigation"),
              icon: <Printer className="w-4 h-4 text-sky-500" />,
              perform: () =>
                navigateToAuthAccount({
                  path: "/account/organization/printing",
                  returnUrl: window.location.href,
                }),
            } satisfies CommandAction,
          ]),
      ...(canViewLibraryHealth
        ? [
            {
              id: "nav-analytics",
              name: t("commandPalette.navAnalytics"),
              shortcut: ["g", "y"],
              keywords:
                "analises analytics library health qualidade saude biblioteca usage uso plan plano setlist frequencia frequency last played",
              section: t("commandPalette.sections.navigation"),
              icon: <BarChart3 className="w-4 h-4 text-amber-500" />,
              perform: () => navigate(`${slugPrefix}/analytics?tab=usage`),
            } satisfies CommandAction,
          ]
        : []),
      {
        id: "action-create-song",
        name: t("commandPalette.createSong"),
        shortcut: ["c", "s"],
        keywords: "novo cantico musica adicionar song create add",
        section: t("commandPalette.sections.quickActions"),
        icon: <Plus className="w-4 h-4 text-sky-500" />,
        perform: () => openModal("create-song"),
      },
      {
        id: "action-import-cifra",
        name: t("commandPalette.importCifra"),
        shortcut: ["c", "i"],
        keywords: "importar cifraclub cifra web url fetch",
        section: t("commandPalette.sections.quickActions"),
        icon: <Download className="w-4 h-4 text-sky-500" />,
        perform: () => openModal("cifra-import"),
      },
      {
        id: "action-create-folder",
        name: t("commandPalette.createFolder"),
        shortcut: ["c", "f"],
        keywords: "nova pasta diretorio novapasta create folder directory",
        section: t("commandPalette.sections.quickActions"),
        icon: <FolderPlus className="w-4 h-4 text-amber-500" />,
        perform: () => openModal("create-folder"),
      },
      {
        id: "action-upload-files",
        name: t("commandPalette.uploadFiles"),
        shortcut: ["u"],
        keywords: "upload carregar ficheiros chordpro sbpbackup import txt pro",
        section: t("commandPalette.sections.quickActions"),
        icon: <Upload className="w-4 h-4 text-purple-500" />,
        perform: triggerFileUpload,
      },

      {
        id: "toggle-theme",
        name: t("commandPalette.toggleTheme"),
        shortcut: ["t", "t"],
        keywords: "tema dark light modo escuro claro theme",
        section: t("commandPalette.sections.account"),
        icon: <Moon className="w-4 h-4 text-amber-500" />,
        perform: () => toggleDarkMode(),
      },
      {
        id: "toggle-sidebar",
        name: isSidebarCollapsed
          ? t("commandPalette.toggleSidebarExpand")
          : t("commandPalette.toggleSidebarCollapse"),
        shortcut: ["b", "s"],
        keywords: "sidebar menu barras lateral recolher expandir toggle",
        section: t("commandPalette.sections.account"),
        icon: <ChevronRight className="w-4 h-4 text-slate-500" />,
        perform: () => setIsSidebarCollapsed(!isSidebarCollapsed),
      },
      {
        id: "user-logout",
        name: t("commandPalette.logout"),
        keywords: "sair logout encerrar sessao exit",
        section: t("commandPalette.sections.account"),
        icon: <LogOut className="w-4 h-4 text-rose-500" />,
        perform: () => logout(),
      },
      ...(view === "explorer"
        ? [
            {
              id: "view-grid",
              name: t("commandPalette.viewGrid"),
              keywords: "vista grelha grid view layout",
              section: t("commandPalette.sections.visualization"),
              icon: <LayoutGrid className="w-4 h-4 text-slate-500" />,
              perform: () => handleViewModeChange("grid"),
            } satisfies CommandAction,
            {
              id: "view-list",
              name: t("commandPalette.viewList"),
              keywords: "vista lista list view table layout",
              section: t("commandPalette.sections.visualization"),
              icon: <List className="w-4 h-4 text-slate-500" />,
              perform: () => handleViewModeChange("list"),
            } satisfies CommandAction,
            {
              id: "open-filters",
              name: t("commandPalette.openFilters"),
              keywords: "filtros filter pesquisar tom tag artista",
              section: t("commandPalette.sections.visualization"),
              icon: <Filter className="w-4 h-4 text-slate-500" />,
              perform: () => openModal("filter"),
            } satisfies CommandAction,
          ]
        : []),
      ...(view === "song-editor" && currentSong
        ? [
            {
              id: "song-print-current",
              name: t("commandPalette.printSong", { title: currentSong.title }),
              keywords: "imprimir print pdf cantico atual",
              section: t("commandPalette.sections.currentSong"),
              icon: <Printer className="w-4 h-4 text-indigo-500" />,
              perform: () => handlePrintSong(currentSong.id),
            } satisfies CommandAction,
            {
              id: "song-move-current",
              name: t("commandPalette.moveSong", { title: currentSong.title }),
              keywords: "mover pasta move folder destination",
              section: t("commandPalette.sections.currentSong"),
              icon: <Move className="w-4 h-4 text-sky-500" />,
              perform: () => {
                setMoveSongTarget(currentSong);
                if (currentSong.folderId) setTargetSongFolderId(currentSong.folderId);
              },
            } satisfies CommandAction,
            {
              id: "song-delete-current",
              name: t("commandPalette.deleteSong", { title: currentSong.title }),
              keywords: "eliminar apagar remover delete remove",
              section: t("commandPalette.sections.currentSong"),
              icon: <Trash2 className="w-4 h-4 text-rose-500" />,
              perform: () => setDeleteSongTarget(currentSong),
            } satisfies CommandAction,
          ]
        : []),
    ];
  }, [
    slugPrefix,
    view,
    currentSong,
    isSidebarCollapsed,
    isDemo,
    canViewLibraryHealth,
    navigate,
    logout,
    setCurrentFolderId,
    openModal,
    setIsSidebarCollapsed,
    handleViewModeChange,
    handlePrintSong,
    setMoveSongTarget,
    setTargetSongFolderId,
    setDeleteSongTarget,
    toggleDarkMode,
    t,
    triggerFileUpload,
  ]);

  return (
    <CommandPaletteProvider staticActions={staticActions} storageKey="hosanna_cmd_recent_ids">
      <InnerPalette {...props} />
      {props.children}
    </CommandPaletteProvider>
  );
}

export const HosannaCommandPaletteTriggerButton: React.FC<{
  className?: string;
}> = ({ className }) => {
  const { language } = useI18n();
  return <CommandPaletteTrigger language={language} className={className} />;
};
