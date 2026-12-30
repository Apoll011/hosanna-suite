/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

"use client";

import { sharedUiT, type Interpolation, type Language } from "../utils/i18n";
import { Button } from "../primitives/Button";
import { Surface } from "../primitives/Surface";
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Bug,
  ChevronRight,
  ExternalLink,
  FlaskConical,
  HelpCircle,
  Inbox,
  Loader2,
  Lock,
  MailCheck,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";

export interface SettingsEarlyAccessFeature {
  name: string;
  description?: string;
  stage: string;
  flagKey?: string;
  documentationUrl?: string;
}

export interface SettingsSupportTicket {
  id: string;
  status: string;
  last_message?: string;
  last_message_at?: string;
  message_count: number;
  created_at: string;
  unread_count?: number;
}

export interface SettingsSupportMessage {
  id: string;
  content: string;
  author_type: string;
  author_name?: string;
  created_at: string;
  is_private: boolean;
}

export interface SettingsPostHogClient {
  getEarlyAccessFeatures(
    callback: (features: SettingsEarlyAccessFeature[]) => void,
    forceReload?: boolean,
    stages?: string[],
  ): void;
  isFeatureEnabled(key: string): boolean | undefined;
  updateEarlyAccessFeatureEnrollment(key: string, enrolled: boolean): void;
  reloadFeatureFlags(): void;
  conversations?: {
    isAvailable(): boolean;
    getTickets(options?: { limit?: number }): Promise<{
      count: number;
      results: SettingsSupportTicket[];
    } | null>;
    getMessages(ticketId?: string): Promise<{
      messages: SettingsSupportMessage[];
    } | null>;
    markAsRead(ticketId?: string): Promise<unknown>;
    sendMessage(
      message: string,
      userTraits?: unknown,
      newTicket?: boolean,
    ): Promise<{ ticket_id: string } | null>;
    requestRestoreLink(email: string): Promise<unknown>;
    restoreFromUrlToken(): Promise<{ migrated_ticket_ids?: string[] } | null>;
    getCurrentTicketId(): string | null;
  };
}

export interface SettingsFeaturesTabProps {
  active: boolean;
  /** PostHog browser client, or null when analytics is unavailable. */
  posthog: SettingsPostHogClient | null;
  language?: Language;
  /** Optional Markdown → HTML renderer for support replies. */
  renderMarkdown?: (markdown: string) => string;
}

const SectionHeading: React.FC<{
  icon: React.ElementType;
  title: string;
  subtitle: string;
}> = ({ icon: Icon, title, subtitle }) => (
  <div className="min-w-0">
    <h3 className="text-title text-m3-text flex items-center gap-2">
      <Icon className="w-4 h-4 shrink-0 text-m3-primary" aria-hidden />
      {title}
    </h3>
    <p className="text-muted mt-0.5">{subtitle}</p>
  </div>
);

const ErrorNote: React.FC<{ message: string }> = ({ message }) => (
  <div
    role="alert"
    className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300 text-caption"
  >
    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
    {message}
  </div>
);

const INTEREST_STORAGE_KEY = "ph_eaf_interest_registered";

const readLocalInterest = (): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(INTEREST_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
};

const writeLocalInterest = (state: Record<string, boolean>) => {
  try {
    localStorage.setItem(INTEREST_STORAGE_KEY, JSON.stringify(state));
  } catch {}
};

function useSharedT(language?: Language) {
  return useCallback(
    (key: string, vars?: Interpolation) => sharedUiT(language)(key, vars),
    [language],
  );
}

