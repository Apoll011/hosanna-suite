// SPDX-License-Identifier: AGPL-3.0-only
import {
  apiBaseUrl,
  apiFetch,
  ensureActiveOrganizationSession,
  readApiError,
} from "@/lib/services/api";

export type UsageCategory =
  "church_copyright" | "streaming" | "streaming_plus" | "rehearsal" | "music_reproduction";

export interface ReportingSettings {
  territory: string;
  timezone: string;
  enabledCategories: UsageCategory[];
  ccliAccountReference: string | null;
  persisted: boolean;
  serviceConfirmableCategories: UsageCategory[];
}

export interface ReportOccurrence {
  recordId: string;
  date: string;
  serviceId: string | null;
  serviceName: string | null;
  source: string;
  quantity: number;
  reference: string | null;
}

export interface ReportRow {
  usageCategory: UsageCategory;
  ccliSongNumber: string | null;
  ccliNumberStatus: "present" | "missing" | "partial" | "conflict";
  songTitle: string;
  songAuthors: string | null;
  quantity: number;
  occurrences: ReportOccurrence[];
  notes: string[];
}

export interface PlannedSong {
  elementId: string | null;
  songId: string | null;
  title: string;
  ccliSongNumber: string | null;
  songFound: boolean;
}

export interface PlannedService {
  id: string;
  name: string;
  date: string;
  songs: PlannedSong[];
  confirmedCategories: UsageCategory[];
  confirmable: boolean;
}

export interface ReportIssue {
  code: string;
  severity: "warning" | "info";
  message: string;
  serviceId?: string;
  songId?: string;
  title?: string;
}

export interface CcliReport {
  period: { from: string; to: string };
  timezone: string;
  territory: string;
  categories: UsageCategory[];
  rows: ReportRow[];
  plannedServices: PlannedService[];
  issues: ReportIssue[];
  totals: {
    rowCount: number;
    totalQuantity: number;
    songCount: number;
    byCategory: Array<{ usageCategory: UsageCategory; quantity: number; rows: number }>;
  };
}

export interface ReportResponse {
  report: CcliReport;
  generatedAt: string;
  currentMonth: string;
}

export interface ReportExport {
  id: string;
  periodStart: string;
  periodEnd: string;
  timezone: string;
  territory: string;
  categories: UsageCategory[];
  format: string;
  rowCount: number;
  totalQuantity: number;
  contentHash: string;
  status: string;
  generatedAt: string;
}

export interface SongUsageRecord {
  id: string;
  serviceId: string | null;
  serviceElementId: string | null;
  songId: string | null;
  usageCategory: UsageCategory;
  occurredOn: string;
  quantity: number;
  songTitle: string;
  songAuthors: string | null;
  ccliSongNumber: string | null;
  source: "confirmed_service" | "manual";
  reference: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ManualUsageInput {
  songTitle: string;
  songAuthors?: string | null;
  ccliSongNumber?: string | null;
  usageCategory: UsageCategory;
  occurredOn: string;
  quantity: number;
  reference?: string | null;
  notes?: string | null;
}

type OrgScoped = { organizationId: string };

export const reportingApi = {
  getSettings: ({ organizationId }: OrgScoped) =>
    apiFetch<ReportingSettings>("/reporting/settings", { organizationId }),

  updateSettings: (
    { organizationId }: OrgScoped,
    input: {
      territory: string;
      timezone: string;
      enabledCategories: UsageCategory[];
      ccliAccountReference: string | null;
    },
  ) =>
    apiFetch<ReportingSettings>("/reporting/settings", {
      method: "PUT",
      organizationId,
      body: JSON.stringify(input),
    }),

  getReport: (
    { organizationId }: OrgScoped,
    period: { month: string } | { from: string; to: string },
    categories?: UsageCategory[],
  ) => {
    const params = new URLSearchParams(period);
    if (categories?.length) params.set("categories", categories.join(","));
    return apiFetch<ReportResponse>(`/reporting/report?${params.toString()}`, { organizationId });
  },

  confirmService: ({ organizationId }: OrgScoped, serviceId: string, categories: UsageCategory[]) =>
    apiFetch<{
      serviceId: string;
      categories: UsageCategory[];
      confirmedRecords: number;
      removedRecords: number;
    }>(`/reporting/services/${serviceId}/confirm`, {
      method: "POST",
      organizationId,
      body: JSON.stringify({ categories }),
    }),

  unconfirmService: ({ organizationId }: OrgScoped, serviceId: string) =>
    apiFetch<{ serviceId: string; deleted: number }>(`/reporting/services/${serviceId}/confirm`, {
      method: "DELETE",
      organizationId,
    }),

  createManualUsage: ({ organizationId }: OrgScoped, input: ManualUsageInput) =>
    apiFetch<SongUsageRecord>("/reporting/usage", {
      method: "POST",
      organizationId,
      body: JSON.stringify(input),
    }),

  updateManualUsage: (
    { organizationId }: OrgScoped,
    id: string,
    input: Partial<ManualUsageInput>,
  ) =>
    apiFetch<SongUsageRecord>(`/reporting/usage/${id}`, {
      method: "PUT",
      organizationId,
      body: JSON.stringify(input),
    }),

  deleteManualUsage: ({ organizationId }: OrgScoped, id: string) =>
    apiFetch<{ id: string; deleted: boolean }>(`/reporting/usage/${id}`, {
      method: "DELETE",
      organizationId,
    }),

  listExports: ({ organizationId }: OrgScoped) =>
    apiFetch<{ exports: ReportExport[] }>("/reporting/exports", { organizationId }),

  downloadCsv: async (
    { organizationId }: OrgScoped,
    input: { from: string; to: string; categories?: UsageCategory[] },
  ): Promise<{
    blob: Blob;
    filename: string;
    reportId: string | null;
    contentHash: string | null;
  }> => {
    await ensureActiveOrganizationSession(organizationId);
    const res = await fetch(`${apiBaseUrl()}/reporting/exports`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "text/csv" },
      body: JSON.stringify({ from: input.from, to: input.to, categories: input.categories }),
    });
    if (!res.ok) throw new Error(await readApiError(res));

    const disposition = res.headers.get("content-disposition") ?? "";
    const filename =
      /filename="([^"]+)"/.exec(disposition)?.[1] ?? `hosanna-ccli-${input.from}-${input.to}.csv`;
    return {
      blob: await res.blob(),
      filename,
      reportId: res.headers.get("x-report-id"),
      contentHash: res.headers.get("x-content-hash"),
    };
  },
};
