// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useActiveOrganization } from "@/hooks/useActiveOrganization";
import {
  calendarSubscriptionApi,
  type CalendarSubscription,
} from "@/lib/services/calendar-subscription-api";
import { useI18n } from "@/lib/ui/i18n";
import { Button, Modal, Spinner, Surface } from "@hosanna/ui";
import {
  CalendarPlus,
  Check,
  Copy,
  Eye,
  EyeOff,
  Link2,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";

type ToastType = "success" | "error";
type ConfirmMode = "rotate" | "revoke" | null;

function maskUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split("/");
    const index = parts.findIndex((part) => part.endsWith(".ics"));
    if (index >= 0) parts[index] = "••••••••••••••••••••.ics";
    return `${parsed.origin}${parts.join("/")}`;
  } catch {
    return "••••••••••••";
  }
}

function GoogleCalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#fff"
        d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z"
      />
      <path fill="#4285f4" d="M3 6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v3H3V6Z" />
      <path fill="#34a853" d="M3 18a3 3 0 0 0 3 3h4v-6H3v3Z" />
      <path fill="#fbbc05" d="M21 18a3 3 0 0 1-3 3h-4v-6h7v3Z" />
      <path fill="#ea4335" d="M3 9h18v6H3z" />
      <path
        fill="#fff"
        d="M7 12.6h2.2v1.1H8.4v2.2H7v-3.3Zm4.2-1.2h3.9v1.1h-2.6v.7h2.3v1.1h-2.3v.8h2.7v1.1h-4v-4.8Z"
      />
    </svg>
  );
}

function AppleCalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <rect x="3" y="4" width="18" height="17" rx="3" fill="#fff" stroke="#111" strokeWidth="1.2" />
      <path fill="#e63b3b" d="M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2H3V7Z" />
      <path fill="#111" d="M8 2.5h1.4v3H8zM14.6 2.5H16v3h-1.4z" />
      <text
        x="12"
        y="17.4"
        textAnchor="middle"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fontSize="7"
        fontWeight="700"
        fill="#111"
      >
        17
      </text>
    </svg>
  );
}

function OutlookCalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <rect x="9" y="4" width="12" height="16" rx="1.6" fill="#0f6cbd" />
      <path fill="#fff" d="M10.6 6.4h8.8v1.4h-8.8zm0 3.4h8.8V11h-8.8zm0 3.4h8.8v1.2h-8.8z" />
      <path fill="#0a5ca8" d="M9 4h3v16H4.6a1.6 1.6 0 0 1-1.6-1.6V7.6L9 4Z" />
      <ellipse cx="7" cy="12" rx="3.2" ry="3.8" fill="#fff" />
      <ellipse cx="7" cy="12" rx="1.8" ry="2.4" fill="#0a5ca8" />
    </svg>
  );
}

function ProviderCard({ title, steps, icon }: { title: string; steps: string; icon: ReactNode }) {
  return (
    <Surface variant="inset" padding="sm" className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="text-m3-secondary" aria-hidden>
          {icon}
        </span>
        <h3 className="text-sm font-semibold text-m3-text">{title}</h3>
      </div>
      <p className="text-caption">{steps}</p>
    </Surface>
  );
}

