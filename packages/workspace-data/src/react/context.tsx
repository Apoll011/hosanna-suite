// SPDX-License-Identifier: AGPL-3.0-only
import type { Interpolation } from "@hosanna/i18n";
import { createContext, useContext, type ReactNode } from "react";

export type WorkspaceToastKind = "success" | "error" | "info" | "warning";

export interface WorkspaceOrganizationMember {
  id: string;
  userId: string;
}

export interface WorkspaceOrganization {
  id: string;
  slug?: string | null;
  metadata?: unknown;
  members?: WorkspaceOrganizationMember[];
}

export interface WorkspaceOrganizationTeam {
  id: string;
  name: string;
  memberIds: string[];
}

export interface WorkspaceDataBindings {
  t: (key: string, variables?: Interpolation) => string;
  tc?: (key: string, count: number, variables?: Interpolation) => string;
  showToast: (message: string, type?: WorkspaceToastKind) => void;
  track: (event: string, properties?: Record<string, unknown>) => void;
  organization?: WorkspaceOrganization | null;
  teams?: WorkspaceOrganizationTeam[];
  refetchOrganization?: () => Promise<void>;
  updateOrganizationMetadata?: (metadata: Record<string, unknown>) => Promise<void>;
  canNotify?: boolean;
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
