import type { Interpolation, Language } from "@hosanna/i18n";
import type { AgendaEvent, ResponsibilityCategory } from "@hosanna/workspace-data/types";
import { createContext, useContext, type ReactNode } from "react";
import type { OrgPrintSettings, PrintOptions } from "./types";

export type PrintRuntime = {
  t: (key: string, vars?: Interpolation) => string;
  tc: (key: string, count: number, vars?: Interpolation) => string;
  language: Language;
  locale: string;
  organization: {
    name: string;
    slug: string;
    logo?: string | null;
    metadata?: unknown;
    members?: Array<{
      id: string;
      user?: { name?: string | null; image?: string | null } | null;
    }>;
  } | null;
  agendaEvents?: AgendaEvent[];
  responsibilityCategories?: ResponsibilityCategory[];
  usualStartTime?: string;
  printDefaults: {
    defaults: OrgPrintSettings;
    canSave: boolean;
    save: (options: PrintOptions) => Promise<void>;
  };
  loadSongPitchOverlay: (songId: string) => { transposeVal: number; capoVal: number } | null;
  showToast: (message: string, type: "success" | "error" | "info" | "warning") => void;
  track: (event: string, properties?: Record<string, unknown>) => void;
};

const PrintRuntimeContext = createContext<PrintRuntime | null>(null);

export function PrintRuntimeProvider({
  value,
  children,
}: {
  value: PrintRuntime;
  children: ReactNode;
}) {
  return <PrintRuntimeContext.Provider value={value}>{children}</PrintRuntimeContext.Provider>;
}

export function usePrintRuntime(): PrintRuntime {
  const runtime = useContext(PrintRuntimeContext);
  if (!runtime) throw new Error("Print components require PrintRuntimeProvider");
  return runtime;
}
