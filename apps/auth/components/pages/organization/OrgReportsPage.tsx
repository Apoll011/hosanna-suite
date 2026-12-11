// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { AccountCenter } from "@/components/account/AccountCenter";
import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import type { TranslationKey } from "@/lib/ui/i18n";
import { useI18n, type TranslateFn } from "@/lib/ui/i18n";
import {
  hasInlineServiceNotes,
  plannedServiceWarnings,
  visibleReviewIssues,
} from "@/lib/organization/reporting-view";
import {
  reportingApi,
  type CcliReport,
  type ManualUsageInput,
  type PlannedService,
  type PlannedSong,
  type ReportExport,
  type ReportRow,
  type ReportingSettings,
  type UsageCategory,
} from "@/lib/services/reporting-api";
import {
  Badge,
  Button,
  Modal,
  PageHeader,
  SegmentedControl,
  Spinner,
  Surface,
  useCan,
} from "@hosanna/ui";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Hash,
  ListMusic,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

const CATEGORY_OPTIONS: UsageCategory[] = [
  "church_copyright",
  "streaming",
  "streaming_plus",
  "rehearsal",
  "music_reproduction",
];

const TIMEZONE_OPTIONS = [
  "Europe/Lisbon",
  "Atlantic/Azores",
  "Europe/London",
  "Europe/Madrid",
  "Europe/Paris",
  "America/Sao_Paulo",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Africa/Johannesburg",
  "Asia/Singapore",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];

const inputClass =
  "w-full rounded-md border border-m3-border bg-m3-card px-3 py-2.5 text-sm text-m3-text placeholder:text-m3-secondary/70 focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60";

const selectClass = `${inputClass} cursor-pointer`;

function orgMonth(timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year =
    parts.find((part) => part.type === "year")?.value ?? String(new Date().getFullYear());
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  return `${year}-${month}`;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function ccliStatusKey(status: ReportRow["ccliNumberStatus"]): TranslationKey {
  if (status === "missing") return "accountOrg.reports.missingCcli";
  if (status === "partial") return "accountOrg.reports.partialCcli";
  if (status === "conflict") return "accountOrg.reports.conflictCcli";
  return "accountOrg.reports.ccliNumber";
}

function ReportStat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="py-3 first:pt-0 last:pb-0 sm:px-5 sm:py-0 sm:first:pl-0 sm:last:pr-0">
      <dt className="text-label">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold leading-none text-m3-text tabular-nums">
        {value}
      </dd>
      {hint ? <p className="mt-1.5 text-xs text-m3-secondary">{hint}</p> : null}
    </div>
  );
}

function ReportCcli({ row, t }: { row: ReportRow; t: TranslateFn }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {row.ccliSongNumber ? (
        <span className="inline-flex items-center gap-1 rounded-sm border border-m3-border bg-m3-card px-1.5 py-0.5 text-[11px] text-m3-secondary">
          <Hash className="h-3 w-3" aria-hidden="true" />
          <span className="font-mono text-m3-text tabular-nums">{row.ccliSongNumber}</span>
          <span className="sr-only">{t("accountOrg.reports.ccliNumber")}</span>
        </span>
      ) : null}
      {row.ccliNumberStatus !== "present" ? (
        <Badge
          variant={row.ccliNumberStatus === "conflict" ? "danger" : "warning"}
          className="gap-1"
        >
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          {t(ccliStatusKey(row.ccliNumberStatus))}
        </Badge>
      ) : null}
    </div>
  );
}

function PlannedSongRow({ song, index, t }: { song: PlannedSong; index: number; t: TranslateFn }) {
  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <span
        className="w-5 shrink-0 text-right text-[11px] font-medium text-m3-secondary tabular-nums"
        aria-hidden="true"
      >
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-m3-text">{song.title}</p>
        {!song.songFound ? (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-m3-warning">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            {t("accountOrg.reports.songUnavailable")}
          </p>
        ) : null}
      </div>
      {song.ccliSongNumber ? (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-m3-border bg-m3-card px-1.5 py-0.5 text-[11px] text-m3-secondary">
          <Hash className="h-3 w-3" aria-hidden="true" />
          <span className="font-mono text-m3-text tabular-nums">{song.ccliSongNumber}</span>
          <span className="sr-only">{t("accountOrg.reports.ccliNumber")}</span>
        </span>
      ) : (
        <Badge variant="warning" className="shrink-0 gap-1">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          {t("accountOrg.reports.noCcli")}
        </Badge>
      )}
    </li>
  );
}