const EarlyAccessPanel: React.FC<{
  posthog: SettingsPostHogClient | null;
  language?: Language;
}> = ({ posthog, language }) => {
  const t = useSharedT(language);
  const [activeFeatures, setActiveFeatures] = useState<SettingsEarlyAccessFeature[]>([]);
  const [conceptFeatures, setConceptFeatures] = useState<SettingsEarlyAccessFeature[]>([]);
  const [enrolled, setEnrolled] = useState<Record<string, boolean>>({});
  const [interested, setInterested] = useState<Record<string, boolean>>(readLocalInterest);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!posthog) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      posthog.getEarlyAccessFeatures(
        (feats) => {
          const active = feats.filter((f) => ["alpha", "beta"].includes(f.stage));
          const concept = feats.filter((f) => f.stage === "concept");
          setActiveFeatures(active);
          setConceptFeatures(concept);

          const state: Record<string, boolean> = {};
          active.forEach((f) => {
            if (!f.flagKey) return;
            state[f.flagKey] = posthog.isFeatureEnabled(f.flagKey) || false;
          });
          setEnrolled(state);
          setLoading(false);
        },
        true,
        ["concept", "alpha", "beta"],
      );
    } catch {
      setError(t("settings.app.features.earlyAccess.loadError"));
      setLoading(false);
    }
  }, [posthog, t]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) load();
    });
    return () => {
      active = false;
    };
  }, [load]);

  const toggleEnrolled = (flagKey: string) => {
    const next = !enrolled[flagKey];
    posthog?.updateEarlyAccessFeatureEnrollment(flagKey, next);
    posthog?.reloadFeatureFlags();
    setEnrolled((prev) => ({ ...prev, [flagKey]: next }));
  };

  const toggleInterest = (flagKey: string) => {
    const next = !interested[flagKey];
    posthog?.updateEarlyAccessFeatureEnrollment(flagKey, next);
    setInterested((prev) => {
      const updated = { ...prev, [flagKey]: next };
      writeLocalInterest(updated);
      return updated;
    });
  };

  const renderFeatureRow = (
    feat: SettingsEarlyAccessFeature,
    on: boolean,
    onToggle: () => void,
    enrolledLabel: string,
  ) => (
    <li
      key={feat.flagKey}
      className="flex items-start justify-between gap-3 rounded-xl border border-m3-border/70 bg-m3-sidebar/40 p-3"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-m3-text">{feat.name}</span>
          <span className="text-caption uppercase tracking-wide font-semibold px-2 py-0.5 rounded-full bg-m3-primary/10 text-m3-primary">
            {feat.stage}
          </span>
          {on && (
            <span className="text-caption uppercase tracking-wide font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              {enrolledLabel}
            </span>
          )}
        </div>
        {feat.description && (
          <p className="text-caption text-m3-secondary mt-1 leading-relaxed">{feat.description}</p>
        )}
        {feat.documentationUrl && (
          <a
            href={feat.documentationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-caption text-m3-primary mt-1 hover:underline"
          >
            {t("settings.app.features.earlyAccess.docs")}
            <ExternalLink className="w-3 h-3" aria-hidden />
          </a>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={onToggle}
        aria-label={
          on
            ? t("settings.app.features.earlyAccess.disable")
            : t("settings.app.features.earlyAccess.enable")
        }
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full ring-1 ring-inset ring-black/10 transition-colors cursor-pointer ${
          on ? "bg-m3-primary" : "bg-m3-secondary/60"
        }`}
      >
        <span
          className={`mt-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            on ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </li>
  );

  return (
    <Surface>
      <div className="flex items-start justify-between gap-3 mb-4">
        <SectionHeading
          icon={FlaskConical}
          title={t("settings.app.features.earlyAccess.title")}
          subtitle={t("settings.app.features.earlyAccess.subtitle")}
        />
        <button
          type="button"
          onClick={load}
          aria-label={t("settings.app.features.support.refresh")}
          className="p-1.5 rounded-lg hover:bg-m3-hover text-m3-secondary hover:text-m3-text transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden />
        </button>
      </div>

      {!posthog ? (
        <p className="text-caption text-m3-secondary py-2">
          {t("settings.app.features.earlyAccess.unavailable")}
        </p>
      ) : loading ? (
        <div className="flex items-center gap-2 py-4 text-m3-secondary text-caption">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
          {t("common.loading")}…
        </div>
      ) : error ? (
        <ErrorNote message={error} />
      ) : activeFeatures.length === 0 && conceptFeatures.length === 0 ? (
        <p className="text-caption text-m3-secondary py-2">
          {t("settings.app.features.earlyAccess.empty")}
        </p>
      ) : (
        <div className="space-y-5">
          {activeFeatures.length > 0 && (
            <ul className="space-y-2">
              {activeFeatures
                .filter((f) => !!f.flagKey)
                .map((feat) =>
                  renderFeatureRow(
                    feat,
                    enrolled[feat.flagKey!] ?? false,
                    () => toggleEnrolled(feat.flagKey!),
                    t("settings.app.features.earlyAccess.enrolled"),
                  ),
                )}
            </ul>
          )}

          {conceptFeatures.length > 0 && (
            <div>
              <p className="text-caption font-semibold text-m3-secondary uppercase tracking-wide mb-2">
                {t("settings.app.features.earlyAccess.comingSoon")}
              </p>
              <ul className="space-y-2">
                {conceptFeatures
                  .filter((f) => !!f.flagKey)
                  .map((feat) =>
                    renderFeatureRow(
                      feat,
                      interested[feat.flagKey!] ?? false,
                      () => toggleInterest(feat.flagKey!),
                      t("settings.app.features.earlyAccess.interested"),
                    ),
                  )}
              </ul>
            </div>
          )}
        </div>
      )}
    </Surface>
  );
};

type SupportView = "tickets" | "chat" | "restore";

const STATUS_STYLES: Record<string, string> = {
  new: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  open: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  pending: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  on_hold: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  resolved: "bg-m3-sidebar text-m3-secondary",
};

const stripMarkdown = (text: string): string =>
  text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^\s*#{1,6}\s+/gm, "")
    .replace(/\n+/g, " ")
    .trim();

const SupportPanel: React.FC<{
  posthog: SettingsPostHogClient | null;
  language?: Language;
  renderMarkdown?: (markdown: string) => string;
}> = ({ posthog, language, renderMarkdown }) => {
  const t = useSharedT(language);
  const [available, setAvailable] = useState(() => posthog?.conversations?.isAvailable() ?? false);
  const [view, setView] = useState<SupportView>("tickets");
  const [tickets, setTickets] = useState<SettingsSupportTicket[]>([]);
  const [ticketCount, setTicketCount] = useState(0);
  const [activeTicketId, setActiveTicketId] = useState<string | undefined>();
  const [isNewChat, setIsNewChat] = useState(false);
  const [messages, setMessages] = useState<SettingsSupportMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [restoreEmail, setRestoreEmail] = useState("");
  const [restoreSent, setRestoreSent] = useState(false);
  const [restoreSending, setRestoreSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!posthog || available) return;
    const interval = setInterval(() => {
      if (posthog.conversations?.isAvailable()) {
        setAvailable(true);
        clearInterval(interval);
      }
    }, 200);
    return () => clearInterval(interval);
  }, [posthog, available]);

  const loadTickets = useCallback(async () => {
    if (!available || !posthog?.conversations) return;
    setLoadingTickets(true);
    setError(null);
    try {
      const res = await posthog.conversations.getTickets({ limit: 20 });
      setTickets(res?.results ?? []);
      setTicketCount(res?.count ?? 0);
    } catch {
      setError(t("settings.app.features.support.loadError"));
    } finally {
      setLoadingTickets(false);
    }
  }, [available, posthog, t]);

  useEffect(() => {
    if (view !== "tickets") return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadTickets();
    });
    return () => {
      active = false;
    };
  }, [view, loadTickets]);

  useEffect(() => {
    if (!available || !posthog?.conversations) return;
    (async () => {
      try {
        const result = await posthog.conversations!.restoreFromUrlToken();
        if (result?.migrated_ticket_ids?.length) {
          await loadTickets();
        }
      } catch {}
    })();
  }, [available, posthog, loadTickets]);

  const loadMessages = useCallback(
    async (ticketId?: string, silent = false) => {
      if (!available || !posthog?.conversations) return;
      if (!silent) setLoadingMsgs(true);
      try {
        const res = await posthog.conversations.getMessages(ticketId);
        setMessages((res?.messages ?? []).filter((m) => !m.is_private));
        await posthog.conversations.markAsRead(ticketId);
      } catch {
        if (!silent) setError(t("settings.app.features.support.loadError"));
      } finally {
        if (!silent) setLoadingMsgs(false);
      }
    },
    [available, posthog, t],
  );

  useEffect(() => {
    if (view !== "chat" || !activeTicketId) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadMessages(activeTicketId);
    });
    return () => {
      active = false;
    };
  }, [view, activeTicketId, loadMessages]);

  useEffect(() => {
    if (view !== "chat" || !activeTicketId) return;
    const interval = setInterval(() => {
      loadMessages(activeTicketId, true);
    }, 5000);
    return () => clearInterval(interval);
  }, [view, activeTicketId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const openTicket = (id: string) => {
    setActiveTicketId(id);
    setIsNewChat(false);
    setMessages([]);
    setError(null);
    setView("chat");
  };

  const startNewChat = (prefill = "") => {
    setActiveTicketId(undefined);
    setIsNewChat(true);
    setMessages([]);
    setDraft(prefill);
    setError(null);
    setView("chat");
  };

  const currentTicketId = posthog?.conversations?.getCurrentTicketId();
  const canReply = isNewChat || (!!activeTicketId && activeTicketId === currentTicketId);

  const sendMsg = async () => {
    if (!draft.trim() || sending || !canReply || !posthog?.conversations) return;
    setSending(true);
    setError(null);
    try {
      const res = await posthog.conversations.sendMessage(draft.trim(), undefined, isNewChat);
      if (!res) {
        setError(t("settings.app.features.support.sendError"));
        return;
      }
      setActiveTicketId(res.ticket_id);
      setIsNewChat(false);
      setDraft("");
      await loadMessages(res.ticket_id);
    } catch {
      setError(t("settings.app.features.support.sendError"));
    } finally {
      setSending(false);
    }
  };

  const sendRestore = async () => {
    if (!restoreEmail.trim() || !posthog?.conversations) return;
    setRestoreSending(true);
    setError(null);
    try {
      await posthog.conversations.requestRestoreLink(restoreEmail.trim());
      setRestoreSent(true);
    } catch (err) {
      const errObj = err as { message?: string; status?: number } | null | undefined;
      setError(
        errObj?.message?.includes("Too many requests") || errObj?.status === 429
          ? t("settings.app.features.support.restoreRateLimited")
          : t("settings.app.features.support.restoreError"),
      );
    } finally {
      setRestoreSending(false);
    }
  };

  if (!posthog) {
    return (
      <Surface>
        <div className="mb-4">
          <SectionHeading
            icon={HelpCircle}
            title={t("settings.app.features.support.title")}
            subtitle={t("settings.app.features.support.subtitle")}
          />
        </div>
        <p className="text-caption text-m3-secondary py-2">
          {t("settings.app.features.support.unavailable")}
        </p>
      </Surface>
    );
  }

  if (!available) {
    return (
      <Surface>
        <div className="mb-4">
          <SectionHeading
            icon={HelpCircle}
            title={t("settings.app.features.support.title")}
            subtitle={t("settings.app.features.support.subtitle")}
          />
        </div>
        <div className="flex items-center gap-2 py-4 text-m3-secondary text-caption">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
          {t("common.loading")}…
        </div>
      </Surface>
    );
  }

  const headerSubtitle =
    view === "chat"
      ? activeTicketId
        ? `#${activeTicketId}`
        : t("settings.app.features.support.newTicket")
      : view === "restore"
        ? t("settings.app.features.support.restore")
        : t("settings.app.features.support.subtitle");

  return (
    <Surface padding="none" className="overflow-hidden">
      <div className="flex items-start gap-2 px-5 pt-5 pb-3 sm:px-6 sm:pt-6">
        {view !== "tickets" && (
          <button
            type="button"
            onClick={() => setView("tickets")}
            aria-label={t("common.back")}
            className="p-1.5 mt-0.5 rounded-lg hover:bg-m3-hover text-m3-secondary hover:text-m3-text transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <SectionHeading
            icon={HelpCircle}
            title={t("settings.app.features.support.title")}
            subtitle={headerSubtitle}
          />
        </div>
        {view === "tickets" && (
          <div className="flex items-center gap-1 mt-0.5">
            <button
              type="button"
              onClick={() => startNewChat()}
              aria-label={t("settings.app.features.support.newTicket")}
              title={t("settings.app.features.support.newTicket")}
              className="p-1.5 rounded-lg hover:bg-m3-hover text-m3-secondary hover:text-m3-text transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setView("restore")}
              aria-label={t("settings.app.features.support.restore")}
              title={t("settings.app.features.support.restore")}
              className="p-1.5 rounded-lg hover:bg-m3-hover text-m3-secondary hover:text-m3-text transition-colors cursor-pointer"
            >
              <MailCheck className="w-4 h-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={loadTickets}
              aria-label={t("settings.app.features.support.refresh")}
              title={t("settings.app.features.support.refresh")}
              className="p-1.5 rounded-lg hover:bg-m3-hover text-m3-secondary hover:text-m3-text transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingTickets ? "animate-spin" : ""}`}
                aria-hidden
              />
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="px-5 pb-3 sm:px-6">
          <ErrorNote message={error} />
        </div>
      )}

      {view === "tickets" && (
        <div className="px-5 pb-5 space-y-3 sm:px-6 sm:pb-6">
          {loadingTickets ? (
            <div className="flex items-center gap-2 py-4 text-m3-secondary text-caption">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
              {t("common.loading")}…
            </div>
          ) : tickets.length === 0 ? (
            <div className="text-center py-8 text-m3-secondary">
              <Inbox className="w-8 h-8 mx-auto mb-2 opacity-40" aria-hidden />
              <p className="text-caption">{t("settings.app.features.support.noTickets")}</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {tickets.map((tk) => (
                <li key={tk.id}>
                  <button
                    type="button"
                    onClick={() => openTicket(tk.id)}
                    className="w-full flex items-center gap-3 p-3 rounded-xl border border-m3-border/70 bg-m3-sidebar/40 hover:border-m3-primary/40 hover:bg-m3-primary/5 transition-colors text-left cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4 text-m3-primary shrink-0" aria-hidden />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-m3-text truncate">
                        {tk.last_message
                          ? stripMarkdown(tk.last_message)
                          : t("settings.app.features.support.noMessagesYet")}
                      </p>
                      <p className="text-caption mt-0.5">
                        {new Date(tk.last_message_at ?? tk.created_at).toLocaleDateString()}
                        {tk.message_count != null &&
                          ` · ${tk.message_count} ${t("settings.app.features.support.messages")}`}
                      </p>
                    </div>
                    {(tk.unread_count ?? 0) > 0 && (
                      <span className="text-caption font-semibold bg-m3-primary text-m3-on-primary rounded-full px-2 py-0.5 tabular-nums">
                        {tk.unread_count}
                      </span>
                    )}
                    <span
                      className={`text-caption font-semibold uppercase px-2 py-0.5 rounded-full ${STATUS_STYLES[tk.status] ?? "bg-m3-sidebar text-m3-secondary"}`}
                    >
                      {tk.status}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-m3-secondary shrink-0" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {tickets.length < ticketCount && (
            <div className="pt-2 flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={loadingTickets}
                onClick={loadTickets}
              >
                {t("settings.app.features.support.loadMore")}
              </Button>
            </div>
          )}
          <div className="pt-1 space-y-2">
            <p className="text-caption font-semibold text-m3-secondary uppercase tracking-wide">
              {t("settings.app.features.support.startNew")}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    icon: Sparkles,
                    label: t("settings.app.features.support.requestFeature"),
                    msg: t("settings.app.features.support.requestFeatureMsg"),
                  },
                  {
                    icon: Bug,
                    label: t("settings.app.features.support.reportBug"),
                    msg: t("settings.app.features.support.reportBugMsg"),
                  },
                ] as const
              ).map(({ icon: Icon, label, msg }) => (
                <button
                  type="button"
                  key={label}
                  onClick={() => startNewChat(msg)}
                  className="flex items-center gap-2 p-3 rounded-xl border border-m3-border/70 bg-m3-sidebar/40 hover:border-m3-primary/40 hover:bg-m3-primary/5 transition-colors text-left cursor-pointer"
                >
                  <Icon className="w-4 h-4 text-m3-primary shrink-0" aria-hidden />
                  <span className="text-sm font-semibold text-m3-text">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {view === "chat" && (
        <div className="flex flex-col px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="h-80 overflow-y-auto space-y-3 py-2">
            {loadingMsgs ? (
              <div className="flex items-center justify-center gap-2 h-full text-m3-secondary text-caption">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
                {t("common.loading")}…
              </div>
            ) : messages.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-caption text-m3-secondary text-center">
                  {t("settings.app.features.support.chatEmpty")}
                </p>
              </div>
            ) : (
              messages.map((m) => {
                const isCustomer = m.author_type === "customer";
                const isAI = m.author_type === "AI";
                return (
                  <div
                    key={m.id}
                    className={`flex ${isCustomer ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${isCustomer ? "bg-m3-primary text-m3-on-primary rounded-br-sm" : "bg-m3-sidebar text-m3-text rounded-bl-sm"}`}
                    >
                      {!isCustomer && (
                        <p className="flex items-center gap-1 text-caption font-semibold text-m3-secondary mb-0.5">
                          {isAI && <Bot className="w-3 h-3" aria-hidden />}
                          {m.author_name ??
                            (isAI
                              ? t("settings.app.features.support.ai")
                              : t("settings.app.features.support.team"))}
                        </p>
                      )}
                      {isCustomer || !renderMarkdown ? (
                        <p className="whitespace-pre-wrap wrap-break-word">{m.content}</p>
                      ) : (
                        <div dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content) }} />
                      )}
                      <p
                        className={`text-caption mt-1 ${isCustomer ? "text-white/60" : "text-m3-secondary"}`}
                      >
                        {new Date(m.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {!canReply ? (
            <div className="flex items-start gap-2 mt-3 p-3 rounded-xl bg-m3-sidebar/40 border border-m3-border/70 text-caption text-m3-secondary">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden />
              <span>
                {t("settings.app.features.support.readOnlyTicket")}{" "}
                <button
                  type="button"
                  onClick={() => startNewChat()}
                  className="text-m3-primary font-semibold hover:underline cursor-pointer"
                >
                  {t("settings.app.features.support.startNewInstead")}
                </button>
              </span>
            </div>
          ) : (
            <div className="flex items-end gap-2 mt-3 border-t border-m3-border pt-3">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMsg();
                  }
                }}
                rows={2}
                placeholder={t("settings.app.features.support.placeholder")}
                className="flex-1 resize-none min-h-10 text-sm rounded-md border border-m3-border bg-m3-card px-3 py-2 text-m3-text placeholder:text-m3-secondary/70 focus:outline-none focus:ring-2 focus:ring-m3-primary/25 focus:border-m3-primary"
              />
              <Button
                type="button"
                variant="primary"
                size="icon"
                className="shrink-0"
                onClick={sendMsg}
                disabled={!draft.trim()}
                isLoading={sending}
                aria-label={t("settings.app.features.support.send")}
                icon={<Send className="w-4 h-4" aria-hidden />}
              />
            </div>
          )}
        </div>
      )}

      {view === "restore" && (
        <div className="px-5 pb-5 space-y-4 sm:px-6 sm:pb-6">
          <p className="text-caption text-muted">
            {t("settings.app.features.support.restoreDesc")}
          </p>
          {restoreSent ? (
            <div className="flex items-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-300 text-sm">
              <MailCheck className="w-4 h-4 shrink-0" aria-hidden />
              {t("settings.app.features.support.restoreSent")}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <input
                type="email"
                value={restoreEmail}
                onChange={(e) => setRestoreEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") sendRestore();
                }}
                placeholder={t("settings.app.features.support.emailPlaceholder")}
                className="flex-1 min-h-10 text-sm rounded-md border border-m3-border bg-m3-card px-3 py-2 text-m3-text placeholder:text-m3-secondary/70 focus:outline-none focus:ring-2 focus:ring-m3-primary/25 focus:border-m3-primary"
              />
              <Button
                type="button"
                variant="primary"
                size="md"
                className="shrink-0"
                onClick={sendRestore}
                disabled={!restoreEmail.trim()}
                isLoading={restoreSending}
                icon={<Send className="w-3.5 h-3.5" aria-hidden />}
              >
                {t("settings.app.features.support.sendLink")}
              </Button>
            </div>
          )}
        </div>
      )}
    </Surface>
  );
};

export const SettingsFeaturesTab: React.FC<SettingsFeaturesTabProps> = ({
  active,
  posthog,
  language,
  renderMarkdown,
}) => {
  if (!active) return null;
  return (
    <div className="space-y-6">
      <EarlyAccessPanel posthog={posthog} language={language} />
      <SupportPanel posthog={posthog} language={language} renderMarkdown={renderMarkdown} />
    </div>
  );
};
