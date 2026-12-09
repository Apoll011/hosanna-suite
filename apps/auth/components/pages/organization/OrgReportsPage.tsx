// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { AccountCenter } from "@/components/account/AccountCenter";
import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import type { TranslationKey } from "@/lib/ui/i18n";
import { useI18n } from "@/lib/ui/i18n";
import {
  reportingApi,
  type CcliReport,
  type ManualUsageInput,
  type PlannedService,
  type ReportExport,
  type ReportingSettings,
  type UsageCategory,
} from "@/lib/services/reporting-api";
import { Button, Modal, PageHeader, Spinner, Surface, useCan } from "@hosanna/ui";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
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
  const { t, locale } = useI18n();
  const { organization, isLoading: orgLoading } = useActiveOrganization();
  const canAccess = useCan("reporting.access");
  const canManage = useCan("reporting.manage");
  const canExport = useCan("reporting.export");

  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [settings, setSettings] = useState<ReportingSettings | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<ReportingSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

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

  const confirmCategories = useMemo(() => {
    if (!settings) return [] as UsageCategory[];
    return settings.enabledCategories.filter((category) =>
      settings.serviceConfirmableCategories.includes(category),
    );
  }, [settings]);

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
          title={t("accountOrg.reports.title")}
          description={t("accountOrg.reports.description")}
          actions={
            <span className="rounded-full border border-m3-border bg-m3-sidebar px-3 py-1 text-xs font-medium text-m3-secondary">
              {t("accountOrg.reports.notSubmitted")}
            </span>
          }
        />

        <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-m3-text">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>{t("accountOrg.reports.disclaimer")}</p>
        </div>

        <Surface className="space-y-5">
          <div>
            <h2 className="text-base font-semibold text-m3-text">
              {t("accountOrg.reports.settingsTitle")}
            </h2>
            <p className="mt-1 text-sm text-m3-secondary">
              {t("accountOrg.reports.settingsDescription")}
            </p>
          </div>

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
                <legend className="text-label">{t("accountOrg.reports.categoriesLabel")}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {CATEGORY_OPTIONS.map((category) => {
                    const checked = settingsDraft.enabledCategories.includes(category);
                    return (
                      <label
                        key={category}
                        className="flex items-start gap-2 rounded-md border border-m3-border p-3 text-sm"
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
                        <span>{categoryLabel(category)}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {canManage.granted ? (
                <div className="flex justify-end">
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
        </Surface>

        <Surface className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-m3-text">
                {t("accountOrg.reports.periodTitle")}
              </h2>
              {report ? (
                <p className="mt-1 text-sm text-m3-secondary">
                  {formatDate(report.period.from)} – {formatDate(report.period.to)} ·{" "}
                  {report.timezone}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg border border-m3-border p-0.5">
                <button
                  type="button"
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    mode === "month" ? "bg-m3-primary/10 text-m3-primary" : "text-m3-secondary"
                  }`}
                  onClick={() => setMode("month")}
                >
                  {t("accountOrg.reports.month")}
                </button>
                <button
                  type="button"
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    mode === "range" ? "bg-m3-primary/10 text-m3-primary" : "text-m3-secondary"
                  }`}
                  onClick={() => setMode("range")}
                >
                  {t("accountOrg.reports.customRange")}
                </button>
              </div>
              {mode === "month" ? (
                <input
                  type="month"
                  aria-label={t("accountOrg.reports.month")}
                  className={`${inputClass} w-auto`}
                  value={month}
                  onChange={(event) => setMonth(event.target.value)}
                />
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    aria-label={t("accountOrg.reports.from")}
                    className={`${inputClass} w-auto`}
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                  />
                  <input
                    type="date"
                    aria-label={t("accountOrg.reports.to")}
                    className={`${inputClass} w-auto`}
                    value={to}
                    onChange={(event) => setTo(event.target.value)}
                  />
                </div>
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
            <p className="rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600">
              {reportError}
            </p>
          ) : null}

          {loadingReport && !report ? (
            <div className="flex justify-center py-10">
              <Spinner size="md" />
            </div>
          ) : report ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-m3-border p-4">
                  <p className="text-xs text-m3-secondary">{t("accountOrg.reports.totals.uses")}</p>
                  <p className="mt-1 text-2xl font-semibold text-m3-text">
                    {report.totals.totalQuantity}
                  </p>
                </div>
                <div className="rounded-lg border border-m3-border p-4">
                  <p className="text-xs text-m3-secondary">
                    {t("accountOrg.reports.totals.songs")}
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-m3-text">
                    {report.totals.songCount}
                  </p>
                </div>
                <div className="flex flex-col justify-between rounded-lg border border-m3-border p-4">
                  <p className="text-xs text-m3-secondary">
                    {report.territory} · {report.timezone}
                  </p>
                  <Button
                    className="mt-2"
                    size="sm"
                    icon={<Download className="h-4 w-4" />}
                    disabled={!canExport.granted || report.rows.length === 0}
                    isLoading={exporting}
                    onClick={() => void handleExport()}
                  >
                    {exporting
                      ? t("accountOrg.reports.exporting")
                      : t("accountOrg.reports.exportCsv")}
                  </Button>
                </div>
              </div>

              <div>
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-sm font-semibold text-m3-text">
                    {t("accountOrg.reports.issuesTitle")}
                  </h3>
                  <p className="text-xs text-m3-secondary">
                    {t("accountOrg.reports.issuesDescription")}
                  </p>
                </div>
                {report.issues.length === 0 ? (
                  <p className="mt-2 flex items-center gap-2 text-sm text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                    {t("accountOrg.reports.noIssues")}
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {report.issues.map((issue, index) => (
                      <li
                        key={`${issue.code}-${issue.serviceId ?? issue.title ?? index}`}
                        className={`flex items-start gap-2 rounded-md border p-2.5 text-sm ${
                          issue.severity === "warning"
                            ? "border-amber-500/30 bg-amber-500/10 text-m3-text"
                            : "border-m3-border bg-m3-sidebar text-m3-secondary"
                        }`}
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{issue.message}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-m3-text">
                      {t("accountOrg.reports.confirmedTitle")}
                    </h3>
                    <p className="mt-1 text-xs text-m3-secondary">
                      {t("accountOrg.reports.confirmedDescription")}
                    </p>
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

                {report.rows.length === 0 ? (
                  <p className="mt-3 rounded-md border border-dashed border-m3-border p-4 text-sm text-m3-secondary">
                    {t("accountOrg.reports.emptyConfirmed")}
                  </p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left text-sm">
                      <thead className="text-xs uppercase tracking-wide text-m3-secondary">
                        <tr className="border-b border-m3-border">
                          <th className="py-2 pr-3 font-medium">{t("accountOrg.reports.song")}</th>
                          <th className="py-2 pr-3 font-medium">
                            {t("accountOrg.reports.ccliNumber")}
                          </th>
                          <th className="py-2 pr-3 font-medium">
                            {t("accountOrg.reports.category")}
                          </th>
                          <th className="py-2 pr-3 font-medium">
                            {t("accountOrg.reports.quantity")}
                          </th>
                          <th className="py-2 pr-3 font-medium">{t("accountOrg.reports.dates")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.rows.map((row) => (
                          <tr
                            key={`${row.usageCategory}-${row.ccliSongNumber ?? row.songTitle}-${row.songAuthors ?? ""}`}
                            className="border-b border-m3-border/60 align-top"
                          >
                            <td className="py-2.5 pr-3">
                              <p className="font-medium text-m3-text">{row.songTitle}</p>
                              {row.songAuthors ? (
                                <p className="text-xs text-m3-secondary">{row.songAuthors}</p>
                              ) : null}
                            </td>
                            <td className="py-2.5 pr-3">
                              {row.ccliSongNumber ? (
                                <span className="font-mono text-xs">{row.ccliSongNumber}</span>
                              ) : (
                                <span className="text-xs font-medium text-amber-600">
                                  {t("accountOrg.reports.missingCcli")}
                                </span>
                              )}
                              {row.ccliNumberStatus === "partial" ? (
                                <p className="text-xs text-amber-600">
                                  {t("accountOrg.reports.partialCcli")}
                                </p>
                              ) : null}
                              {row.ccliNumberStatus === "conflict" ? (
                                <p className="text-xs text-red-600">
                                  {t("accountOrg.reports.conflictCcli")}
                                </p>
                              ) : null}
                            </td>
                            <td className="py-2.5 pr-3 text-xs">
                              {categoryLabel(row.usageCategory)}
                            </td>
                            <td className="py-2.5 pr-3 font-semibold">{row.quantity}</td>
                            <td className="py-2.5 pr-3 text-xs text-m3-secondary">
                              {row.occurrences
                                .map((occurrence) =>
                                  occurrence.serviceName
                                    ? `${formatDate(occurrence.date)} · ${occurrence.serviceName}`
                                    : formatDate(occurrence.date),
                                )
                                .join(" | ")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </Surface>

        <Surface className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-m3-text">
              {t("accountOrg.reports.plannedTitle")}
            </h2>
            <p className="mt-1 text-sm text-m3-secondary">
              {t("accountOrg.reports.plannedDescription")}
            </p>
          </div>

          {!report || report.plannedServices.length === 0 ? (
            <p className="rounded-md border border-dashed border-m3-border p-4 text-sm text-m3-secondary">
              {t("accountOrg.reports.emptyPlanned")}
            </p>
          ) : (
            <ul className="space-y-3">
              {report.plannedServices.map((planned) => {
                const isConfirmed = planned.confirmedCategories.length > 0;
                return (
                  <li key={planned.id} className="rounded-lg border border-m3-border p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-medium text-m3-text">{planned.name}</p>
                        <p className="text-xs text-m3-secondary">
                          {formatDate(planned.date)} · {planned.songs.length}{" "}
                          {t("accountOrg.reports.totals.songs").toLowerCase()}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                          isConfirmed
                            ? "bg-emerald-500/10 text-emerald-700"
                            : "bg-m3-sidebar text-m3-secondary"
                        }`}
                      >
                        {isConfirmed
                          ? t("accountOrg.reports.confirmed")
                          : t("accountOrg.reports.notConfirmed")}
                      </span>
                    </div>

                    <ul className="mt-3 divide-y divide-m3-border/60">
                      {planned.songs.map((song, index) => (
                        <li
                          key={song.elementId ?? `${song.songId}-${index}`}
                          className="flex items-center justify-between gap-3 py-2 text-sm"
                        >
                          <span className="text-m3-text">{song.title}</span>
                          <span
                            className={`font-mono text-xs ${
                              song.ccliSongNumber ? "text-m3-secondary" : "text-amber-600"
                            }`}
                          >
                            {song.ccliSongNumber ?? t("accountOrg.reports.missingCcli")}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {canManage.granted ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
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
                  </li>
                );
              })}
            </ul>
          )}
        </Surface>

        <Surface className="space-y-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-m3-text">
              <FileSpreadsheet className="h-4 w-4" />
              {t("accountOrg.reports.exportHistory")}
            </h2>
            <p className="mt-1 text-sm text-m3-secondary">{t("accountOrg.reports.exportNote")}</p>
          </div>

          {exports.length === 0 ? (
            <p className="text-sm text-m3-secondary">{t("accountOrg.reports.noExports")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-m3-secondary">
                  <tr className="border-b border-m3-border">
                    <th className="py-2 pr-3 font-medium">{t("accountOrg.reports.periodTitle")}</th>
                    <th className="py-2 pr-3 font-medium">{t("accountOrg.reports.quantity")}</th>
                    <th className="py-2 pr-3 font-medium">{t("accountOrg.reports.category")}</th>
                    <th className="py-2 pr-3 font-medium">{t("accountOrg.reports.source")}</th>
                  </tr>
                </thead>
                <tbody>
                  {exports.map((item) => (
                    <tr key={item.id} className="border-b border-m3-border/60">
                      <td className="py-2.5 pr-3">
                        {item.periodStart.slice(0, 10)} – {item.periodEnd.slice(0, 10)}
                      </td>
                      <td className="py-2.5 pr-3">
                        {item.totalQuantity} / {item.rowCount}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-m3-secondary">
                        {item.categories.map(categoryLabel).join(", ")}
                      </td>
                      <td className="py-2.5 pr-3 text-xs">
                        <span className="rounded-full bg-m3-sidebar px-2 py-0.5">
                          {t("accountOrg.reports.notSubmitted")}
                        </span>
                        <span className="ml-2 font-mono text-[10px] text-m3-secondary">
                          {item.contentHash.slice(0, 10)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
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
