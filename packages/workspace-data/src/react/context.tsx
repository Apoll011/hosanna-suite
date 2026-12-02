import type { Interpolation } from "@hosanna/i18n";
import { createContext, useContext, type ReactNode } from "react";

export type WorkspaceToastKind = "success" | "error" | "info" | "warning";

export interface WorkspaceDataBindings {
  t: (key: string, variables?: Interpolation) => string;
  showToast: (message: string, type?: WorkspaceToastKind) => void;
  track: (event: string, properties?: Record<string, unknown>) => void;
}

const WorkspaceDataContext = createContext<WorkspaceDataBindings | null>(null);

export function WorkspaceDataProvider({
  value,
  children,
}: {
  value: WorkspaceDataBindings;
  children: ReactNode;
}) {
  return <WorkspaceDataContext.Provider value={value}>{children}</WorkspaceDataContext.Provider>;
}

export function useWorkspaceDataBindings(): WorkspaceDataBindings {
  const value = useContext(WorkspaceDataContext);
  if (!value) {
    throw new Error("Workspace data hooks require WorkspaceDataProvider");
  }
  return value;
}