interface ManualDraft {
  songTitle: string;
  songAuthors: string;
  ccliSongNumber: string;
  usageCategory: UsageCategory;
  occurredOn: string;
  quantity: number;
  reference: string;
  notes: string;
}

const EMPTY_MANUAL: ManualDraft = {
  songTitle: "",
  songAuthors: "",
  ccliSongNumber: "",
  usageCategory: "church_copyright",
  occurredOn: todayKey(),
  quantity: 1,
  reference: "",
  notes: "",
};

export function OrgReportsPage() {
  const { t, tc, locale } = useI18n();
  const { organization, isLoading: orgLoading } = useActiveOrganization();
  const canAccess = useCan("reporting.access");
  const canManage = useCan("reporting.manage");
  const canExport = useCan("reporting.export");

  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [settings, setSettings] = useState<ReportingSettings | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<ReportingSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [mode, setMode] = useState<"month" | "range">("month");
  const [month, setMonth] = useState(() => todayKey().slice(0, 7));
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [report, setReport] = useState<CcliReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [busyServiceId, setBusyServiceId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exports, setExports] = useState<ReportExport[]>([]);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualDraft, setManualDraft] = useState<ManualDraft>(EMPTY_MANUAL);
  const [addingManual, setAddingManual] = useState(false);

  const showToast = useCallback((msg: string, type: "success" | "error") => {
    setToast({ msg, type });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const organisationId = organization?.id;

  const loadReport = useCallback(
    async (period: { month: string } | { from: string; to: string }) => {
      if (!organisationId) return;
      setLoadingReport(true);
      setReportError(null);
      try {
        const response = await reportingApi.getReport({ organizationId: organisationId }, period);
        setReport(response.report);
        setFrom(response.report.period.from);
        setTo(response.report.period.to);
        if ("month" in period) {
          setMonth(period.month);
        } else {
          setMode("range");
        }
      } catch (error) {
        setReportError((error as Error).message);
      } finally {
        setLoadingReport(false);
      }
    },
    [organisationId],
  );

  const loadExports = useCallback(async () => {
    if (!organisationId) return;
    try {
      const response = await reportingApi.listExports({ organizationId: organisationId });
      setExports(response.exports);
    } catch {
      setExports([]);
    }
  }, [organisationId]);

  useEffect(() => {
    if (!organisationId) return;
    let cancelled = false;

    void (async () => {
      try {
        const loaded = await reportingApi.getSettings({ organizationId: organisationId });
        if (cancelled) return;
        setSettings(loaded);
        setSettingsDraft(loaded);
        const initialMonth = orgMonth(loaded.timezone);
        setMonth(initialMonth);
        await loadReport({ month: initialMonth });
      } catch (error) {
        if (!cancelled) setReportError((error as Error).message);
      }
      if (!cancelled) await loadExports();
    })();

    return () => {
      cancelled = true;
    };
  }, [organisationId, loadReport, loadExports]);

  useEffect(() => {
    if (settings && !settings.persisted) setSettingsOpen(true);
  }, [settings]);

  const confirmCategories = useMemo(() => {
    if (!settings) return [] as UsageCategory[];
    return settings.enabledCategories.filter((category) =>
      settings.serviceConfirmableCategories.includes(category),
    );
  }, [settings]);

  const reviewIssues = useMemo(
    () => (report ? visibleReviewIssues(report.issues, report.plannedServices) : []),
    [report],
  );

  const inlineServiceNotes = report
    ? hasInlineServiceNotes(report.issues, report.plannedServices)
    : false;

  const confirmedPlannedCount = report
    ? report.plannedServices.filter((service) => service.confirmedCategories.length > 0).length
    : 0;

  const handleSaveSettings = async () => {
    if (!organisationId || !settingsDraft || !canManage.granted) return;
    if (settingsDraft.enabledCategories.length === 0) {
      showToast(t("accountOrg.reports.settingsError"), "error");
      return;
    }
    setSavingSettings(true);
    try {
      const saved = await reportingApi.updateSettings(
        { organizationId: organisationId },
        {
          territory: settingsDraft.territory.trim().toUpperCase(),
          timezone: settingsDraft.timezone,
          enabledCategories: settingsDraft.enabledCategories,
          ccliAccountReference: settingsDraft.ccliAccountReference?.trim() || null,
        },
      );
      setSettings(saved);
      setSettingsDraft(saved);
      showToast(t("accountOrg.reports.settingsSaved"), "success");
      await loadReport(mode === "month" ? { month } : { from, to });
    } catch (error) {
      showToast((error as Error).message || t("accountOrg.reports.settingsError"), "error");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleApply = async () => {
    if (mode === "month") {
      if (!month) return;
      await loadReport({ month });
    } else if (from && to) {
      await loadReport({ from, to });
    }
  };

  const handleConfirm = async (service: PlannedService) => {
    if (!organisationId || !canManage.granted) return;
    if (confirmCategories.length === 0) {
      showToast(t("accountOrg.reports.confirmError"), "error");
      return;
    }
    setBusyServiceId(service.id);
    try {
      await reportingApi.confirmService(
        { organizationId: organisationId },
        service.id,
        confirmCategories,
      );
      showToast(t("accountOrg.reports.confirmSuccess"), "success");
      await loadReport(mode === "month" ? { month } : { from, to });
    } catch (error) {
      showToast((error as Error).message || t("accountOrg.reports.confirmError"), "error");
    } finally {
      setBusyServiceId(null);
    }
  };

  const handleUnconfirm = async (service: PlannedService) => {
    if (!organisationId || !canManage.granted) return;
    setBusyServiceId(service.id);
    try {
      await reportingApi.unconfirmService({ organizationId: organisationId }, service.id);
      showToast(t("accountOrg.reports.unconfirmSuccess"), "success");
      await loadReport(mode === "month" ? { month } : { from, to });
    } catch (error) {
      showToast((error as Error).message || t("accountOrg.reports.confirmError"), "error");
    } finally {
      setBusyServiceId(null);
    }
  };

  const handleExport = async () => {
    if (!organisationId || !report || !canExport.granted) return;
    setExporting(true);
    try {
      const file = await reportingApi.downloadCsv(
        { organizationId: organisationId },
        {
          from: report.period.from,
          to: report.period.to,
          categories: report.categories,
        },
      );
      const url = URL.createObjectURL(file.blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.filename;
      anchor.click();
      URL.revokeObjectURL(url);
      showToast(t("accountOrg.reports.exportSuccess"), "success");
      await loadExports();
    } catch (error) {
      showToast((error as Error).message || t("accountOrg.reports.exportError"), "error");
    } finally {
      setExporting(false);
    }
  };

  const openManual = () => {
    setManualDraft({
      ...EMPTY_MANUAL,
      occurredOn: report?.period.from ?? todayKey(),
      usageCategory: settings?.enabledCategories[0] ?? "church_copyright",
    });
    setManualOpen(true);
  };

  const handleAddManual = async () => {
    if (!organisationId || !canManage.granted) return;
    if (!manualDraft.songTitle.trim()) {
      showToast(t("accountOrg.reports.manualError"), "error");
      return;
    }
    setAddingManual(true);
    try {
      const input: ManualUsageInput = {
        songTitle: manualDraft.songTitle.trim(),
        songAuthors: manualDraft.songAuthors.trim() || null,
        ccliSongNumber: manualDraft.ccliSongNumber.trim() || null,
        usageCategory: manualDraft.usageCategory,
        occurredOn: manualDraft.occurredOn,
        quantity: manualDraft.quantity,
        reference: manualDraft.reference.trim() || null,
        notes: manualDraft.notes.trim() || null,
      };
      await reportingApi.createManualUsage({ organizationId: organisationId }, input);
      setManualOpen(false);
      showToast(t("accountOrg.reports.manualSuccess"), "success");
      await loadReport(mode === "month" ? { month } : { from, to });
    } catch (error) {
      showToast((error as Error).message || t("accountOrg.reports.manualError"), "error");
    } finally {
      setAddingManual(false);
    }
  };

  const categoryLabel = (category: UsageCategory) =>
    t(`accountOrg.reports.categories.${category}` as TranslationKey);

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(new Date(`${date.slice(0, 10)}T00:00:00.000Z`));

  const settingsSummary = settingsDraft ?? settings;

  if (orgLoading || canAccess.loading) {
    return (
      <AccountCenter>
        <div className="flex justify-center py-16">
          <Spinner size="md" label={t("accountOrg.loading")} />
        </div>
      </AccountCenter>
    );
  }

  if (!organization) {
    return (
      <AccountCenter>
        <Surface>
          <p className="text-sm text-m3-secondary">{t("org.noOrganization")}</p>
        </Surface>
      </AccountCenter>
    );
  }

  if (!canAccess.granted) {
    return (
      <AccountCenter>
        <PageHeader
          title={t("accountOrg.reports.title")}
          description={t("accountOrg.reports.description")}
        />
        <Surface className="py-10 text-center">
          <ShieldCheck className="mx-auto mb-3 h-5 w-5 text-m3-secondary" />
          <h3 className="text-sm font-semibold text-m3-text">
            {t("accountOrg.reports.noAccessTitle")}
          </h3>
          <p className="mt-1 text-sm text-m3-secondary">
            {t("accountOrg.reports.noAccessDescription")}
          </p>
        </Surface>
      </AccountCenter>
    );
  }

  return (
    <AccountCenter toast={toast}>
      <div className="space-y-6">
        <PageHeader
          className="mb-0"
          title={t("accountOrg.reports.title")}
          description={t("accountOrg.reports.description")}
          actions={
            <Badge variant="neutral" size="md">
              {t("accountOrg.reports.notSubmitted")}
            </Badge>
          }
        />

        <div className="flex items-start gap-2.5 rounded-lg border border-m3-border bg-m3-sidebar/60 p-3.5 text-sm text-m3-secondary">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-m3-primary" aria-hidden="true" />
          <p className="text-pretty">{t("accountOrg.reports.disclaimer")}</p>
        </div>

        <Surface className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-title text-m3-text">{t("accountOrg.reports.periodTitle")}</h2>
              {report ? (
                <p className="mt-1 text-muted">
                  {formatDate(report.period.from)} – {formatDate(report.period.to)} ·{" "}
                  {report.timezone} · {report.territory}
                </p>
              ) : null}
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<Download className="h-4 w-4" />}
              disabled={!canExport.granted || !report || report.rows.length === 0}
              isLoading={exporting}
              onClick={() => void handleExport()}
            >
              {exporting ? t("accountOrg.reports.exporting") : t("accountOrg.reports.exportCsv")}
            </Button>
          </div>

          <div className="flex flex-col gap-3 border-y border-m3-border/60 py-4 lg:flex-row lg:items-center lg:justify-between">
            <SegmentedControl
              items={[
                { value: "month", label: t("accountOrg.reports.month") },
                { value: "range", label: t("accountOrg.reports.customRange") },
              ]}
              value={mode}
              onChange={setMode}
              aria-label={t("accountOrg.reports.periodTitle")}
              className="w-full sm:w-auto"
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {mode === "month" ? (
                <input
                  type="month"
                  aria-label={t("accountOrg.reports.month")}
                  className={`${inputClass} sm:w-auto`}
                  value={month}
                  onChange={(event) => setMonth(event.target.value)}
                />
              ) : (
                <>
                  <input
                    type="date"
                    aria-label={t("accountOrg.reports.from")}
                    className={`${inputClass} sm:w-auto`}
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                  />
                  <input
                    type="date"
                    aria-label={t("accountOrg.reports.to")}
                    className={`${inputClass} sm:w-auto`}
                    value={to}
                    onChange={(event) => setTo(event.target.value)}
                  />
                </>
              )}
              <Button
                variant="secondary"
                onClick={() => void handleApply()}
                isLoading={loadingReport}
              >
                {t("accountOrg.reports.apply")}
              </Button>
            </div>
          </div>

          {reportError ? (
            <p
              role="alert"
              className="rounded-md border border-m3-danger/30 bg-m3-danger/10 p-3 text-sm text-m3-danger"
            >
              {reportError}
            </p>
          ) : null}

          {loadingReport && !report ? (
            <div className="flex justify-center py-10">
              <Spinner size="md" />
            </div>
          ) : report ? (
            <>
              <dl className="grid grid-cols-1 divide-y divide-m3-border/70 rounded-lg border border-m3-border px-4 py-2 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:py-4">
                <ReportStat
                  label={t("accountOrg.reports.totals.uses")}
                  value={report.totals.totalQuantity}
                />
                <ReportStat
                  label={t("accountOrg.reports.totals.songs")}
                  value={report.totals.songCount}
                />
                <ReportStat
                  label={t("accountOrg.reports.totals.planned")}
                  value={report.plannedServices.length}
                  hint={
                    report.plannedServices.length > 0
                      ? t("accountOrg.reports.totals.confirmedOf", {
                          confirmed: confirmedPlannedCount,
                          total: report.plannedServices.length,
                        })
                      : undefined
                  }
                />
              </dl>

              <div>
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-m3-text">
                      {t("accountOrg.reports.issuesTitle")}
                    </h3>
                    {reviewIssues.length > 0 ? (
                      <Badge variant="warning">{reviewIssues.length}</Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-m3-secondary sm:text-right">
                    {t("accountOrg.reports.issuesDescription")}
                  </p>
                </div>
                {reviewIssues.length === 0 ? (
                  inlineServiceNotes ? (
                    <p className="mt-2 flex items-start gap-2 text-sm text-m3-secondary">
                      <ListMusic className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      {t("accountOrg.reports.issuesInline")}
                    </p>
                  ) : (
                    <p className="mt-2 flex items-center gap-2 text-sm text-m3-success">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {t("accountOrg.reports.noIssues")}
                    </p>
                  )
                ) : (
                  <ul className="mt-3 space-y-1.5">
                    {reviewIssues.map((issue, index) => (
                      <li
                        key={`${issue.code}-${issue.serviceId ?? issue.title ?? index}`}
                        className={`flex items-start gap-2 rounded-md border p-3 text-sm ${
                          issue.severity === "warning"
                            ? "border-m3-warning/25 bg-m3-warning/10 text-m3-text"
                            : "border-m3-border bg-m3-sidebar/50 text-m3-secondary"
                        }`}
                      >
                        {issue.severity === "warning" ? (
                          <AlertTriangle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-m3-warning"
                            aria-hidden="true"
                          />
                        ) : (
                          <ListMusic className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span className="text-pretty">{issue.message}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : null}
        </Surface>

        <Surface className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-title text-m3-text">{t("accountOrg.reports.confirmedTitle")}</h2>
              <p className="mt-1 text-muted">{t("accountOrg.reports.confirmedDescription")}</p>
            </div>
            {canManage.granted ? (
              <Button
                variant="secondary"
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={openManual}
              >
                {t("accountOrg.reports.manualTitle")}
              </Button>
            ) : null}
          </div>

          {!report || report.rows.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-m3-border bg-m3-sidebar/30 p-4 text-sm text-m3-secondary">
              <ListMusic className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t("accountOrg.reports.emptyConfirmed")}
            </div>
          ) : (
            <ul className="divide-y divide-m3-border/70">
              {report.rows.map((row) => (
                <li
                  key={`${row.usageCategory}-${row.ccliSongNumber ?? row.songTitle}-${row.songAuthors ?? ""}`}
                  className="py-4 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-m3-text">{row.songTitle}</p>
                        <Badge variant="neutral">{categoryLabel(row.usageCategory)}</Badge>
                      </div>
                      {row.songAuthors ? (
                        <p className="text-xs text-m3-secondary">{row.songAuthors}</p>
                      ) : null}
                      <ReportCcli row={row} t={t} />
                      <div className="flex flex-wrap gap-1.5">
                        {row.occurrences.map((occurrence) => (
                          <span
                            key={occurrence.recordId}
                            className="inline-flex max-w-full items-center gap-1 rounded-sm bg-m3-sidebar px-1.5 py-0.5 text-[11px] text-m3-secondary"
                          >
                            <CalendarDays className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {formatDate(occurrence.date)}
                              {occurrence.serviceName
                                ? ` · ${occurrence.serviceName}`
                                : occurrence.reference
                                  ? ` · ${occurrence.reference}`
                                  : ""}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-baseline gap-1.5 sm:flex-col sm:items-end sm:gap-0">
                      <span className="text-lg font-semibold text-m3-text tabular-nums">
                        {row.quantity}
                      </span>
                      <span className="text-xs text-m3-secondary">
                        {t("accountOrg.reports.quantity")}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Surface>

        <Surface className="space-y-5">
          <div>
            <h2 className="text-title text-m3-text">{t("accountOrg.reports.plannedTitle")}</h2>
            <p className="mt-1 text-muted">{t("accountOrg.reports.plannedDescription")}</p>
          </div>

          {!report || report.plannedServices.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-m3-border bg-m3-sidebar/30 p-4 text-sm text-m3-secondary">
              <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t("accountOrg.reports.emptyPlanned")}
            </div>
          ) : (
            <ul className="space-y-3">
              {report.plannedServices.map((planned) => {
                const { missingCcli, isConfirmed } = plannedServiceWarnings(planned);
                return (
                  <li
                    key={planned.id}
                    className="overflow-hidden rounded-lg border border-m3-border"
                  >
                    <div className="flex flex-col gap-3 border-b border-m3-border/60 bg-m3-sidebar/40 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-m3-text">{planned.name}</p>
                          <Badge variant={isConfirmed ? "success" : "neutral"} className="gap-1">
                            {isConfirmed ? (
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            ) : null}
                            {isConfirmed
                              ? t("accountOrg.reports.confirmed")
                              : t("accountOrg.reports.notConfirmed")}
                          </Badge>
                          {missingCcli > 0 ? (
                            <Badge variant="warning" className="gap-1">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              {t("accountOrg.reports.missingCcliCount", {
                                count: missingCcli,
                              })}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-m3-secondary">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                            {formatDate(planned.date)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{tc("accountOrg.reports.songCount", planned.songs.length)}</span>
                        </p>
                      </div>
                      {canManage.granted ? (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant={isConfirmed ? "secondary" : "primary"}
                            disabled={confirmCategories.length === 0 || busyServiceId !== null}
                            isLoading={busyServiceId === planned.id}
                            onClick={() => void handleConfirm(planned)}
                          >
                            {busyServiceId === planned.id
                              ? t("accountOrg.reports.confirming")
                              : t("accountOrg.reports.confirm")}
                          </Button>
                          {isConfirmed ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busyServiceId !== null}
                              onClick={() => void handleUnconfirm(planned)}
                            >
                              {t("accountOrg.reports.removeConfirmation")}
                            </Button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <ol className="divide-y divide-m3-border/50">
                      {planned.songs.map((song, index) => (
                        <PlannedSongRow
                          key={song.elementId ?? `${song.songId}-${index}`}
                          song={song}
                          index={index}
                          t={t}
                        />
                      ))}
                    </ol>

                    {isConfirmed ? (
                      <div className="flex flex-wrap items-center gap-1.5 border-t border-m3-border/60 px-4 py-2.5">
                        <span className="text-xs font-medium text-m3-secondary">
                          {t("accountOrg.reports.confirmedCategories")}
                        </span>
                        {planned.confirmedCategories.map((category) => (
                          <Badge key={category} variant="success">
                            {categoryLabel(category)}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Surface>

        <Surface className="space-y-5">
          <div>
            <h2 className="flex items-center gap-2 text-title text-m3-text">
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              {t("accountOrg.reports.exportHistory")}
            </h2>
            <p className="mt-1 text-muted">{t("accountOrg.reports.exportNote")}</p>
          </div>

          {exports.length === 0 ? (
            <p className="rounded-lg border border-dashed border-m3-border bg-m3-sidebar/30 p-4 text-sm text-m3-secondary">
              {t("accountOrg.reports.noExports")}
            </p>
          ) : (
            <ul className="divide-y divide-m3-border/70">
              {exports.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-m3-text tabular-nums">
                      {formatDate(item.periodStart.slice(0, 10))} –{" "}
                      {formatDate(item.periodEnd.slice(0, 10))}
                    </p>
                    <p className="mt-0.5 text-xs text-m3-secondary">
                      {tc("accountOrg.reports.usageCount", item.totalQuantity)} ·{" "}
                      {tc("accountOrg.reports.rowCount", item.rowCount)} ·{" "}
                      {item.categories.map(categoryLabel).join(", ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="neutral">{t("accountOrg.reports.notSubmitted")}</Badge>
                    <span
                      className="rounded-sm border border-m3-border bg-m3-card px-1.5 py-0.5 font-mono text-[10px] text-m3-secondary"
                      title={item.contentHash}
                    >
                      {item.contentHash.slice(0, 10)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Surface>

        <Surface padding="none" className="overflow-hidden">
          <button
            type="button"
            onClick={() => setSettingsOpen((open) => !open)}
            aria-expanded={settingsOpen}
            aria-controls="reporting-settings-panel"
            className="flex w-full cursor-pointer items-center justify-between gap-4 p-5 text-left transition-colors hover:bg-m3-hover/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-m3-primary sm:p-6"
          >
            <div className="min-w-0">
              <h2 className="text-title text-m3-text">{t("accountOrg.reports.settingsTitle")}</h2>
              <p className="mt-1 text-muted">
                {settingsSummary
                  ? `${settingsSummary.territory} · ${settingsSummary.timezone}`
                  : t("accountOrg.reports.settingsDescription")}
              </p>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-m3-secondary transition-transform duration-200 motion-reduce:transition-none ${
                settingsOpen ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>

          {settingsOpen ? (
            <div
              id="reporting-settings-panel"
              className="space-y-5 border-t border-m3-border/70 p-5 sm:p-6"
            >
              <p className="text-sm text-m3-secondary">
                {t("accountOrg.reports.settingsDescription")}
              </p>

              {settingsDraft ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="reporting-territory" className="text-label">
                        {t("accountOrg.reports.territory")}
                      </label>
                      <input
                        id="reporting-territory"
                        className={inputClass}
                        maxLength={2}
                        disabled={!canManage.granted || savingSettings}
                        value={settingsDraft.territory}
                        onChange={(event) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            territory: event.target.value.toUpperCase(),
                          })
                        }
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="reporting-timezone" className="text-label">
                        {t("accountOrg.reports.timezone")}
                      </label>
                      <input
                        id="reporting-timezone"
                        className={inputClass}
                        list="reporting-timezones"
                        disabled={!canManage.granted || savingSettings}
                        value={settingsDraft.timezone}
                        onChange={(event) =>
                          setSettingsDraft({ ...settingsDraft, timezone: event.target.value })
                        }
                      />
                      <datalist id="reporting-timezones">
                        {TIMEZONE_OPTIONS.map((timezone) => (
                          <option key={timezone} value={timezone} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="reporting-reference" className="text-label">
                      {t("accountOrg.reports.ccliReference")}
                    </label>
                    <input
                      id="reporting-reference"
                      className={inputClass}
                      disabled={!canManage.granted || savingSettings}
                      value={settingsDraft.ccliAccountReference ?? ""}
                      onChange={(event) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          ccliAccountReference: event.target.value,
                        })
                      }
                    />
                    <p className="text-xs text-m3-secondary">
                      {t("accountOrg.reports.ccliReferenceHint")}
                    </p>
                  </div>

                  <fieldset className="space-y-2">
                    <legend className="text-label">
                      {t("accountOrg.reports.categoriesLabel")}
                    </legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {CATEGORY_OPTIONS.map((category) => {
                        const checked = settingsDraft.enabledCategories.includes(category);
                        return (
                          <label
                            key={category}
                            className={`flex items-start gap-2.5 rounded-md border p-3 text-sm transition-colors ${
                              checked ? "border-m3-primary/40 bg-m3-primary/5" : "border-m3-border"
                            } ${
                              !canManage.granted || savingSettings
                                ? "opacity-60"
                                : "cursor-pointer hover:bg-m3-hover/40"
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="mt-0.5"
                              checked={checked}
                              disabled={!canManage.granted || savingSettings}
                              onChange={(event) => {
                                const next = event.target.checked
                                  ? [...settingsDraft.enabledCategories, category]
                                  : settingsDraft.enabledCategories.filter(
                                      (value) => value !== category,
                                    );
                                setSettingsDraft({ ...settingsDraft, enabledCategories: next });
                              }}
                            />
                            <span className="text-m3-text">{categoryLabel(category)}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  {canManage.granted ? (
                    <div className="flex justify-end border-t border-m3-border/60 pt-4">
                      <Button onClick={() => void handleSaveSettings()} isLoading={savingSettings}>
                        {savingSettings
                          ? t("accountOrg.reports.savingSettings")
                          : t("accountOrg.reports.saveSettings")}
                      </Button>
                    </div>
                  ) : null}
                </>
              ) : (
                <Spinner size="sm" />
              )}
            </div>
          ) : null}
        </Surface>
      </div>

      <Modal
        isOpen={manualOpen}
        onClose={() => setManualOpen(false)}
        title={t("accountOrg.reports.manualTitle")}
        maxWidth="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setManualOpen(false)}>
              {t("accountOrg.reports.cancel")}
            </Button>
            <Button onClick={() => void handleAddManual()} isLoading={addingManual}>
              {addingManual
                ? t("accountOrg.reports.addingManual")
                : t("accountOrg.reports.addManual")}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-m3-secondary">{t("accountOrg.reports.manualDescription")}</p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="manual-song" className="text-label">
              {t("accountOrg.reports.manualSong")}
            </label>
            <input
              id="manual-song"
              className={inputClass}
              value={manualDraft.songTitle}
              onChange={(event) =>
                setManualDraft({ ...manualDraft, songTitle: event.target.value })
              }
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="manual-authors" className="text-label">
                {t("accountOrg.reports.manualAuthors")}
              </label>
              <input
                id="manual-authors"
                className={inputClass}
                value={manualDraft.songAuthors}
                onChange={(event) =>
                  setManualDraft({ ...manualDraft, songAuthors: event.target.value })
                }
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="manual-ccli" className="text-label">
                {t("accountOrg.reports.ccliNumber")}
              </label>
              <input
                id="manual-ccli"
                className={inputClass}
                inputMode="numeric"
                value={manualDraft.ccliSongNumber}
                onChange={(event) =>
                  setManualDraft({ ...manualDraft, ccliSongNumber: event.target.value })
                }
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="manual-category" className="text-label">
                {t("accountOrg.reports.manualCategory")}
              </label>
              <select
                id="manual-category"
                className={selectClass}
                value={manualDraft.usageCategory}
                onChange={(event) =>
                  setManualDraft({
                    ...manualDraft,
                    usageCategory: event.target.value as UsageCategory,
                  })
                }
              >
                {(settings?.enabledCategories ?? []).map((category) => (
                  <option key={category} value={category}>
                    {categoryLabel(category)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="manual-date" className="text-label">
                {t("accountOrg.reports.manualDate")}
              </label>
              <input
                id="manual-date"
                type="date"
                className={inputClass}
                value={manualDraft.occurredOn}
                onChange={(event) =>
                  setManualDraft({ ...manualDraft, occurredOn: event.target.value })
                }
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="manual-quantity" className="text-label">
                {t("accountOrg.reports.manualQuantity")}
              </label>
              <input
                id="manual-quantity"
                type="number"
                min={1}
                className={inputClass}
                value={manualDraft.quantity}
                onChange={(event) =>
                  setManualDraft({
                    ...manualDraft,
                    quantity: Math.max(1, Number(event.target.value) || 1),
                  })
                }
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="manual-reference" className="text-label">
              {t("accountOrg.reports.manualReference")}
            </label>
            <input
              id="manual-reference"
              className={inputClass}
              placeholder={t("accountOrg.reports.manualReferenceHint")}
              value={manualDraft.reference}
              onChange={(event) =>
                setManualDraft({ ...manualDraft, reference: event.target.value })
              }
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="manual-notes" className="text-label">
              {t("accountOrg.reports.manualNotes")}
            </label>
            <textarea
              id="manual-notes"
              className={`${inputClass} min-h-20`}
              value={manualDraft.notes}
              onChange={(event) => setManualDraft({ ...manualDraft, notes: event.target.value })}
            />
          </div>
        </div>
      </Modal>
    </AccountCenter>
  );
}