export function CalendarSubscriptionSection({
  onToast,
}: {
  onToast?: (message: string, type: ToastType) => void;
}) {
  const { t } = useI18n();
  const { organization } = useActiveOrganization();
  const organizationId = organization?.id ?? null;

  const [subscription, setSubscription] = useState<CalendarSubscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmMode, setConfirmMode] = useState<ConfirmMode>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError(false);

    calendarSubscriptionApi
      .get(organizationId)
      .then((value) => {
        if (cancelled) return;
        setSubscription(value);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [organizationId, reloadToken]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleGenerate = useCallback(async () => {
    setIsBusy(true);
    setActionError(null);
    try {
      const created = await calendarSubscriptionApi.create(organizationId);
      setSubscription(created);
      setRevealed(true);
      onToast?.(t("account.calendar.subscription.generated"), "success");
    } catch {
      setActionError(t("account.calendar.subscription.generateError"));
    } finally {
      setIsBusy(false);
    }
  }, [organizationId, onToast, t]);

  const handleCopy = useCallback(async () => {
    if (!subscription) return;
    try {
      await navigator.clipboard.writeText(subscription.url);
      setCopied(true);
      onToast?.(t("account.calendar.subscription.copied"), "success");
    } catch {
      onToast?.(t("account.calendar.subscription.copyError"), "error");
    }
  }, [onToast, subscription, t]);

  const handleConfirm = useCallback(async () => {
    if (!confirmMode) return;
    setIsBusy(true);
    setActionError(null);

    try {
      if (confirmMode === "rotate") {
        const rotated = await calendarSubscriptionApi.rotate(organizationId);
        setSubscription(rotated);
        setRevealed(true);
        onToast?.(t("account.calendar.subscription.rotated"), "success");
      } else {
        await calendarSubscriptionApi.revoke(organizationId);
        setSubscription(null);
        setRevealed(false);
        onToast?.(t("account.calendar.subscription.revoked"), "success");
      }
      setConfirmMode(null);
    } catch {
      setActionError(
        confirmMode === "rotate"
          ? t("account.calendar.subscription.rotateError")
          : t("account.calendar.subscription.revokeError"),
      );
    } finally {
      setIsBusy(false);
    }
  }, [confirmMode, onToast, organizationId, t]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="md" label={t("account.calendar.subscription.loading")} />
      </div>
    );
  }

  if (loadError) {
    return (
      <Surface className="flex flex-col items-center gap-3 py-12 text-center">
        <ShieldCheck className="h-8 w-8 text-m3-secondary" aria-hidden />
        <p className="text-sm font-semibold text-m3-text">
          {t("account.calendar.subscription.loadError")}
        </p>
        <Button variant="outline" size="sm" onClick={() => setReloadToken((value) => value + 1)}>
          {t("account.calendar.subscription.retry")}
        </Button>
      </Surface>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {!subscription ? (
        <Surface className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-m3-primary/10 p-2.5 text-m3-primary" aria-hidden>
              <CalendarPlus className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-m3-text">
                {t("account.calendar.subscription.emptyTitle")}
              </h2>
              <p className="text-caption mt-1">{t("account.calendar.subscription.emptyBody")}</p>
            </div>
          </div>

          <div className="rounded-xl border border-m3-border/70 bg-m3-sidebar/40 px-3 py-2.5 text-caption">
            {t("account.calendar.subscription.emptyHint")}
          </div>

          {actionError ? (
            <p role="alert" className="text-sm text-m3-danger">
              {actionError}
            </p>
          ) : null}

          <div>
            <Button
              variant="primary"
              size="md"
              isLoading={isBusy}
              icon={<Link2 className="h-4 w-4" />}
              onClick={() => void handleGenerate()}
            >
              {t("account.calendar.subscription.generate")}
            </Button>
          </div>
        </Surface>
      ) : (
        <Surface className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="rounded-xl bg-m3-primary/10 p-2.5 text-m3-primary" aria-hidden>
                <Link2 className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-m3-text">
                  {t("account.calendar.subscription.yourLink")}
                </h2>
                <p className="text-caption mt-1">
                  {t("account.calendar.subscription.yourLinkHint")}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-(--radius-pill) bg-m3-primary/10 px-2.5 py-1 text-xs font-semibold text-m3-primary">
              <Check className="h-3.5 w-3.5" aria-hidden />
              {t("account.calendar.subscription.active")}
            </span>
          </div>

          <div className="rounded-xl border border-m3-border/70 bg-m3-sidebar/40 px-3 py-3">
            <code className="block break-all font-mono text-xs leading-relaxed text-m3-text">
              {revealed ? subscription.url : maskUrl(subscription.url)}
            </code>
          </div>

          {!revealed ? (
            <p className="text-caption">{t("account.calendar.subscription.maskedHint")}</p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              onClick={() => setRevealed((value) => !value)}
              aria-pressed={revealed}
            >
              {revealed
                ? t("account.calendar.subscription.hide")
                : t("account.calendar.subscription.reveal")}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              onClick={() => void handleCopy()}
            >
              {copied
                ? t("account.calendar.subscription.copiedAction")
                : t("account.calendar.subscription.copy")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw className="h-4 w-4" />}
              onClick={() => {
                setActionError(null);
                setConfirmMode("rotate");
              }}
            >
              {t("account.calendar.subscription.rotate")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<Trash2 className="h-4 w-4" />}
              onClick={() => {
                setActionError(null);
                setConfirmMode("revoke");
              }}
            >
              {t("account.calendar.subscription.revoke")}
            </Button>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/8 px-3 py-2.5 text-caption">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
            <p>{t("account.calendar.subscription.secretWarning")}</p>
          </div>

          {actionError ? (
            <p role="alert" className="text-sm text-m3-danger">
              {actionError}
            </p>
          ) : null}
        </Surface>
      )}

      <section aria-labelledby="calendar-subscription-instructions" className="space-y-3">
        <div>
          <h2
            id="calendar-subscription-instructions"
            className="text-base font-semibold text-m3-text"
          >
            {t("account.calendar.subscription.instructionsTitle")}
          </h2>
          <p className="text-caption mt-1">
            {t("account.calendar.subscription.instructionsIntro")}
          </p>
        </div>

        <ol className="space-y-2 text-sm text-m3-text">
          {[
            t("account.calendar.subscription.step1"),
            t("account.calendar.subscription.step2"),
            t("account.calendar.subscription.step3"),
            t("account.calendar.subscription.step4"),
          ].map((step, index) => (
            <li key={step} className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-m3-primary/10 text-[11px] font-semibold text-m3-primary">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <ProviderCard
            title={t("account.calendar.subscription.googleTitle")}
            steps={t("account.calendar.subscription.googleSteps")}
            icon={<GoogleCalendarIcon />}
          />
          <ProviderCard
            title={t("account.calendar.subscription.appleTitle")}
            steps={t("account.calendar.subscription.appleSteps")}
            icon={<AppleCalendarIcon />}
          />
          <ProviderCard
            title={t("account.calendar.subscription.outlookTitle")}
            steps={t("account.calendar.subscription.outlookSteps")}
            icon={<OutlookCalendarIcon />}
          />
        </div>

        <p className="text-caption">{t("account.calendar.subscription.refreshNote")}</p>
      </section>

      <Modal
        isOpen={confirmMode !== null}
        onClose={() => {
          if (isBusy) return;
          setConfirmMode(null);
          setActionError(null);
        }}
        title={
          confirmMode === "rotate"
            ? t("account.calendar.subscription.rotateTitle")
            : t("account.calendar.subscription.revokeTitle")
        }
        maxWidth="md"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setConfirmMode(null);
                setActionError(null);
              }}
              disabled={isBusy}
            >
              {t("account.calendar.subscription.cancel")}
            </Button>
            <Button
              variant={confirmMode === "rotate" ? "primary" : "danger"}
              size="sm"
              isLoading={isBusy}
              onClick={() => void handleConfirm()}
            >
              {confirmMode === "rotate"
                ? t("account.calendar.subscription.rotateConfirm")
                : t("account.calendar.subscription.revokeConfirm")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-m3-text">
          {confirmMode === "rotate"
            ? t("account.calendar.subscription.rotateBody")
            : t("account.calendar.subscription.revokeBody")}
        </p>
        {actionError ? (
          <p role="alert" className="mt-3 text-sm text-m3-danger">
            {actionError}
          </p>
        ) : null}
      </Modal>
    </div>
  );
}
