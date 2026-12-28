import { getApiClient } from "@hosanna/workspace-data/api";
import { useI18n } from "@/src/lib/i18n";
import { MessageSquare, RefreshCw, Send, X } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";

type ServiceNote = {
  id: string;
  elementId: string | null;
  body: string;
  private: boolean;
  author: { id: string; name: string } | null;
  createdAt: string;
};

type ServiceLeaderNotesProps = {
  serviceId: string;
  activeElementId: string | null;
  activeElementTitle: string | null;
  elementLabels: ReadonlyMap<string, string>;
  onClose: () => void;
};

export const ServiceLeaderNotes: React.FC<ServiceLeaderNotesProps> = ({
  serviceId,
  activeElementId,
  activeElementTitle,
  elementLabels,
  onClose,
}) => {
  const { t, language } = useI18n();
  const [notes, setNotes] = useState<ServiceNote[]>([]);
  const [body, setBody] = useState("");
  const [serviceWide, setServiceWide] = useState(false);
  const [privateNote, setPrivateNote] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const hasActiveElement = activeElementId !== null;
  const effectiveServiceWide = !hasActiveElement || serviceWide;

  const refresh = useCallback(
    async (showLoading = false) => {
      if (showLoading) setLoading(true);
      try {
        const result = await getApiClient().request<ServiceNote[]>(
          `/services/${serviceId}/notes?scope=all`,
        );
        setNotes([...result].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        setError(false);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [serviceId],
  );

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void refresh(), 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 10000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    setError(false);
    try {
      await getApiClient().request<ServiceNote>(`/services/${serviceId}/notes`, {
        method: "POST",
        body: JSON.stringify({
          body: trimmed,
          elementId: effectiveServiceWide ? null : activeElementId,
          private: privateNote,
        }),
      });
      setBody("");
      setPrivateNote(false);
      await refresh();
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  const visibleNotes = notes.filter((note) =>
    effectiveServiceWide ? note.elementId === null : note.elementId === activeElementId,
  );
  const locale = language === "pt" ? "pt-PT" : language;

  return (
    <aside className="absolute inset-0 z-30 flex min-h-0 flex-col border-l border-m3-border bg-m3-card shadow-lg md:static md:z-auto md:w-[min(26rem,40vw)] md:shrink-0 md:shadow-none">
      <header className="flex min-h-14 items-center gap-3 border-b border-m3-border px-4">
        <MessageSquare className="h-4 w-4 shrink-0 text-m3-secondary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-m3-text">
            {t("serviceDetail.leaderNotes")}
          </h2>
          <p className="truncate text-caption">
            {effectiveServiceWide ? t("serviceDetail.leaderGeneralNotes") : activeElementTitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh(true)}
          aria-label={t("serviceDetail.leaderRefreshNotes")}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("serviceDetail.leaderCloseNotes")}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-m3-secondary hover:bg-m3-hover hover:text-m3-text"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>
      <div className="flex gap-1 border-b border-m3-border px-3 py-2">
        {hasActiveElement && (
          <button
            type="button"
            aria-pressed={!effectiveServiceWide}
            onClick={() => setServiceWide(false)}
            className={`min-h-9 rounded-md px-3 text-sm ${!effectiveServiceWide ? "bg-m3-primary/10 font-medium text-m3-primary" : "text-m3-secondary hover:bg-m3-hover"}`}
          >
            {activeElementTitle}
          </button>
        )}
        <button
          type="button"
          aria-pressed={effectiveServiceWide}
          onClick={() => setServiceWide(true)}
          className={`min-h-9 rounded-md px-3 text-sm ${effectiveServiceWide ? "bg-m3-primary/10 font-medium text-m3-primary" : "text-m3-secondary hover:bg-m3-hover"}`}
        >
          {t("serviceDetail.leaderGeneralNotes")}
        </button>
      </div>
      <div className="custom-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-md border border-m3-danger/30 bg-m3-danger/10 p-3 text-sm"
          >
            <span>{t("serviceDetail.leaderNotesError")}</span>
            <button
              type="button"
              onClick={() => void refresh(true)}
              className="shrink-0 font-medium text-m3-primary"
            >
              {t("common.retry")}
            </button>
          </div>
        )}
        {loading && visibleNotes.length === 0 && (
          <p className="text-sm text-m3-secondary">{t("common.loading")}</p>
        )}
        {!loading && visibleNotes.length === 0 && (
          <p className="py-6 text-center text-sm text-m3-secondary">
            {t("serviceDetail.leaderNotesEmpty")}
          </p>
        )}
        {visibleNotes.map((note) => (
          <article key={note.id} className="rounded-lg border border-m3-border p-3">
            <div className="mb-2 flex items-center justify-between gap-3 text-caption">
              <span className="truncate font-medium text-m3-text">
                {note.author?.name || t("serviceDetail.leaderUnknownAuthor")}
                {note.elementId && effectiveServiceWide
                  ? ` · ${elementLabels.get(note.elementId) || ""}`
                  : ""}
              </span>
              <time className="shrink-0 tabular-nums" dateTime={note.createdAt}>
                {new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(
                  new Date(note.createdAt),
                )}
              </time>
            </div>
            <p className="whitespace-pre-wrap text-sm text-m3-text">{note.body}</p>
            {note.private && (
              <span className="mt-2 inline-flex rounded-sm bg-m3-sidebar px-2 py-0.5 text-caption">
                {t("serviceDetail.leaderPrivateNote")}
              </span>
            )}
          </article>
        ))}
      </div>
      <form
        onSubmit={(event) => void submit(event)}
        className="shrink-0 border-t border-m3-border p-3"
      >
        <label htmlFor="leader-note" className="sr-only">
          {t("serviceDetail.leaderNoteHint")}
        </label>
        <textarea
          id="leader-note"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={10000}
          rows={3}
          placeholder={t("serviceDetail.leaderNoteHint")}
          className="w-full resize-y rounded-md border border-m3-border bg-m3-card p-3 text-sm text-m3-text placeholder:text-m3-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m3-primary"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <label className="flex min-h-10 items-center gap-2 text-sm text-m3-secondary">
            <input
              type="checkbox"
              checked={privateNote}
              onChange={(event) => setPrivateNote(event.target.checked)}
            />
            {t("serviceDetail.leaderPrivateNote")}
          </label>
          <button
            type="submit"
            disabled={!body.trim() || saving}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-m3-primary px-3 text-sm font-medium text-m3-on-primary hover:bg-m3-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" /> {t("serviceDetail.leaderSendNote")}
          </button>
        </div>
      </form>
    </aside>
  );
};
